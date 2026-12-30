/**
 * What a new-plant form starts with when it is opened for a known crop: from the
 * bed wizard ("create this one in the form"), from a past crop ("Plant again") or
 * from a bed's suggested next crops.
 *
 * Pure — no React, no services — so both callers are directly unit-testable.
 */

import type { Bed, Plant, PlantType, SpaceType, SunlightLevel } from '@/types/database.types';
import type { PlantFormPrefill } from '@/types/navigation.types';
import { farmDateKey } from '@/utils/farmDate';
import { parseLocation } from '@/utils/locationHelpers';
import { plantTypeFromName } from '@/utils/plantTypeFromName';

/** The form fields a prefill decides; every other field keeps its own default. */
export interface PlantFormSeeds {
  plantType: PlantType;
  /** The species, e.g. "Tomato". The nickname stays empty so a unique name is generated. */
  plantVariety: string;
  /** The cultivar, e.g. "PKM 1". */
  variety: string;
  spaceType: SpaceType;
  parentLocation: string;
  childLocation: string;
  landmarks: string;
  bedId: string;
  bedName: string;
  potSize: string;
  plantingDate: string;
  sunlight: SunlightLevel;
}

/** A blank form's values when there is no prefill. */
export function plantFormSeeds(prefill?: PlantFormPrefill): PlantFormSeeds {
  return {
    plantType: prefill?.plantType ?? (prefill ? plantTypeFromName(prefill.name) : 'vegetable'),
    plantVariety: prefill?.name ?? '',
    variety: prefill?.variety ?? '',
    // The wizard names no space: what it creates is always for its bed.
    spaceType: prefill?.spaceType ?? (prefill ? 'bed' : 'ground'),
    parentLocation: prefill?.parentLocation ?? '',
    childLocation: prefill?.childLocation ?? '',
    landmarks: prefill?.landmarks ?? '',
    bedId: prefill?.bedId ?? '',
    bedName: prefill?.bedName ?? '',
    potSize: prefill?.potSize ?? '',
    plantingDate: prefill?.plantingDate ?? '',
    sunlight: prefill?.sunlight ?? 'full_sun',
  };
}

/**
 * The saved fields a prefill carries that the form has no input for. Only those
 * it has: Firestore rejects a field set to `undefined`.
 */
export function prefillPlantFields(
  prefill: PlantFormPrefill | undefined,
  spaceType: SpaceType
): Partial<Plant> {
  const fields: Partial<Plant> = {};
  if (prefill?.bedLayer) fields.bed_layer = prefill.bedLayer;
  if (prefill?.spacingCm) fields.spacing_cm = prefill.spacingCm;
  if (prefill?.rowCount && spaceType !== 'pot') {
    fields.record_kind = 'row';
    fields.plant_count = prefill.rowCount;
  }
  return fields;
}

/** A suggested next crop in its bed. A bed still resting leaves the planting date open. */
export function nextCropPrefill(
  name: string,
  bed: Pick<Bed, 'id' | 'name' | 'sunlight' | 'parent_location' | 'child_location' | 'is_resting'>,
  now: Date | number = Date.now()
): PlantFormPrefill {
  return {
    name,
    spaceType: 'bed',
    bedId: bed.id,
    bedName: bed.name,
    sunlight: bed.sunlight,
    parentLocation: bed.parent_location ?? '',
    childLocation: bed.child_location ?? '',
    plantingDate: bed.is_resting ? '' : (farmDateKey(now) ?? ''),
  };
}

/**
 * The same crop in the same place, starting today. What belongs to the finished
 * crop stays with it: its photo, notes, health and pest history, and any care
 * intervals, which the form fills in afresh. A bed deleted since is left out.
 */
export function plantAgainPrefill(
  plant: Plant,
  beds: readonly Pick<Bed, 'id' | 'name'>[],
  now: Date | number = Date.now()
): PlantFormPrefill {
  const { parent, child } = parseLocation(plant.location);
  const bed = plant.bed_id ? beds.find((candidate) => candidate.id === plant.bed_id) : undefined;
  // A plant can name a bed without being linked to one; that name still stands.
  const bedName = plant.bed_id ? bed?.name : plant.bed_name;

  return {
    name: plant.plant_variety || plant.name,
    variety: plant.variety ?? null,
    plantType: plant.plant_type,
    spaceType: plant.space_type,
    plantingDate: farmDateKey(now) ?? '',
    parentLocation: parent,
    childLocation: child,
    ...(plant.landmarks ? { landmarks: plant.landmarks } : {}),
    ...(plant.pot_size ? { potSize: plant.pot_size } : {}),
    ...(plant.sunlight ? { sunlight: plant.sunlight } : {}),
    ...(bed ? { bedId: bed.id } : {}),
    ...(bedName ? { bedName } : {}),
    ...(bed && plant.bed_layer ? { bedLayer: plant.bed_layer } : {}),
    ...(bed && plant.spacing_cm ? { spacingCm: plant.spacing_cm } : {}),
    ...(plant.record_kind === 'row' && plant.plant_count ? { rowCount: plant.plant_count } : {}),
  };
}
