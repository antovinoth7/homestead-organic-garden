import { LONG_CROP_RULES, longCropPlantingStatus } from '@/config/longCropCalendar';
import {
  TAMIL_NADU_PLANTING_RULES,
  getTamilNaduPlantingWindows,
} from '@/config/tamilNaduPlantingCalendar';
import type { AgroClimaticZoneId } from '@/config/zones';
import { Bed, BedType, Plant } from '@/types/database.types';
import { cropFamilyFromName } from '@/utils/cropFamilyFromName';
import { LOW_LEGUME_THRESHOLD } from '@/utils/filterAndSortBeds';
import { bedExpectsLegumes } from './legumeRelevance';
import { validateCompanionPair } from './companionRules';

// Recommended plant names per bed type — matched against the app's plant catalog
export const BED_PLANT_CATALOG: Record<BedType, string[]> = {
  leafy: [
    // Catalog row names — `Amaranth` and `Spinach` were suggested here for a
    // long time and neither is a row, so the bed offered crops the user could
    // not then add.
    'Amaranthus',
    'Palak',
    'Fenugreek',
    'Coriander',
    'Mint',
    'Purslane',
    'Drumstick',
    'Curry Leaf',
    'Pasalai Keerai',
  ],
  fruiting: [
    'Tomato',
    'Brinjal',
    'Ladies Finger',
    'Capsicum',
    'Chilli',
    'Bitter Gourd',
    'Snake Gourd',
    'Ridge Gourd',
    'Bottle Gourd',
    'Marigold',
  ],
  spice: [
    'Chilli',
    'Ginger',
    'Turmeric',
    'Curry Leaf',
    'Capsicum',
    'Garlic',
    'Onion',
    'Cardamom',
    'Coriander',
    'Ajwain',
  ],
  root_legume: [
    'Cowpea',
    'Beans',
    'Black Gram',
    'Pigeon Pea',
    'Groundnut',
    'Carrot',
    'Radish',
    'Beetroot',
    'Sweet Potato',
    'Yam',
    'Cluster Beans',
  ],
  climber_trellis: [
    'Bitter Gourd',
    'Snake Gourd',
    // Yardlong beans are a Cowpea variety now; the pole type is the climber.
    'Cowpea',
    'Cucumber',
    'Bottle Gourd',
    'Ridge Gourd',
    'Passion Fruit',
    'Capsicum',
  ],
  three_sisters: ['Maize', 'Beans', 'Pumpkin', 'Cowpea'],
  medicinal_guild: [
    'Drumstick',
    'Tulsi',
    'Aloe Vera',
    'Lemongrass',
    'Neem',
    'Brahmi',
    'Ashwagandha',
    'Castor',
    'Agathi',
  ],
};

/** The most crops listed in each group. */
const MAX_NEXT_CROPS = 5;

export interface NextCrops {
  /** Its planting months are on record and include the month asked about. */
  plantNow: string[];
  /** Suits the bed, with no planting month on record to judge it by. */
  alsoSuits: string[];
}

/** Whether a crop of the bed catalog is planted in this month and zone. */
const plantingStatus = (
  name: string,
  zoneId: AgroClimaticZoneId,
  date: Date
): 'open' | 'closed' | 'unknown' => {
  const longCrop = LONG_CROP_RULES.find((rule) => rule.plantName === name);
  if (longCrop) return longCropPlantingStatus(longCrop, zoneId, date);

  const isListed = TAMIL_NADU_PLANTING_RULES.some(
    (rule) => rule.plantName === name && rule.zones.includes(zoneId)
  );
  const windows = getTamilNaduPlantingWindows(zoneId, date);
  if (!isListed || windows.state === 'review_expired') return 'unknown';
  return windows.current.some((rule) => rule.plantName === name) ? 'open' : 'closed';
};

/**
 * What to plant next in a bed. Starts from the bed-type catalog and removes crops
 * that are already planted, repeat last season's family (`prev_crop_family`), or
 * antagonise a current plant. The rest are split by the planting calendar for the
 * farm's zone, and a crop whose months are over is left out. When the bed expects
 * legumes and coverage is low, legumes come first.
 *
 * `zoneId` is null when the farm's district is not set: no month can then be judged.
 */
export function getSmartNextCrops(
  bed: Bed,
  plants: Plant[],
  { zoneId, date }: { zoneId: AgroClimaticZoneId | null; date: Date }
): NextCrops {
  const candidates = BED_PLANT_CATALOG[bed.type] ?? [];
  // The crop, not the record: a plant is usually named "Tomato #2".
  const currentNames = new Set(plants.map((p) => p.plant_variety || p.name));
  const prevFamily = bed.prev_crop_family ?? null;

  const filtered = candidates.filter((name) => {
    if (currentNames.has(name)) return false; // already in the bed
    if (prevFamily && cropFamilyFromName(name) === prevFamily) return false; // rotation
    // Drop antagonists of any current plant.
    return [...currentNames].every((current) => validateCompanionPair(name, current).valid);
  });

  const legumePct = plants.length
    ? Math.round((plants.filter((p) => p.crop_family === 'legume').length / plants.length) * 100)
    : 0;
  const legumesFirst = bedExpectsLegumes(bed.type) && legumePct < LOW_LEGUME_THRESHOLD;

  const ordered = legumesFirst
    ? [...filtered].sort(
        (a, b) =>
          (cropFamilyFromName(a) === 'legume' ? 0 : 1) -
          (cropFamilyFromName(b) === 'legume' ? 0 : 1)
      )
    : filtered;

  const withStatus = ordered.map((name) => ({
    name,
    status: zoneId ? plantingStatus(name, zoneId, date) : 'unknown',
  }));
  const namesOf = (status: string): string[] =>
    withStatus
      .filter((crop) => crop.status === status)
      .map((crop) => crop.name)
      .slice(0, MAX_NEXT_CROPS);
  return { plantNow: namesOf('open'), alsoSuits: namesOf('unknown') };
}
