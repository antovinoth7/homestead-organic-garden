/** The lines a crop's row shows under Past crops. Pure text, no React. */

import type { Plant } from '@/types/database.types';
import { finishDateKey } from '@/utils/cropFinish';
import { calendarDaysBetweenKeys, farmDateKey, formatFarmDate } from '@/utils/farmDate';

const DATE_FORMAT = { day: 'numeric', month: 'short', year: 'numeric' } as const;

const plantedKeyOf = (plant: Plant): string | null => {
  const plantedOn = plant.planting_date || plant.sow_date;
  return plantedOn ? farmDateKey(plantedOn) : null;
};

/** Crop and cultivar, without repeating the plant's own name: "Tomato · PKM 1". */
export function cropVarietyLabel(plant: Plant): string {
  const crop = plant.plant_variety === plant.name ? '' : plant.plant_variety;
  return [crop, plant.variety].filter(Boolean).join(' · ');
}

/** Where it grew: the bed or pot, then the plot. */
export function cropPlaceLabel(plant: Plant): string {
  let spot: string | null | undefined;
  if (plant.space_type === 'bed') spot = plant.bed_name;
  else if (plant.space_type === 'pot') spot = 'Pot';
  return [spot, plant.location].filter(Boolean).join(' · ');
}

/** "12 Jan 2026 – 4 Jun 2026", or only the finish when it has no planting date. */
export function cropSpanLabel(plant: Plant): string {
  const finishedKey = finishDateKey(plant);
  const finished = finishedKey ? formatFarmDate(finishedKey, DATE_FORMAT) : '';
  const plantedKey = plantedKeyOf(plant);
  if (!plantedKey) return finished ? `Finished ${finished}` : '';
  return `${formatFarmDate(plantedKey, DATE_FORMAT)} – ${finished}`;
}

/** "Planted 12 Jan 2026, 210 days ago", for a crop still in the ground. */
export function cropAgeLabel(plant: Plant, now: Date | number = Date.now()): string {
  const plantedKey = plantedKeyOf(plant);
  const todayKey = farmDateKey(now);
  if (!plantedKey || !todayKey) return '';
  const days = calendarDaysBetweenKeys(plantedKey, todayKey) ?? 0;
  return `Planted ${formatFarmDate(plantedKey, DATE_FORMAT)}, ${days} days ago`;
}
