import type { Plant, PlantProfile, PlantProfiles } from '@/types/database.types';

/**
 * Water / manure intervals older builds filled in for a coconut palm by
 * themselves: six from the age table the add-plant form used to run, and two
 * from earlier Coconut care profiles. All of them came with crown cleaning
 * every 180 days.
 */
const OLD_APP_INTERVALS: ReadonlySet<string> = new Set([
  '2/30',
  '3/45',
  '3/60',
  '4/60',
  '5/75',
  '7/75',
  '7/90',
  '10/90',
]);
const OLD_APP_PRUNING_DAYS = 180;

/** The Coconut care profile as of this migration (see `timberCoconutShrubs.ts`). */
const CORRECTED_WATERING_DAYS = 8;
const CORRECTED_FERTILISING_DAYS = 90;

/** Varieties added to the Coconut row along with this migration. */
export const NEW_COCONUT_VARIETIES_V19: readonly string[] = [
  'Kalpa Haritha',
  'VPM 3',
  'VPM 4',
  'VPM 5',
  'VPM 6',
  'ALR 2',
  'ALR 3',
  'ALR 4',
  'Kalparaksha',
  'Kalpasree',
  'Kalpa Sankara',
];

/** Bundled Coconut figures this release corrected, as a stored entry may hold them. */
const OLD_BUNDLED_FIGURES = {
  daysToHarvest: { min: 60, max: 90 },
  yearsToFirstHarvest: 6,
  plantingDepthCm: 20,
  soilPhRange: { min: 5.5, max: 7.0 },
} as const satisfies Partial<PlantProfile>;

const isOldAppSet = (
  watering: number | null | undefined,
  fertilising: number | null | undefined,
  pruning: number | null | undefined
): boolean =>
  pruning === OLD_APP_PRUNING_DAYS && OLD_APP_INTERVALS.has(`${watering}/${fertilising}`);

export type CoconutCareFields = Pick<
  Plant,
  | 'plant_type'
  | 'watering_enabled'
  | 'fertilising_enabled'
  | 'pruning_enabled'
  | 'watering_frequency_days'
  | 'fertilising_frequency_days'
  | 'pruning_frequency_days'
>;

/**
 * The correction for one garden plant, or null to leave it alone.
 *
 * A palm changes only when all three intervals are exactly a set the app filled
 * in. One number the grower changed breaks the match, and so does a care type
 * switched off, so their own schedule is never touched. The corrected set is
 * not itself an old one, so a second run changes nothing.
 */
export function plannedPalmCareFix(
  plant: Partial<CoconutCareFields>
): Pick<Plant, 'watering_frequency_days' | 'fertilising_frequency_days'> | null {
  if (plant.plant_type !== 'coconut_tree') return null;
  const switchedOff =
    plant.watering_enabled === false ||
    plant.fertilising_enabled === false ||
    plant.pruning_enabled === false;
  if (switchedOff) return null;
  if (
    !isOldAppSet(
      plant.watering_frequency_days,
      plant.fertilising_frequency_days,
      plant.pruning_frequency_days
    )
  ) {
    return null;
  }
  return {
    watering_frequency_days: CORRECTED_WATERING_DAYS,
    fertilising_frequency_days: CORRECTED_FERTILISING_DAYS,
  };
}

const sameRange = (
  a: { min: number; max: number } | undefined,
  b: { min: number; max: number }
): boolean => a?.min === b.min && a?.max === b.max;

/** The stored entry's figures that are only copies of ones the app got wrong. */
function outdatedFigures(entry: PlantProfile): (keyof PlantProfile)[] {
  const outdated: (keyof PlantProfile)[] = [];
  if (
    entry.wateringEnabled !== false &&
    entry.fertilisingEnabled !== false &&
    entry.pruningEnabled !== false &&
    isOldAppSet(
      entry.wateringFrequencyDays,
      entry.fertilisingFrequencyDays,
      entry.pruningFrequencyDays
    )
  ) {
    outdated.push('wateringFrequencyDays', 'fertilisingFrequencyDays');
  }
  if (sameRange(entry.daysToHarvest, OLD_BUNDLED_FIGURES.daysToHarvest)) {
    outdated.push('daysToHarvest');
  }
  if (entry.yearsToFirstHarvest === OLD_BUNDLED_FIGURES.yearsToFirstHarvest) {
    outdated.push('yearsToFirstHarvest');
  }
  if (entry.plantingDepthCm === OLD_BUNDLED_FIGURES.plantingDepthCm) {
    outdated.push('plantingDepthCm');
  }
  if (sameRange(entry.soilPhRange, OLD_BUNDLED_FIGURES.soilPhRange)) {
    outdated.push('soilPhRange');
  }
  return outdated;
}

/**
 * Corrects a saved Coconut catalog entry, which replaces the bundled one
 * wholesale and would otherwise hide this release's changes.
 *
 * A figure equal to the app's own old one is dropped, so the bundled value
 * shows through, as migration 018 does. The new varieties are added after the
 * grower's own list. A hidden entry, or none, is left alone. Returns null when
 * nothing changes, so a second run writes nothing.
 */
export function planCoconutEntryFix(profiles: PlantProfiles): PlantProfiles | null {
  const entry = profiles.coconut_tree?.Coconut;
  if (!entry || entry.isDeleted) return null;

  const outdated = outdatedFigures(entry);
  const known = new Set((entry.varieties ?? []).map((name) => name.trim().toLowerCase()));
  // An entry with no list of its own already shows the bundled one.
  const missing =
    known.size > 0
      ? NEW_COCONUT_VARIETIES_V19.filter((name) => !known.has(name.toLowerCase()))
      : [];
  if (outdated.length === 0 && missing.length === 0) return null;

  const fixed: PlantProfile = { ...entry };
  for (const key of outdated) delete fixed[key];
  if (missing.length > 0) fixed.varieties = [...(entry.varieties ?? []), ...missing];

  return { ...profiles, coconut_tree: { ...profiles.coconut_tree, Coconut: fixed } };
}
