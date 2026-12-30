/**
 * "Plant for years ahead" tiles for the Today screen's season block: the trees
 * and slow crops whose sourced planting months include this one.
 */

import { getLongCropPlantingWindows, monthsLeftToPlant } from '@/config/longCropCalendar';
import type { AgroClimaticZoneId } from '@/config/zones';
import type { LongCropRecommendation, NumericRange } from '@/types/database.types';

const MONTHS_PER_YEAR = 12;

/** "2–3 years" from two years up, else "8–9 months". */
function formatWait({ min, max }: NumericRange): string {
  const inYears =
    min >= 2 * MONTHS_PER_YEAR && min % MONTHS_PER_YEAR === 0 && max % MONTHS_PER_YEAR === 0;
  const [from, to] = inYears ? [min / MONTHS_PER_YEAR, max / MONTHS_PER_YEAR] : [min, max];
  const figure = from === to ? String(to) : `${from}–${to}`;
  return `${figure} ${inYears ? 'years' : 'months'}`;
}

export function getLongCropTiles(
  zoneId: AgroClimaticZoneId,
  date: Date
): LongCropRecommendation[] {
  return getLongCropPlantingWindows(zoneId, date).map((rule) => {
    const wait = rule.firstHarvestMonths ?? rule.cropMonths;
    return {
      key: `${rule.plantType}:${rule.plantName}`,
      label: rule.plantName,
      plantType: rule.plantType,
      firstHarvest: wait ? formatWait(wait) : null,
      spacingLabel: rule.spacing ?? null,
      plantingNote: rule.plantingNote ?? null,
      closing: monthsLeftToPlant(rule, date) === 1,
    };
  });
}
