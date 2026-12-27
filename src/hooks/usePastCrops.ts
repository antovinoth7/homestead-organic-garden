import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { JournalEntry, Plant } from '@/types/database.types';
import { getAllPlants, getCachedPlants } from '@/services/plants';
import { getHarvestJournalMetadata } from '@/services/journal';
import { CACHE_KEYS, invalidate } from '@/lib/dataCache';
import { cropsAwaitingFinish, groupPastCropsByYear } from '@/utils/cropFinish';
import type { PastCropYear } from '@/utils/cropFinish';
import { getErrorMessage } from '@/utils/errorLogging';
import { harvestTotalLabel } from '@/utils/harvestStats';
import { logger } from '@/utils/logger';
import { searchPlants } from '@/utils/plantFilters';

export interface UsePastCropsResult {
  /** Growing crops past their season, longest first, narrowed by the search. */
  awaiting: Plant[];
  /** Finished crops by the year they ended, newest first, narrowed by the search. */
  years: PastCropYear[];
  /** Plant id → what it gave in all, e.g. "4.2 kg". Absent for a crop never harvested. */
  harvestLabels: ReadonlyMap<string, string>;
  /** True until the first load settles; later focuses refresh silently. */
  loading: boolean;
  refreshing: boolean;
  /** Pull-to-refresh: reaches past the cache. */
  refresh: () => Promise<void>;
  /** Silent reload, e.g. after a crop is finished here. */
  reload: () => Promise<void>;
}

const NO_ENTRIES: JournalEntry[] = [];

function labelHarvests(entries: readonly JournalEntry[]): ReadonlyMap<string, string> {
  const byPlant = new Map<string, JournalEntry[]>();
  for (const entry of entries) {
    if (!entry.plant_id) continue;
    const list = byPlant.get(entry.plant_id);
    if (list) list.push(entry);
    else byPlant.set(entry.plant_id, [entry]);
  }
  const labels = new Map<string, string>();
  for (const [plantId, list] of byPlant) {
    const label = harvestTotalLabel(list);
    if (label) labels.set(plantId, label);
  }
  return labels;
}

/** Everything the Past crops screen shows: the crops to ask about, and the finished ones. */
export function usePastCrops(searchQuery: string): UsePastCropsResult {
  const [plants, setPlants] = useState<Plant[]>([]);
  const [harvests, setHarvests] = useState<JournalEntry[]>(NO_ENTRIES);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);

  // The harvest totals are an extra on each row: without them the list still stands.
  const fetchHarvests = useCallback(async (): Promise<void> => {
    try {
      setHarvests(await getHarvestJournalMetadata());
    } catch (error: unknown) {
      logger.warn('Past crops: harvest totals unavailable', error as Error);
    }
  }, []);

  const fetchAll = useCallback(
    async (alertOnError: boolean): Promise<void> => {
      const harvestsRead = fetchHarvests();
      try {
        setPlants(await getAllPlants());
      } catch (error: unknown) {
        if (alertOnError) Alert.alert('Error', getErrorMessage(error));
        else logger.warn('Past crops: background refresh failed', error as Error);
      }
      await harvestsRead;
    },
    [fetchHarvests]
  );

  const reload = useCallback(() => fetchAll(false), [fetchAll]);

  const refresh = useCallback(async (): Promise<void> => {
    setRefreshing(true);
    try {
      invalidate(CACHE_KEYS.ALL_PLANTS);
      await fetchAll(true);
    } finally {
      setRefreshing(false);
    }
  }, [fetchAll]);

  useFocusEffect(
    useCallback(() => {
      const instant = getCachedPlants();
      if (instant !== null) setPlants(instant);

      if (hasLoadedRef.current) {
        void fetchAll(false);
        return;
      }
      hasLoadedRef.current = true;
      void fetchAll(true).finally(() => setLoading(false));
    }, [fetchAll])
  );

  const found = useMemo(() => searchPlants(plants, searchQuery), [plants, searchQuery]);
  const awaiting = useMemo(() => cropsAwaitingFinish(found), [found]);
  const years = useMemo(() => groupPastCropsByYear(found), [found]);
  const harvestLabels = useMemo(() => labelHarvests(harvests), [harvests]);

  return { awaiting, years, harvestLabels, loading, refreshing, refresh, reload };
}
