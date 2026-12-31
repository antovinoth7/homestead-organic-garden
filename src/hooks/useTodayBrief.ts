/**
 * useTodayBrief — assembles everything the Today screen renders.
 *
 * The screen consumes one `TodayBrief` and composes blocks; all the joining,
 * counting and wording happens here on top of pure utils. That keeps the screen
 * free of service imports and keeps the logic testable.
 *
 * Cache-first paint is preserved from the previous inline implementation: the
 * local caches paint first, then the network revalidates silently.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bed,
  PlantNowRecommendation,
  PlantProfile,
  PlantType,
  PlotBrief,
  TodayBrief,
} from '@/types/database.types';
import { getMonthlyHighlight } from '@/config/almanac';
import { getSeasonIconKey } from '@/config/iconRegistry';
import { getTamilNaduPlantingWindows } from '@/config/tamilNaduPlantingCalendar';
import { getTodaySeasonalAdvisory } from '@/config/todaySeasonalAdvisories';
import {
  AgroClimaticZoneId,
  resolveActiveZone,
  TAMIL_NADU_METEOROLOGICAL_ZONE,
} from '@/config/zones';
import { CACHE_KEYS, invalidate, invalidatePrefix } from '@/lib/dataCache';
import { getFarmAlerts, isActionable } from '@/services/alerts';
import { getCrossBedStatus, getHarvestGapWarnings } from '@/services/beds';
import { createEmptyProfiles, getProfileEntry } from '@/services/plantProfiles';
import {
  getStoredTodayBriefSources,
  getTodayBriefSources,
  TodayBriefSources,
} from '@/services/todayBrief';
import { withOpenFeedings } from '@/services/taskSchedulingLogic';
import { resolveWeatherCoords, WEATHER_FRESH_MS } from '@/services/weather';
import { useWeatherByPlot } from '@/hooks/useWeatherByPlot';
import { useWeatherLocations, WeatherPlot } from '@/hooks/useWeatherLocations';
import { advanceDay, advanceStaleCheck } from '@/utils/briefClock';
import { getErrorMessage } from '@/utils/errorLogging';
import { locationKey } from '@/utils/locationHelpers';
import { getLongCropTiles } from '@/utils/longCropTiles';
import { isNetworkAvailable } from '@/utils/networkState';
import { buildNeedsActionItems } from '@/utils/needsActionItems';
import { filterPotAndGround, getPlantHealthSummary } from '@/utils/plantHealth';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';
import { isPlantArchived } from '@/utils/plantHelpers';
import { cropsInSeason } from '@/utils/harvestWindow';
import { getPerennialCareBrief } from '@/utils/perennialCare';
import { countBedLifecycles } from '@/utils/plotBedCounts';
import { buildPlotBriefLine } from '@/utils/plotBriefLine';
import { groupByPlot } from '@/utils/plotGrouping';
import { isJsonEqual, reuseUnchanged } from '@/utils/structuralShare';
import { getSeasonProgress } from '@/utils/seasonProgress';
import { toPlantNowChips } from '@/utils/sowNowChips';
import { countRemaining, summarizeTasksByPlot, summarizeTodayTasks } from '@/utils/taskSummary';
import { countJobsByDate, DayJobs } from '@/utils/upcomingJobs';
import { describeDay, FARM_TIMEZONE, selectForecastDays } from '@/utils/weatherWords';

/** Chips shown before the row defers to "All N ›". */
export interface UseTodayBriefResult {
  /** Never null — zeroed while loading, so the screen needs no null branch. */
  brief: TodayBrief;
  /** True only on a cold start with nothing cached to paint. */
  loading: boolean;
  /**
   * False until there is something real to paint — the caches, or the first
   * load settling either way. The brief cannot say this itself: with no plots
   * configured it always carries one fallback card, loaded or not.
   */
  hydrated: boolean;
  error: string | null;
  /**
   * When the last load threw (epoch ms), silent or not — the brief on screen is
   * then older than it looks. `null` once a load succeeds. A time rather than a
   * flag so the notice can date the data against it without reading the clock
   * during render.
   */
  refreshFailedAt: number | null;
  /**
   * When the sources were last read with the network up (epoch ms), or `null`
   * when they have not been this session. A load that succeeds offline is
   * served from the local store and does not move it.
   */
  lastSyncedAt: number | null;
  /**
   * Re-read the sources. `fresh` (pull-to-refresh) drops the in-memory copies
   * first so the reads go to Firestore instead of returning what was fetched
   * moments ago.
   */
  reload: (options?: {
    silent?: boolean;
    forceWeather?: boolean;
    fresh?: boolean;
  }) => Promise<void>;
  /** Force-refresh one plot from the forecast overlay. */
  refreshWeatherFor: (plotId: string) => Promise<void>;
  /**
   * Forecast-date → job counts for one plot, for the forecast overlay's rows.
   * Counts, not text: the overlay's today card sets the total and the overdue
   * figure in different type, so it does its own formatting.
   */
  jobsByDateFor: (plotId: string) => ReadonlyMap<string, DayJobs>;
}

/** Matches the service's own default so a pre-load render is coherent, not blank. */
const EMPTY_SOURCES: TodayBriefSources = {
  tasks: [],
  logs: [],
  allTemplates: [],
  plants: [],
  beds: [],
  locationConfig: { parentLocations: [], childLocations: [] },
  farmConfig: { families_count: 1, goals: ['self_sufficiency'] },
  profiles: createEmptyProfiles(),
};

/** `next` when it differs from `prev` by content, else `prev`. */
const sameOr = <T>(prev: T, next: T): T => (isJsonEqual(prev, next) ? prev : next);

/**
 * `next`, keeping `prev`'s value for every field whose content did not change —
 * and `prev` itself when none did, so the `setSources` bails out. Every reload
 * re-filters tasks, logs and templates into new arrays (`scopeToKnownPlants`),
 * and the derived alerts, plot groups and cards below key off those fields:
 * without this, switching to Today re-derived all of it for identical data.
 */
function shareSources(prev: TodayBriefSources, next: TodayBriefSources): TodayBriefSources {
  const shared: TodayBriefSources = {
    tasks: reuseUnchanged(prev.tasks, next.tasks),
    logs: reuseUnchanged(prev.logs, next.logs),
    allTemplates: reuseUnchanged(prev.allTemplates, next.allTemplates),
    plants: reuseUnchanged(prev.plants, next.plants),
    beds: reuseUnchanged(prev.beds, next.beds),
    locationConfig: sameOr(prev.locationConfig, next.locationConfig),
    farmConfig: sameOr(prev.farmConfig, next.farmConfig),
    profiles: sameOr(prev.profiles, next.profiles),
  };
  const unchanged = (Object.keys(shared) as (keyof TodayBriefSources)[]).every(
    (key) => shared[key] === prev[key]
  );
  return unchanged ? prev : shared;
}

/**
 * "Friday, 31 July" — en-GB puts the day before the month, as the design does.
 * The weekday is formatted separately because `toLocaleDateString` runs the
 * three parts together without the comma.
 */
function formatDateLabel(date: Date): string {
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'long' });
  const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  return `${weekday}, ${day}`;
}

export function useTodayBrief(): UseTodayBriefResult {
  const [sources, setSources] = useState<TodayBriefSources>(EMPTY_SOURCES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [refreshFailedAt, setRefreshFailedAt] = useState<number | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  // `sources` came from a real read — the caches or a load — rather than being
  // the zeroed placeholder. Only then can an empty brief mean an empty farm.
  const [hasRealData, setHasRealData] = useState(false);
  const isMountedRef = useRef(true);

  // The day everything dated is derived from, and when weather staleness was
  // last read. State rather than `new Date()` inside the memos: this screen
  // stays mounted for the life of the process, so a memo that read the clock
  // once kept yesterday's season day and planting windows until a restart.
  // Both only change identity when they have gone out of date — see `briefClock`.
  const [today, setToday] = useState(() => new Date());
  const [staleCheckedAt, setStaleCheckedAt] = useState(() => Date.now());

  const refreshClock = useCallback(() => {
    const now = new Date();
    setToday((prev) => advanceDay(prev, now));
    setStaleCheckedAt((prev) => advanceStaleCheck(prev, now.getTime()));
  }, []);

  const { plots: configuredWeatherPlots, loading: weatherLocationsLoading } = useWeatherLocations();

  const load = useCallback(async (options?: { silent?: boolean }) => {
    if (isMountedRef.current && !options?.silent) setLoading(true);
    try {
      const next = await getTodayBriefSources();
      if (!isMountedRef.current) return;
      setSources((prev) => shareSources(prev, next));
      setError(null);
      setRefreshFailedAt(null);
      setHasRealData(true);
      // The Care Plan's rule: only a read made online is a sync. Offline, the
      // services answer from the local store and this succeeds without one.
      if (isNetworkAvailable()) setLastSyncedAt(Date.now());
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      if (!options?.silent) setError(getErrorMessage(err));
      // Silent reloads too: those are the ones that used to fail unseen.
      setRefreshFailedAt(Date.now());
    } finally {
      if (isMountedRef.current) {
        if (!options?.silent) setLoading(false);
        // Either way: a failed first load has an error to show, not a skeleton.
        setHydrated(true);
      }
    }
  }, []);

  // Paint whatever the caches hold before the network resolves, so a cold start
  // isn't blocked behind Firestore. Returns true when it painted real data.
  const hydrateFromCache = useCallback(async (): Promise<boolean> => {
    try {
      const stored = await getStoredTodayBriefSources();
      if (!isMountedRef.current || !stored) return false;
      setSources((prev) => shareSources(prev, stored));
      setLoading(false);
      setHydrated(true);
      setHasRealData(true);
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    void (async () => {
      const painted = await hydrateFromCache();
      // Painted already → revalidate silently; otherwise let `load` drive the
      // skeleton for a true first-ever launch.
      await load({ silent: painted });
    })();
    return () => {
      isMountedRef.current = false;
    };
  }, [hydrateFromCache, load]);

  // ─── Derived ───────────────────────────────────────────────────────────────

  const { logs, plants, beds, locationConfig, farmConfig, profiles } = sources;
  const plantsById = useMemo(() => new Map(plants.map((p) => [p.id, p])), [plants]);
  // A tree's feeding is on time for as long as its months are open.
  const tasks = useMemo(
    () => withOpenFeedings(sources.tasks, plantsById, today),
    [sources.tasks, plantsById, today]
  );
  const allTemplates = useMemo(
    () => withOpenFeedings(sources.allTemplates, plantsById, today),
    [sources.allTemplates, plantsById, today]
  );
  const district = farmConfig.district ?? null;
  const activeZone = useMemo(() => resolveActiveZone(farmConfig), [farmConfig]);

  const plantsByBedId = useMemo(() => {
    const map: Record<string, typeof plants> = {};
    for (const plant of plants) {
      if (plant.is_deleted || !plant.bed_id) continue;
      (map[plant.bed_id] ??= []).push(plant);
    }
    return map;
  }, [plants]);

  const bedNames = useMemo(() => Object.fromEntries(beds.map((b) => [b.id, b.name])), [beds]);

  // `PlotGroup` carries bed ids, not beds; the plot line needs the records
  // themselves for their `last_*` dates.
  const bedsById = useMemo(() => new Map(beds.map((b) => [b.id, b])), [beds]);

  // "Empty" means no *active* plants, matching `BedWithCoverage.active_plant_count`
  // that the previous screen passed here.
  const emptyOrRestingBedCount = useMemo(
    () =>
      beds.filter((bed) => {
        if (bed.is_resting) return true;
        const bedPlants = plantsByBedId[bed.id] ?? [];
        return bedPlants.every((plant) => isPlantArchived(plant));
      }).length,
    [beds, plantsByBedId]
  );

  // Same inputs the previous screen fed the alerts service, so what counts as
  // "needs action" is unchanged by this redesign.
  const farmAlerts = useMemo(
    () =>
      getFarmAlerts({
        plants,
        todayTasks: tasks,
        allTasks: allTemplates,
        rotationStatuses: getCrossBedStatus(beds, plantsByBedId),
        harvestGapWarnings: getHarvestGapWarnings(beds),
        bedNames,
        emptyOrRestingBedCount,
      }),
    [plants, tasks, allTemplates, beds, plantsByBedId, bedNames, emptyOrRestingBedCount]
  );

  // Exceptions only: routine scheduled work is stated by the plot cards' due /
  // overdue counts, so anything with a task behind it is filtered out here
  // rather than counted twice under two different rules. See `isActionable`.
  const exceptions = useMemo(() => farmAlerts.filter(isActionable), [farmAlerts]);

  const grouping = useMemo(
    () =>
      groupByPlot({
        parentLocations: locationConfig.parentLocations ?? [],
        fallbackName: district ?? 'My Farm',
        plants,
        beds,
        tasks,
        logs,
        alerts: exceptions,
      }),
    [locationConfig.parentLocations, district, plants, beds, tasks, logs, exceptions]
  );

  // The grouping is what knows which plot each exception sits on — reuse it
  // instead of resolving plant/bed ids a second time.
  const needsAction = useMemo(
    () => buildNeedsActionItems({ groups: grouping.groups, plantsById, bedNames }),
    [grouping.groups, plantsById, bedNames]
  );

  // Unassigned/unrecognised groups must use a district/default reading rather
  // than silently borrowing the first configured plot's GPS pin.
  const fallbackWeatherPlot = useMemo<WeatherPlot>(
    () => ({ name: '__weather_fallback__', ...resolveWeatherCoords(undefined, district) }),
    [district]
  );

  const weatherPlots = useMemo(() => {
    if (weatherLocationsLoading) return [];
    const configuredKeys = new Set(configuredWeatherPlots.map((plot) => locationKey(plot.name)));
    const needsFallback = grouping.groups.some(
      (group) => !configuredKeys.has(locationKey(group.name))
    );
    return needsFallback
      ? [...configuredWeatherPlots, fallbackWeatherPlot]
      : configuredWeatherPlots;
  }, [configuredWeatherPlots, fallbackWeatherPlot, grouping.groups, weatherLocationsLoading]);

  const {
    byPlotName,
    loading: weatherLoading,
    refresh: refreshWeather,
  } = useWeatherByPlot(weatherPlots);

  /** Plot name → its weather plot, matched case-insensitively on the free text. */
  const weatherPlotByKey = useMemo(() => {
    const map = new Map<string, WeatherPlot>();
    for (const plot of configuredWeatherPlots) map.set(locationKey(plot.name), plot);
    return map;
  }, [configuredWeatherPlots]);

  const plotBriefs = useMemo<PlotBrief[]>(() => {
    const summaries = summarizeTasksByPlot(grouping.groups);

    return grouping.groups.map((group) => {
      const summary = summaries.get(group.id);
      // Pots and ground only: the card's crop and health figures must equal
      // what the plant list shows when one is tapped. Bed plants are counted by
      // `bedCount`, which routes to the Beds tab.
      const potPlants = filterPotAndGround(group.plants);
      // `PlotGroup` carries bed ids; both the bed strip's tally and the context
      // line need the records themselves, so resolve them once.
      const plotBeds = group.bedIds
        .map((id) => bedsById.get(id))
        .filter((bed): bed is Bed => bed !== undefined);
      // Buckets with no configured plot use the explicit district/default
      // request above. They never borrow another plot's private GPS forecast.
      const matched = weatherPlotByKey.get(locationKey(group.name));
      const weatherPlot = matched ?? fallbackWeatherPlot;
      const forecast = weatherPlot ? (byPlotName.get(weatherPlot.name) ?? null) : null;
      const today = selectForecastDays(forecast).today;
      const description = describeDay(today);
      const fetchedAt = forecast?.fetched_at ?? null;

      return {
        id: group.id,
        name: group.name,
        isConfigured: group.isConfigured,
        district,
        cropCount: potPlants.length,
        bedCount: group.bedIds.length,
        bedStatus: countBedLifecycles(plotBeds, plantsByBedId),
        dueCount: summary?.todayTasks.length ?? 0,
        overdueCount: summary?.overdueCount ?? 0,
        health: getPlantHealthSummary(potPlants),
        // Scoped to the whole plot, not just its pots and ground: "what is
        // going on here" has to account for the beds too, which the counts
        // above deliberately exclude.
        line: buildPlotBriefLine({
          summary,
          forecast,
          plants: group.plants,
          beds: plotBeds,
          bedNames,
          plantsById,
        }),
        weather: {
          lat: weatherPlot?.lat ?? 0,
          lng: weatherPlot?.lng ?? 0,
          source: weatherPlot.source,
          forecast,
          today,
          condition: description.id,
          conditionLabel: description.label,
          conditionIconKey: description.iconKey,
          fetched_at: fetchedAt,
          // Staleness is a function of elapsed time, so it is measured against
          // a clock reading that every reload and foreground retakes. Reading
          // the clock in here instead froze the answer for as long as the other
          // inputs held still, leaving a screen open past WEATHER_FRESH_MS (3h)
          // claiming fresh data.
          stale: fetchedAt
            ? staleCheckedAt - new Date(fetchedAt).getTime() > WEATHER_FRESH_MS
            : false,
          // Covers revalidation, not just the cold fetch: the overlay's stale
          // banner only exists when a forecast is already painted, so gating
          // this on `forecast === null` left its Retry with no feedback at all.
          loading: weatherLoading,
        },
      };
    });
  }, [
    grouping,
    weatherPlotByKey,
    fallbackWeatherPlot,
    byPlotName,
    weatherLoading,
    staleCheckedAt,
    district,
    bedsById,
    bedNames,
    plantsById,
    plantsByBedId,
  ]);

  const totals = useMemo(() => summarizeTodayTasks(tasks, logs), [tasks, logs]);
  const season = useMemo(
    () => getSeasonProgress(today, activeZone ?? TAMIL_NADU_METEOROLOGICAL_ZONE),
    [today, activeZone]
  );
  const month = useMemo(
    () => getMonthlyHighlight(today, activeZone, season.seasonId),
    [today, activeZone, season.seasonId]
  );

  const windows = useMemo(
    () =>
      activeZone ? getTamilNaduPlantingWindows(activeZone.id as AgroClimaticZoneId, today) : null,
    [today, activeZone]
  );

  // Bound to the loaded profiles so `sowNowChips` stays a pure util with no
  // service import. Falls through to the default catalog for crops the grower
  // has never customised, which is most of them.
  //
  // Spacing needs the second fallback. A `PlantProfile` holds the grower's care
  // *overrides* — the type says as much — and the bundled care profiles are the
  // base those fall back to, but `getProfileEntry` answers with the override
  // alone: `DEFAULT_PLANT_PROFILES` is built from the catalog's names and
  // varieties and carries no `spacingCm` at all. Without this the tile's
  // centimetres never resolved for anyone, and every crop fell through to the
  // calendar's sentence, which is too long for a half-width card.
  //
  // Only spacing is merged. `daysToHarvest` needs no help: the calendar rule
  // always states `maturityDays`, and that already wins inside `toPlantNowChips`.
  const lookupProfile = useCallback(
    (plantType: PlantType, name: string): PlantProfile | undefined => {
      const stored = getProfileEntry(profiles, plantType, name);
      if (stored?.spacingCm !== undefined) return stored;
      const spacingCm = getPlantCareProfile(name, plantType)?.spacingCm;
      if (spacingCm === undefined) return stored;
      return { ...(stored ?? { plantType, name }), spacingCm };
    },
    [profiles]
  );

  const plantNow = useMemo<PlantNowRecommendation[]>(() => {
    if (!windows) return [];
    // Destructured because `windows.current` is a sowing-window field, not a
    // React ref — reading it through the object makes the compiler treat it as
    // one and give up on memoizing this.
    const { current: currentWindows, closing } = windows;
    const closingKeys = new Set(closing.map((entry) => `${entry.plantType}:${entry.plantName}`));
    return toPlantNowChips(currentWindows, {
      lookup: lookupProfile,
      closingKeys,
    });
  }, [windows, lookupProfile]);

  const plantLongCrops = useMemo(
    () => (activeZone ? getLongCropTiles(activeZone.id as AgroClimaticZoneId, today) : []),
    [today, activeZone]
  );

  // Names only — next month's crops are context for planning, not tiles to act
  // on today, so they get a labelled line and no artwork.
  const openingNext = useMemo(
    () => (windows ? [...new Set(windows.openingNext.map((entry) => entry.plantName))] : []),
    [windows]
  );

  // The month itself, so the card can name it rather than say "next month" —
  // the calendar knows which month it counted, and a grower buying seed wants
  // the name. A fixed year: only the month name is being formatted.
  const openingNextLabel = useMemo(
    () =>
      windows
        ? new Date(2000, windows.openingNextMonth - 1, 1).toLocaleDateString('en-GB', {
            month: 'long',
          })
        : '',
    [windows]
  );

  const perennialCare = useMemo(
    () =>
      getPerennialCareBrief(
        plants,
        season.seasonId,
        activeZone?.id as AgroClimaticZoneId | undefined
      ),
    [plants, season.seasonId, activeZone]
  );

  const inHarvestSeason = useMemo(() => cropsInSeason(plants, today), [plants, today]);

  // Seasonal possibilities are a separate, non-diagnostic stream. They only
  // render after zone, season, and an active host crop all match a reviewed rule.
  const seasonTip = useMemo<{ title: string; message: string }>(() => {
    if (!activeZone) return { title: '', message: '' };
    const advisory = getTodaySeasonalAdvisory(
      plants,
      activeZone.id as AgroClimaticZoneId,
      season.seasonId
    );
    if (advisory) return { title: advisory.title, message: advisory.message };
    return { title: '', message: '' };
  }, [activeZone, plants, season.seasonId]);

  const plantingState = !district
    ? 'missing_district'
    : !activeZone
      ? 'unsupported_district'
      : (windows?.state ?? 'no_current_window');

  const brief = useMemo<TodayBrief>(
    () => ({
      dateLabel: formatDateLabel(today),
      remainingTasks: countRemaining(totals),
      completedTasks: totals.completed,
      needActionCount: needsAction.length,
      // Not on the placeholder: a first load that failed with nothing cached
      // would otherwise tell a grower with a full farm that it is empty.
      isEmptyFarm:
        hasRealData && plotBriefs.every((plot) => plot.cropCount === 0 && plot.bedCount === 0),
      plots: plotBriefs,
      needsAction,
      season,
      seasonNote: month.note,
      // The advisory stays month-and-zone keyed; only the badge was wrongly monthly.
      seasonIconKey: getSeasonIconKey(season.seasonId),
      seasonTip: seasonTip.message,
      seasonTipTitle: seasonTip.title,
      district,
      zoneLabel: activeZone?.name ?? null,
      plantingState,
      plantNow,
      plantLongCrops,
      openingNext,
      openingNextLabel,
      perennialCare,
      inHarvestSeason,
    }),
    [
      today,
      totals,
      hasRealData,
      needsAction,
      plotBriefs,
      season,
      month.note,
      seasonTip,
      district,
      activeZone,
      plantingState,
      plantNow,
      plantLongCrops,
      openingNext,
      openingNextLabel,
      perennialCare,
      inHarvestSeason,
    ]
  );

  // The same set `summarizeTodayTasks` builds internally, so the overlay's day
  // counts and the plot card's due count subtract completed work identically.
  const completedTemplateIds = useMemo(() => new Set(logs.map((log) => log.template_id)), [logs]);

  const jobsByDateFor = useCallback(
    (plotId: string): ReadonlyMap<string, DayJobs> => {
      const plot = plotBriefs.find((p) => p.id === plotId);
      const forecast = plot?.weather.forecast ?? null;
      // Only the days the overlay actually renders. `countJobsByDate` folds
      // overdue work onto the first date it is given, so passing the raw
      // `daily` array parked it on a past row that is filtered out before paint.
      const dates = selectForecastDays(forecast).available.map((d) => d.date);
      return countJobsByDate(allTemplates, grouping.resolveTaskPlotId, plotId, dates, {
        timeZone: forecast?.timezone ?? FARM_TIMEZONE,
        completedTemplateIds,
      });
    },
    [plotBriefs, allTemplates, grouping, completedTemplateIds]
  );

  const reload = useCallback(
    async (options?: { silent?: boolean; forceWeather?: boolean; fresh?: boolean }) => {
      refreshClock();
      if (options?.fresh) {
        invalidate(CACHE_KEYS.TODAY_TASK_LOGS, CACHE_KEYS.TASK_TEMPLATES, CACHE_KEYS.BEDS);
        invalidatePrefix(CACHE_KEYS.LOCATIONS);
      }
      await Promise.all([load(options), refreshWeather({ force: options?.forceWeather })]);
    },
    [load, refreshClock, refreshWeather]
  );

  const refreshWeatherFor = useCallback(
    async (plotId: string) => {
      const group = grouping.groups.find((candidate) => candidate.id === plotId);
      const matched = group ? weatherPlotByKey.get(locationKey(group.name)) : null;
      const target = (matched ?? fallbackWeatherPlot).name;
      // Naming a plot the weather hook is not tracking makes it a silent no-op,
      // which would leave the overlay's Retry doing nothing. Refresh the lot
      // instead — one wasted request beats a dead button.
      const tracked = weatherPlots.some((plot) => plot.name === target);
      await refreshWeather({ force: true, plotName: tracked ? target : undefined });
    },
    [fallbackWeatherPlot, grouping.groups, refreshWeather, weatherPlotByKey, weatherPlots]
  );

  return {
    brief,
    loading,
    hydrated,
    error,
    refreshFailedAt,
    lastSyncedAt,
    reload,
    refreshWeatherFor,
    jobsByDateFor,
  };
}
