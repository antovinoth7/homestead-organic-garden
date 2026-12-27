import { useCallback, useRef } from 'react';
import { getBeds } from '@/services/beds';
import type { Bed, Plant } from '@/types/database.types';
import type { PlantFormPrefill } from '@/types/navigation.types';
import { logger } from '@/utils/logger';
import { plantAgainPrefill } from '@/utils/plantFormPrefill';

/**
 * "Plant again": opens the add form filled in from a finished crop. The new
 * season is a new record, so the finished one is never written to.
 */
export function usePlantAgain(
  openForm: (prefill: PlantFormPrefill) => void
): (plant: Plant) => Promise<void> {
  // Reading the beds can wait on the network, and a second tap must not open two forms.
  const openingRef = useRef(false);

  return useCallback(
    async (plant: Plant): Promise<void> => {
      if (openingRef.current) return;
      openingRef.current = true;
      let beds: Bed[] = [];
      try {
        beds = plant.bed_id ? await getBeds() : [];
      } catch (error: unknown) {
        // The grower picks the bed in the form instead.
        logger.warn('Plant again: beds unavailable', error as Error);
      } finally {
        openingRef.current = false;
      }
      openForm(plantAgainPrefill(plant, beds));
    },
    [openForm]
  );
}
