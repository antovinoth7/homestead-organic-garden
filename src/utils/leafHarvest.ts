/**
 * Which plants are grown for their leaves, and when those are cut.
 *
 * The recurring "Harvest leaves" task used to follow the lifecycle, so every
 * perennial got one: a cashew sapling, a banana, a jasmine. It follows the crop
 * now. Pure, so the task sync and its migration share one answer.
 */

import type { Plant } from '@/types/database.types';
import {
  addDaysToDateKey,
  addMonthsToDateKey,
  calendarMonthsBetweenKeys,
  farmDateKey,
} from '@/utils/farmDate';
import { getCanonicalPlantKey } from '@/utils/plantAliases';
import { getPlantCareProfile, hasVarietyCareProfile } from '@/utils/plantCareDefaults';

/** The app's own cadence, for a leaf crop no source gives one for. */
export const LEAF_HARVEST_INTERVAL_DAYS = 14;

interface LeafCropFigures {
  /** Months from planting to the first cut. Left out, the catalog's figure is used. */
  firstCutMonths?: number;
  /** Days between cuts by age in months, oldest first. */
  intervals?: readonly { fromMonths: number; days: number }[];
}

/**
 * Perennials cut for their leaves again and again, by lookup key. The figures
 * are from TNAU's Crop Production Guide, Horticulture (2020), PDF pages 172-176:
 * curry leaf is first cut at ten to twelve months, then every four months, and
 * every three from the fourth year; mint after one month; basella after two.
 */
const LEAF_CROPS: Readonly<Record<string, LeafCropFigures>> = {
  'curry leaf': {
    firstCutMonths: 10,
    intervals: [
      { fromMonths: 36, days: 90 },
      { fromMonths: 0, days: 120 },
    ],
  },
  mint: { firstCutMonths: 1 },
  'pasalai keerai': { firstCutMonths: 2 },
  'water spinach': {},
  'ponnanganni keerai': {},
  'vallarai keerai': {},
  agathi: {},
  tulsi: {},
  lemongrass: {},
  'betel leaf': {},
  brahmi: {},
  'aloe vera': {},
  adathodai: {},
  thoothuvalai: {},
  karpooravalli: {},
  maruthani: {},
  nochi: {},
};

type LeafPlant = Pick<
  Plant,
  'name' | 'plant_type' | 'plant_variety' | 'planting_date' | 'lifecycle_type'
>;

const cropNameOf = (plant: LeafPlant): string => plant.plant_variety || plant.name;

const leafFigures = (plant: LeafPlant): LeafCropFigures | null => {
  const name = cropNameOf(plant);
  const known = LEAF_CROPS[getCanonicalPlantKey(name) ?? ''];
  if (known) return known;
  // A herb or green the grower added has no catalog entry to say what it is
  // grown for, and cutting it is the likely use.
  const isGreen = plant.plant_type === 'herb' || plant.plant_type === 'spinach';
  return isGreen && !hasVarietyCareProfile(name, plant.plant_type) ? {} : null;
};

/** Days between leaf cuts for this plant today, or null when it is not a leaf crop. */
export function leafHarvestInterval(
  plant: LeafPlant,
  now: Date | number = Date.now()
): number | null {
  if (plant.lifecycle_type !== 'perennial') return null;
  const figures = leafFigures(plant);
  if (!figures) return null;

  const plantedKey = plant.planting_date ? farmDateKey(plant.planting_date) : null;
  const todayKey = farmDateKey(now);
  const age = plantedKey && todayKey ? (calendarMonthsBetweenKeys(plantedKey, todayKey) ?? 0) : 0;
  return (
    figures.intervals?.find((step) => age >= step.fromMonths)?.days ?? LEAF_HARVEST_INTERVAL_DAYS
  );
}

/** The farm date a leaf crop is first cut on, or null when its planting date is unknown. */
export function firstLeafCutKey(plant: LeafPlant): string | null {
  const plantedKey = plant.planting_date ? farmDateKey(plant.planting_date) : null;
  const figures = leafFigures(plant);
  if (!plantedKey || !figures) return null;
  if (figures.firstCutMonths) return addMonthsToDateKey(plantedKey, figures.firstCutMonths);

  const name = cropNameOf(plant);
  // Only the crop's own figure: a type-wide default says nothing about this plant.
  const days = hasVarietyCareProfile(name, plant.plant_type)
    ? getPlantCareProfile(name, plant.plant_type)?.daysToHarvest?.min
    : undefined;
  return addDaysToDateKey(plantedKey, days ?? LEAF_HARVEST_INTERVAL_DAYS);
}
