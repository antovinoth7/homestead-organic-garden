import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getPlant, peekCachedPlant, updatePlant } from '@/services/plants';
import { getTaskTemplates } from '@/services/tasks';
import { getJournalMetadata } from '@/services/journal';
import { Plant, TaskTemplate, JournalEntry, JournalEntryType } from '@/types/database.types';
import { checkAndAdvanceStage, isPlantArchived } from '@/utils/plantHelpers';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';
import { getErrorMessage } from '@/utils/errorLogging';

interface PlantDetailData {
  plant: Plant | null;
  tasks: TaskTemplate[];
  journalEntries: JournalEntry[];
  harvestEntries: JournalEntry[];
  loading: boolean;
  reload: (options?: { silent?: boolean }) => Promise<void>;
}

/**
 * Loads a plant with its tasks and harvest journal entries, auto-advancing the
 * growth stage when the computed stage differs from what is stored.
 *
 * Opening a plant paints at once from the in-memory plant list it was opened
 * from — `peekCachedPlant` hands back that very object, photo resolved — and
 * `getPlant` revalidates behind it. The skeleton is only for a plant memory
 * does not hold. Before this, every open waited on a Firestore read, which on a
 * weak link could mean a long skeleton for a plant already on the phone.
 *
 * One load per focus: the first is the open, later ones refresh in place.
 * (It used to load on mount *and* on the initial focus event, which React
 * Navigation also emits, doubling the reads and any growth-stage write.)
 */
export function usePlantDetail(plantId: string | undefined): PlantDetailData {
  const [plant, setPlant] = useState<Plant | null>(() =>
    plantId ? peekCachedPlant(plantId) : null
  );
  const [tasks, setTasks] = useState<TaskTemplate[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [harvestEntries, setHarvestEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(plant === null);
  const isMountedRef = useRef(true);
  /**
   * The plant whose data is on screen. A different id on a later focus means
   * the same screen was re-targeted — navigating to the focused route name
   * reuses it with new params — so that load is treated as a fresh open.
   */
  const loadedIdRef = useRef<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const reload = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!plantId) return;
      if (isMountedRef.current && !options?.silent) {
        setLoading(true);
      }

      // The plant is a network read; tasks and journal entries are almost
      // always served from memory. Each lands as soon as it is ready rather
      // than the lists waiting behind the plant's round trip.
      const loadPlant = async (): Promise<void> => {
        const plantData = await getPlant(plantId);
        if (!isMountedRef.current) return;
        setPlant(plantData);

        // Auto-advance growth stage if computed stage differs from stored stage.
        // Only ever on the revalidated plant, never on the cached paint.
        if (plantData && !isPlantArchived(plantData)) {
          const profile = getPlantCareProfile(plantData.plant_variety ?? '', plantData.plant_type);
          const advancedStage = checkAndAdvanceStage(plantData, profile);
          if (advancedStage) {
            try {
              await updatePlant(plantData.id, { growth_stage: advancedStage });
              if (!isMountedRef.current) return;
              setPlant((prev) => (prev ? { ...prev, growth_stage: advancedStage } : prev));
            } catch {
              // Non-critical — stage will self-correct on next focus
            }
          }
        }
      };

      const loadRelated = async (): Promise<void> => {
        // Metadata fetch skips O(entries × photos) image resolution on mount and
        // on every focus; the Pictures tab resolves journal photos lazily.
        const [allTasks, allJournalEntries] = await Promise.all([
          getTaskTemplates(),
          getJournalMetadata(),
        ]);
        if (!isMountedRef.current) return;
        setTasks(allTasks.filter((t) => t.plant_id === plantId));
        const plantEntries = allJournalEntries
          .filter((e) => e.plant_id === plantId)
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setJournalEntries(plantEntries);
        setHarvestEntries(plantEntries.filter((e) => e.entry_type === JournalEntryType.Harvest));
      };

      try {
        await Promise.all([loadPlant(), loadRelated()]);
      } catch (error: unknown) {
        if (!isMountedRef.current) return;
        if (!options?.silent) {
          Alert.alert('Error', getErrorMessage(error));
        }
      } finally {
        // Unconditional, so a silent first load also retires a skeleton.
        if (isMountedRef.current) setLoading(false);
      }
    },
    [plantId]
  );

  useFocusEffect(
    useCallback(() => {
      if (!plantId) return;
      if (loadedIdRef.current === plantId) {
        // Back from an edit, a journal entry or another tab: refresh in place.
        void reload({ silent: true });
        return;
      }

      // An open, or the screen re-targeted at another plant: show what memory
      // holds for this one — never the previous plant — and load it, loudly
      // only when there was nothing to show.
      const switching = loadedIdRef.current !== null;
      loadedIdRef.current = plantId;
      const cached = peekCachedPlant(plantId);
      setPlant(cached);
      if (switching) {
        setTasks([]);
        setJournalEntries([]);
        setHarvestEntries([]);
      }
      void reload({ silent: cached !== null });
    }, [plantId, reload])
  );

  return { plant, tasks, journalEntries, harvestEntries, loading, reload };
}
