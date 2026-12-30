import { useMemo } from 'react';
import { getSmartNextCrops } from '@/config/beds';
import type { NextCrops } from '@/config/beds';
import { getActiveZone } from '@/config/zones';
import type { AgroClimaticZoneId } from '@/config/zones';
import type { Bed, Plant } from '@/types/database.types';
import { calendarDateFromKey, farmDateKey } from '@/utils/farmDate';
import { monthOfDateKey } from '@/utils/harvestLabels';

export interface UseNextCropsResult extends NextCrops {
  /** The month the bed's rest ends in, when the crops are for then and not for now. */
  restEndsIn: string | null;
}

const NONE: UseNextCropsResult = { plantNow: [], alsoSuits: [], restEndsIn: null };

/**
 * What to plant next in a bed, by the planting calendar of the farm's own zone. A
 * resting bed is asked about for the month its rest ends.
 */
export function useNextCrops(bed: Bed | null, plants: Plant[]): UseNextCropsResult {
  const zoneId = (getActiveZone()?.id ?? null) as AgroClimaticZoneId | null;
  const todayKey = farmDateKey(new Date());

  return useMemo(() => {
    if (!bed || !todayKey) return NONE;
    const restKey = bed.is_resting && bed.resting_until ? farmDateKey(bed.resting_until) : null;
    const isResting = restKey !== null && restKey > todayKey;
    const plantKey = isResting ? restKey : todayKey;
    const date = calendarDateFromKey(plantKey);
    if (!date) return NONE;
    return {
      ...getSmartNextCrops(bed, plants, { zoneId, date }),
      restEndsIn: isResting ? monthOfDateKey(restKey) : null,
    };
  }, [bed, plants, zoneId, todayKey]);
}
