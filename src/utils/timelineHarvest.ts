import type { Plant, PlantType } from '@/types/database.types';
import { RENAMED_TEMPLATE_ROWS } from '@/config/beds/guildTemplates';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';

// Pure days-to-harvest / lifecycle resolution for the Season Timeline. Kept out
// of the component so it can be unit-tested without React Native.

// Tree-like plant types where the annual sow→harvest model does not apply:
// they take years to first harvest and their catalog `daysToHarvest` counts from
// flowering (e.g. a coconut ripens in 330–365 days), not from sowing. These
// render as a continuous "established" bar.
const TREE_LIKE_TYPES = new Set<PlantType>(['fruit_tree', 'timber_tree', 'coconut_tree']);

export interface HarvestRange {
  min: number;
  max: number;
  /** Where the numbers came from. */
  source: 'profile' | 'fallback';
  /** True when min/max come from real catalog data; false = generic fallback. */
  known: boolean;
}

// Resolve days-to-harvest using the catalog variety first, then the display
// name. Plants saved with a custom name (≠ catalog variety) still recover their
// real maturity via `plant_variety`, and plants saved from an old bed-template
// row recover it via the row's catalog name. Only genuinely unknown crops hit the
// generic 55–75 day fallback (flagged `known: false`).
export function getDaysToHarvestRange(plant: Plant): HarvestRange {
  const variety = plant.plant_variety ?? plant.name;
  const type = plant.plant_type ?? undefined;

  let profile = getPlantCareProfile(variety, type);
  if (!profile?.daysToHarvest && plant.plant_variety && plant.plant_variety !== plant.name) {
    profile = getPlantCareProfile(plant.name, type) ?? profile;
  }
  if (!profile?.daysToHarvest) {
    const renamed = RENAMED_TEMPLATE_ROWS[variety] ?? RENAMED_TEMPLATE_ROWS[plant.name];
    if (renamed) profile = getPlantCareProfile(renamed, type) ?? profile;
  }
  const range = profile?.daysToHarvest;
  if (range) return { min: range.min, max: range.max, source: 'profile', known: true };

  return { min: 55, max: 75, source: 'fallback', known: false };
}

// True for trees/woody perennials whose timeline should be a single continuous
// "established" bar instead of a fabricated annual grow→harvest window. Keyed on
// plant type: lifecycle-perennial *vegetables* (tapioca, drumstick, garlic) keep
// their meaningful sow-to-harvest window; only genuine trees are continuous.
export function isTreeLikePlant(plant: Plant): boolean {
  return TREE_LIKE_TYPES.has(plant.plant_type);
}
