import React, { useEffect, useMemo, useState, useRef } from 'react';
import {
  calculateTaskPriority,
  getStoredTaskTemplates,
  getStoredTodayTaskLogs,
  getTaskTemplates,
  getTodayTaskLogs,
} from '../services/tasks';
import { getAllPlants, getStoredPlants } from '../services/plants';
import { getBeds, getStoredBeds } from '../services/beds';
import { getHarvestJournalMetadata, getStoredHarvestJournalMetadata } from '../services/journal';
import { CACHE_KEYS, invalidate } from '@/lib/dataCache';
import { Bed, TaskTemplate, Plant, JournalEntry, TaskLog } from '../types/database.types';
import { computeHarvestsReady, type HarvestReadyItem } from '../utils/harvestStats';
import { calendarDaysOverdue, withOpenFeedings } from '../services/taskSchedulingLogic';
import { isNetworkAvailable } from '../utils/networkState';
import { resolveTaskBedId, isBedLevelOrphanTask } from '../utils/taskBed';
import { logger } from '../utils/logger';
import { addDaysToDateKey, calendarDateKey, farmDateKey } from '@/utils/farmDate';
import { getErrorMessage } from '@/utils/errorLogging';
import { groupByPlot, type PlotResolution } from '@/utils/plotGrouping';
import { reuseUnchanged } from '@/utils/structuralShare';
import {
  countCareFacets,
  filterCareTasks,
  sortCareTasks,
  type CareTaskContext,
  type CareTaskFacetCounts,
  type CareTaskFilters,
  type TaskPriority,
  type TaskSortOption,
} from '@/utils/careTaskFilters';

/** Same members, so an unchanged orphan set keeps its identity. */
function sameMembers(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false;
  for (const id of a) if (!b.has(id)) return false;
  return true;
}

export interface UseCalendarDataReturn {
  tasks: TaskTemplate[];
  /**
   * Every template as loaded, disabled ones included — a finished one-off is
   * disabled by its own completion, and "Done today" still has to name it.
   */
  templatesById: Map<string, TaskTemplate>;
  /** Today's completion logs — the saved half of "Done today". */
  todayLogs: TaskLog[];
  plants: Plant[];
  initialLoading: boolean;
  refreshing: boolean;
  error: string | null;
  isStale: boolean;
  lastUpdatedAt: string | null;
  isMountedRef: React.MutableRefObject<boolean>;
  loadData: (options?: { force?: boolean }) => Promise<void>;
  handleRefresh: () => Promise<void>;
  plantMap: Map<string, Plant>;
  filteredTasks: TaskTemplate[];
  overdueTasks: TaskTemplate[];
  tasksByDateKey: Map<string, TaskTemplate[]>;
  /** Due or overdue harvest checks — the pinned "Harvest Ready" section. */
  harvestsReadyNow: HarvestReadyItem[];
  /** Still ahead (8–30 days) — the collapsed "Harvest soon" row below Today. */
  harvestsSoon: HarvestReadyItem[];
  todayTasks: TaskTemplate[];
  tasksForDisplay: TaskTemplate[];
  /** Chip counts for the filter sheet — each category counted against the rest. */
  facetCounts: CareTaskFacetCounts;
  /**
   * The task → plot join, built once here. The screen reuses it for weather
   * placement and for the location filter's chips rather than rebuilding it.
   */
  plotResolution: PlotResolution;
  isSearching: boolean;
  getTasksForDate: (date: Date) => TaskTemplate[];
  getRawTasksForDate: (date: Date) => TaskTemplate[];
  getPlantDetails: (plantId: string | null) => { name: string; location: string; type: string };
  /** Effective priority, resolved once per task (care profile + growth stage). */
  getTaskPriority: (task: TaskTemplate) => TaskPriority;
  sortTasks: (taskList: TaskTemplate[]) => TaskTemplate[];
}

interface UseCalendarDataOptions {
  normalizedSearchQuery: string;
  normalizeSearchText: (value: string) => string;
  /**
   * The farm's current day, from `useFarmDay`. An input rather than a clock read
   * in here: an unchanged reload keeps every list as it was, so a list that read
   * the clock itself went on showing yesterday's work the next morning.
   */
  farmDay: Date;
  selectedDate: Date | null;
  sortBy?: TaskSortOption;
  filters: CareTaskFilters;
  /** Beds drive the plot join, the bed filter and the bed group labels. */
  beds?: Bed[];
  /** Configured plot names, in display order — from `useWeatherLocations`. */
  parentLocations?: string[];
  /** Plot name used when none are configured; must match `useWeatherLocations`. */
  fallbackPlotName?: string;
}

export function useCalendarData({
  normalizedSearchQuery,
  normalizeSearchText,
  farmDay,
  selectedDate,
  sortBy = 'due',
  filters,
  beds,
  parentLocations,
  fallbackPlotName,
}: UseCalendarDataOptions): UseCalendarDataReturn {
  const [tasks, setTasks] = useState<TaskTemplate[]>([]);
  const [allTemplates, setAllTemplates] = useState<TaskTemplate[]>([]);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [todayLogs, setTodayLogs] = useState<TaskLog[]>([]);
  const [harvestEntries, setHarvestEntries] = useState<JournalEntry[]>([]);
  // Bed-level tasks whose bed was deleted — hidden from the Care Plan and
  // self-healed (see loadData). Keyed by task id so display filtering is O(1).
  const [orphanBedTaskIds, setOrphanBedTaskIds] = useState<Set<string>>(new Set());
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const lastLoadTimeRef = useRef(0);
  const hasLoadedDataRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  /**
   * Push one consistent snapshot of the sources into state.
   *
   * Every load hands over new arrays even when nothing changed — the task list
   * is re-filtered here, and the cache paint and the network read build their
   * own objects — and these head the whole derivation chain below: the plot
   * join, per-task priority, the six-pass facet counts, both date maps,
   * harvests, every section list. Keeping the previous objects (and arrays)
   * for unchanged data makes an unchanged load, including the revalidate
   * after a cache paint, a no-op instead of a full re-derivation.
   */
  const applySources = React.useCallback(
    (sources: {
      templates: TaskTemplate[];
      plants: Plant[];
      harvests: JournalEntry[];
      todayLogs: TaskLog[];
      beds: Bed[] | null;
    }) => {
      const plantIds = new Set(sources.plants.map((plant) => plant.id));
      const filteredTasks = sources.templates.filter(
        (task) => task.enabled && (!task.plant_id || plantIds.has(task.plant_id))
      );

      setTasks((prev) => reuseUnchanged(prev, filteredTasks));
      setAllTemplates((prev) => reuseUnchanged(prev, sources.templates));
      setPlants((prev) => reuseUnchanged(prev, sources.plants));
      setTodayLogs((prev) => reuseUnchanged(prev, sources.todayLogs));
      setHarvestEntries((prev) => reuseUnchanged(prev, sources.harvests));

      // Bed-level tasks whose bed is missing from `getBeds()` are hidden, never
      // deleted. Absence from a read is not evidence the bed was deleted: a
      // cached, partial, or filtered bed list makes live beds look gone, and
      // this hook previously hard-deleted those tasks (and their logs) from
      // Firestore on nothing more than that. Real deletion belongs to the bed
      // cascade in `beds.ts`, which knows a bed was actually removed.
      if (sources.beds) {
        const liveBedIds = new Set(sources.beds.map((bed) => bed.id));
        const orphanIds = new Set(
          filteredTasks.filter((task) => isBedLevelOrphanTask(task, liveBedIds)).map((t) => t.id)
        );
        setOrphanBedTaskIds((prev) => (sameMembers(prev, orphanIds) ? prev : orphanIds));
      }
    },
    []
  );

  /**
   * Cold-start paint from the local copies, so the Care Plan isn't a skeleton
   * for as long as Firestore takes to answer (on a weak link, a full read
   * timeout). Network-free readers only; `loadData` revalidates right after.
   */
  const hydrateFromCache = React.useCallback(async (): Promise<void> => {
    try {
      const [templates, storedPlants, harvests, storedTodayLogs, storedBeds] = await Promise.all([
        getStoredTaskTemplates(),
        getStoredPlants(),
        getStoredHarvestJournalMetadata(),
        getStoredTodayTaskLogs(),
        getStoredBeds(),
      ]);
      if (!isMountedRef.current || hasLoadedDataRef.current) return;
      if (templates.length === 0 && storedPlants.length === 0) return;

      applySources({
        templates,
        plants: storedPlants,
        harvests,
        todayLogs: storedTodayLogs,
        // An empty stored list is "never cached", not "no beds" — orphan
        // hiding against it would hide every bed-level task until the network
        // answered.
        beds: storedBeds.length > 0 ? storedBeds : null,
      });
      setInitialLoading(false);
    } catch (error) {
      logger.warn('Care Plan cache paint failed', error as Error);
    }
  }, [applySources]);

  const hasHydratedRef = useRef(false);

  const loadData = React.useCallback(
    async (options?: { force?: boolean }) => {
      // Debounce: skip if loaded recently (within 2s) unless forced
      const now = Date.now();
      if (!options?.force && now - lastLoadTimeRef.current < 2000) return;
      lastLoadTimeRef.current = now;

      if (!hasHydratedRef.current && !hasLoadedDataRef.current) {
        hasHydratedRef.current = true;
        await hydrateFromCache();
      }

      try {
        // Beds ride along in the same round trip rather than waiting for the other
        // four: nothing here depends on them, only the orphan filter below does.
        // The catch keeps a bed failure from rejecting the whole load and blanking
        // the task list — it degrades to "no orphan hiding", as it did when this
        // was a separate try/catch.
        const [tasksData, plantsData, harvestEntriesData, todayLogsData, bedsData] =
          await Promise.all([
            getTaskTemplates(),
            getAllPlants(),
            getHarvestJournalMetadata(),
            getTodayTaskLogs(),
            getBeds().catch((error) => {
              logger.warn('Failed to load beds for orphan filtering', error as Error);
              return null;
            }),
          ]);

        if (!isMountedRef.current) return;

        applySources({
          templates: tasksData,
          plants: plantsData,
          harvests: harvestEntriesData,
          todayLogs: todayLogsData,
          beds: bedsData,
        });
        hasLoadedDataRef.current = true;
        setError(null);
        const loadedOffline = !isNetworkAvailable();
        setIsStale(loadedOffline);
        if (!loadedOffline) setLastUpdatedAt(new Date().toISOString());
      } catch (error) {
        if (!isMountedRef.current) return;
        logger.error('Failed to load calendar data', error as Error);
        setError(getErrorMessage(error));
        setIsStale(hasLoadedDataRef.current);
      } finally {
        if (isMountedRef.current) {
          setInitialLoading(false);
        }
      }
    },
    [applySources, hydrateFromCache]
  );

  const handleRefresh = React.useCallback(async () => {
    setRefreshing(true);
    // Pull-to-refresh means "ask the server": without this, anything read in
    // the cache window came straight back from the in-memory cache.
    invalidate(
      CACHE_KEYS.TASK_TEMPLATES,
      CACHE_KEYS.TODAY_TASK_LOGS,
      CACHE_KEYS.ALL_PLANTS,
      CACHE_KEYS.BEDS,
      CACHE_KEYS.JOURNAL_HARVESTS
    );
    try {
      await loadData({ force: true });
    } finally {
      if (isMountedRef.current) {
        setRefreshing(false);
      }
    }
  }, [loadData]);

  const templatesById = useMemo(
    () => new Map(allTemplates.map((template) => [template.id, template])),
    [allTemplates]
  );

  // O(1) plant lookup map instead of O(n) .find() per task
  const plantMap = useMemo(() => {
    const map = new Map<string, Plant>();
    for (const p of plants) {
      map.set(p.id, p);
    }
    return map;
  }, [plants]);

  // A task's bed: bed-level tasks carry bed_id directly; plant tasks inherit it.
  const resolveBedId = React.useCallback(
    (task: TaskTemplate): string | null => resolveTaskBedId(task, plantMap),
    [plantMap]
  );

  const getPlantDetails = React.useCallback(
    (plantId: string | null) => {
      if (!plantId) return { name: 'General', location: '', type: '' };
      const plant = plantMap.get(plantId);
      if (!plant) return { name: 'Unknown', location: '', type: '' };
      return {
        name: plant.name || 'Unknown',
        location: plant.location || '',
        type: plant.plant_type || '',
      };
    },
    [plantMap]
  );

  // Hoisted above the grouping/sorting helpers because the plot join, the
  // priority map and the filter context are all built from it.
  // Drop bed-level tasks whose bed was deleted so they never surface in the
  // lists, calendar cells, or segment counts (they're also being self-healed).
  // A tree's feeding is on time for as long as its months are open.
  const visibleTasks = useMemo(() => {
    const known =
      orphanBedTaskIds.size > 0 ? tasks.filter((t) => !orphanBedTaskIds.has(t.id)) : tasks;
    return withOpenFeedings(known, plantMap, farmDay);
  }, [tasks, orphanBedTaskIds, plantMap, farmDay]);

  const bedNames = useMemo(() => new Map((beds ?? []).map((bed) => [bed.id, bed.name])), [beds]);

  // What the task is *about*: the plant, or for bed-level tasks (which have no
  // plant) the bed. Used by the plant sort and by the bed group labels.
  const subjectLabel = React.useCallback(
    (task: TaskTemplate): string => {
      if (task.plant_id) return getPlantDetails(task.plant_id).name;
      const bedId = resolveBedId(task);
      return (bedId ? bedNames.get(bedId) : undefined) ?? 'General';
    },
    [getPlantDetails, resolveBedId, bedNames]
  );

  // The one task -> plot join. `groupByPlot` resolves a task through its plant's
  // parent location, then its bed's, then the unassigned bucket — so bed-level
  // tasks land on a real plot instead of the "General" bucket the old
  // `Plant.location` string grouping put them in. Returned to the screen so the
  // weather placement and the location chips share this exact resolution.
  const plotResolution = useMemo(
    () =>
      groupByPlot({
        parentLocations: parentLocations ?? [],
        fallbackName: fallbackPlotName ?? 'My Farm',
        plants,
        beds: beds ?? [],
        tasks: visibleTasks,
        logs: [],
        alerts: [],
      }),
    [parentLocations, fallbackPlotName, plants, beds, visibleTasks]
  );

  // Resolved once per task, not inside a comparator: `calculateTaskPriority`
  // loads a care profile and computes a growth stage per call, so re-deriving it
  // on every comparison would make the priority sort O(n log n) profile lookups.
  const priorityByTaskId = useMemo(() => {
    const map = new Map<string, TaskPriority>();
    for (const task of visibleTasks) {
      map.set(
        task.id,
        task.priority_level ??
          calculateTaskPriority(task, (task.plant_id ? plantMap.get(task.plant_id) : null) ?? null)
      );
    }
    return map;
  }, [visibleTasks, plantMap]);

  const getTaskPriority = React.useCallback(
    (task: TaskTemplate): TaskPriority =>
      priorityByTaskId.get(task.id) ??
      task.priority_level ??
      calculateTaskPriority(task, (task.plant_id ? plantMap.get(task.plant_id) : null) ?? null),
    [priorityByTaskId, plantMap]
  );

  const careCtx = useMemo<CareTaskContext>(
    () => ({
      resolvePlotId: plotResolution.resolveTaskPlotId,
      resolveBedId,
      resolvePriority: (task) => priorityByTaskId.get(task.id) ?? 'medium',
      subjectLabel,
    }),
    [plotResolution, resolveBedId, priorityByTaskId, subjectLabel]
  );

  const filterTasksBySearch = React.useCallback(
    (taskList: TaskTemplate[]) => {
      if (!normalizedSearchQuery) return taskList;
      return taskList.filter((task) => {
        if (!task) return false;
        const plantDetails = getPlantDetails(task.plant_id);
        const plantType = plantDetails.type || '';
        const searchableValues = [
          plantDetails.name,
          plantDetails.location,
          plantType,
          plantType.replace(/_/g, ' '),
          task.task_type,
        ];
        return searchableValues.some(
          (value) =>
            typeof value === 'string' && normalizeSearchText(value).includes(normalizedSearchQuery)
        );
      });
    },
    [normalizedSearchQuery, normalizeSearchText, getPlantDetails]
  );

  const sortTasks = React.useCallback(
    (taskList: TaskTemplate[]) => sortCareTasks(taskList, sortBy, careCtx),
    [sortBy, careCtx]
  );

  const isSearching = normalizedSearchQuery.length > 0;

  // Tasks after search only — used for raw date lookups (ignores type/overdue filters)
  const searchFilteredTasks = useMemo(
    () => filterTasksBySearch(visibleTasks),
    [visibleTasks, filterTasksBySearch]
  );

  // Search + every View Options filter — the one list the plan is built from.
  const filteredTasks = useMemo(
    () => filterCareTasks(searchFilteredTasks, filters, careCtx),
    [searchFilteredTasks, filters, careCtx]
  );

  // Chip counts answer "how many would I get if I picked this?", so they run
  // against the search-filtered list rather than the already-filtered one — a
  // chip must not narrow its own count to zero. The week window stays
  // unapplied: a filter narrows the whole plan, not just the page on screen.
  const facetCounts = useMemo(
    () => countCareFacets(searchFilteredTasks, filters, careCtx),
    [searchFilteredTasks, filters, careCtx]
  );

  // Pre-build a date→tasks map so calendar cells do O(1) lookups instead of O(tasks) per cell
  const tasksByDateKey = useMemo(() => {
    const map = new Map<string, TaskTemplate[]>();
    for (const task of filteredTasks) {
      if (!task.next_due_at) continue;
      const key = farmDateKey(task.next_due_at);
      if (!key) continue;
      const arr = map.get(key);
      if (arr) {
        arr.push(task);
      } else {
        map.set(key, [task]);
      }
    }
    return map;
  }, [filteredTasks]);

  // Raw date map — search-filtered only, ignores type/overdue filters
  // Used to distinguish "no tasks exist" from "tasks hidden by filter"
  const rawTasksByDateKey = useMemo(() => {
    const map = new Map<string, TaskTemplate[]>();
    for (const task of searchFilteredTasks) {
      if (!task.next_due_at) continue;
      const key = farmDateKey(task.next_due_at);
      if (!key) continue;
      const arr = map.get(key);
      if (arr) {
        arr.push(task);
      } else {
        map.set(key, [task]);
      }
    }
    return map;
  }, [searchFilteredTasks]);

  const getTasksForDate = React.useCallback(
    (date: Date) => {
      const key = calendarDateKey(date);
      return key ? tasksByDateKey.get(key) || [] : [];
    },
    [tasksByDateKey]
  );

  const getRawTasksForDate = React.useCallback(
    (date: Date) => {
      const key = calendarDateKey(date);
      return key ? rawTasksByDateKey.get(key) || [] : [];
    },
    [rawTasksByDateKey]
  );

  const harvestsReady = useMemo(
    () => computeHarvestsReady(plants, harvestEntries, farmDay, visibleTasks),
    [plants, harvestEntries, farmDay, visibleTasks]
  );

  // `calendarDaysOverdue` rather than a date comparison of its own: it is the
  // definition the rest of the schedule already uses, and the counts below have
  // to agree with this list exactly or they would send the plan to a section
  // that does not exist.
  const overdueTasks = useMemo(
    () => filteredTasks.filter((task) => calendarDaysOverdue(task, farmDay) !== null),
    [filteredTasks, farmDay]
  );

  const filteredHarvestsReady = useMemo(
    () =>
      normalizedSearchQuery
        ? harvestsReady.filter((item: HarvestReadyItem) => {
            const plantName = item.plant.name || '';
            const plantLocation = item.plant.location || '';
            const plantType = item.plant.plant_type || '';
            return [plantName, plantLocation, plantType, plantType.replace(/_/g, ' ')].some(
              (value) => normalizeSearchText(value).includes(normalizedSearchQuery)
            );
          })
        : harvestsReady,
    [harvestsReady, normalizedSearchQuery, normalizeSearchText]
  );

  // Split on `isReady` rather than handing the screen one list: only the ready
  // half is due or overdue, and only that half earns a section pinned above
  // Overdue. `computeHarvestsReady` already sorted both, so the first and last
  // entry of `harvestsSoon` are its day range.
  const harvestsReadyNow = useMemo(
    () => filteredHarvestsReady.filter((item: HarvestReadyItem) => item.isReady),
    [filteredHarvestsReady]
  );

  const harvestsSoon = useMemo(
    () => filteredHarvestsReady.filter((item: HarvestReadyItem) => !item.isReady),
    [filteredHarvestsReady]
  );

  const todayTasks = useMemo(() => {
    if (isSearching) return [];
    if (!filteredTasks || filteredTasks.length === 0) return [];
    const todayKey = farmDateKey(farmDay);
    return filteredTasks.filter((task) => {
      if (!task || !task.next_due_at) return false;
      return farmDateKey(task.next_due_at) === todayKey;
    });
  }, [isSearching, filteredTasks, farmDay]);

  // A rolling seven days from today rather than a Sun–Sat week: the plan never
  // spends its later-days rows on days already gone.
  // Open work from today through the next six days — the plan's rolling window.
  const upcomingTasks = useMemo(() => {
    if (!filteredTasks || filteredTasks.length === 0) return [];
    const startKey = farmDateKey(farmDay);
    const endKey = startKey ? addDaysToDateKey(startKey, 7) : null;
    if (!startKey || !endKey) return [];
    return filteredTasks.filter((task) => {
      if (!task || !task.next_due_at) return false;
      const dueKey = farmDateKey(task.next_due_at);
      return dueKey !== null && dueKey >= startKey && dueKey < endKey;
    });
  }, [filteredTasks, farmDay]);

  const tasksForDisplay = useMemo(() => {
    if (isSearching) return filteredTasks;
    if (!selectedDate) return upcomingTasks;
    const selectedKey = calendarDateKey(selectedDate);
    return upcomingTasks.filter((t) => {
      if (!t.next_due_at) return true;
      return farmDateKey(t.next_due_at) !== selectedKey;
    });
  }, [isSearching, filteredTasks, upcomingTasks, selectedDate]);

  return {
    // Raw state — orphaned (deleted-bed) tasks excluded so they never surface
    tasks: visibleTasks,
    templatesById,
    todayLogs,
    plants,
    initialLoading,
    refreshing,
    error,
    isStale,
    lastUpdatedAt,
    isMountedRef,
    // Data operations
    loadData,
    handleRefresh,
    // Derived data
    plantMap,
    filteredTasks,
    overdueTasks,
    tasksByDateKey,
    harvestsReadyNow,
    harvestsSoon,
    todayTasks,
    tasksForDisplay,
    facetCounts,
    plotResolution,
    isSearching,
    // Helpers
    getTasksForDate,
    getRawTasksForDate,
    getPlantDetails,
    getTaskPriority,
    sortTasks,
  };
}
