import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';
import type { Plant } from '@/types/database.types';
import { archivePlant, snoozeCropFinish, startRatoon, unarchivePlant } from '@/services/plants';
import type { FinishPlantOptions } from '@/services/plants';
import { getErrorMessage } from '@/utils/errorLogging';
import { formatFarmDate } from '@/utils/farmDate';
import { ratoonStartKey } from '@/utils/longCropEnd';

/**
 * What the grower did to the crop: closed it, closed it to plant another, put the
 * question off, reopened it, or kept it as a ratoon.
 */
export type CropFinishChange = 'finished' | 'replaced' | 'snoozed' | 'broughtBack' | 'ratooned';

export interface UseCropFinishResult {
  /** The plant the Finish sheet is open for, or null while it is closed. */
  finishing: Plant | null;
  /** The sheet was opened by "Replace", so another plant follows this one. */
  isReplacing: boolean;
  /** The plant being written, or null when idle. One write runs at a time. */
  busyPlantId: string | null;
  openFinish: (plant: Plant) => void;
  openReplace: (plant: Plant) => void;
  closeFinish: () => void;
  confirmFinish: (options: FinishPlantOptions) => Promise<void>;
  /** "Still growing": holds the question back for a while. */
  stillGrowing: (plant: Plant) => Promise<void>;
  /** Asks first, then starts the plant's next ratoon. */
  keepRatoon: (plant: Plant) => void;
  /** Asks first, then returns the crop to the garden. */
  bringBack: (plant: Plant) => void;
}

/**
 * Finishing a crop, replacing it, keeping it as a ratoon, putting the question
 * off and bringing one back, with the state of the Finish sheet. Shared by plant detail, the plant list and Past
 * crops. `onChanged` runs after a write lands, for the caller to reload.
 */
export function useCropFinish(
  onChanged: (plant: Plant, change: CropFinishChange) => void | Promise<void>
): UseCropFinishResult {
  const [finishing, setFinishing] = useState<Plant | null>(null);
  const [isReplacing, setIsReplacing] = useState(false);
  const [busyPlantId, setBusyPlantId] = useState<string | null>(null);
  const busyRef = useRef(false);

  const run = useCallback(
    async (plant: Plant, change: CropFinishChange, write: () => Promise<void>): Promise<void> => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusyPlantId(plant.id);
      try {
        await write();
        setFinishing(null);
        await onChanged(plant, change);
      } catch (error: unknown) {
        Alert.alert('Error', getErrorMessage(error));
      } finally {
        busyRef.current = false;
        setBusyPlantId(null);
      }
    },
    [onChanged]
  );

  const openFinish = useCallback((plant: Plant) => {
    setIsReplacing(false);
    setFinishing(plant);
  }, []);

  const openReplace = useCallback((plant: Plant) => {
    setIsReplacing(true);
    setFinishing(plant);
  }, []);

  const closeFinish = useCallback(() => {
    if (!busyRef.current) setFinishing(null);
  }, []);

  const confirmFinish = useCallback(
    async (options: FinishPlantOptions): Promise<void> => {
      if (!finishing) return;
      await run(finishing, isReplacing ? 'replaced' : 'finished', () =>
        archivePlant(finishing.id, options)
      );
    },
    [finishing, isReplacing, run]
  );

  const stillGrowing = useCallback(
    (plant: Plant) => run(plant, 'snoozed', () => snoozeCropFinish(plant.id)),
    [run]
  );

  const keepRatoon = useCallback(
    (plant: Plant) => {
      const startsOn = formatFarmDate(ratoonStartKey(plant), {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      Alert.alert(
        `Keep ${plant.name} as a ratoon?`,
        `Its growth stage and next harvest are counted again from ${startsOn}.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Keep as ratoon',
            onPress: () => void run(plant, 'ratooned', () => startRatoon(plant.id)),
          },
        ]
      );
    },
    [run]
  );

  const bringBack = useCallback(
    (plant: Plant) => {
      Alert.alert(
        `Bring back ${plant.name}?`,
        'It returns to your plants and its care tasks start again.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Bring back',
            onPress: () => void run(plant, 'broughtBack', () => unarchivePlant(plant.id)),
          },
        ]
      );
    },
    [run]
  );

  return {
    finishing,
    isReplacing,
    busyPlantId,
    openFinish,
    openReplace,
    closeFinish,
    confirmFinish,
    stillGrowing,
    keepRatoon,
    bringBack,
  };
}
