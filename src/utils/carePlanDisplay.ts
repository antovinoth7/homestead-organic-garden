import type React from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type {
  FertiliserType,
  GrowthStage,
  PlantCareProfile,
  PlantLifecycle,
  PlantType,
  SoilType,
  SunlightLevel,
  WaterRequirement,
} from '@/types/database.types';
import {
  FERTILISER_LABELS,
  GROWTH_STAGE_LABELS,
  LIFECYCLE_LABELS,
  SOIL_LABELS,
  SUNLIGHT_LABELS,
  WATER_REQUIREMENT_LABELS,
} from '@/utils/plantLabels';
import { getFrequencyLabel } from '@/utils/plantFormConstants';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';

/**
 * The pruning interval care-task sync will actually schedule for what the form
 * holds, or null when it will schedule none.
 *
 * The pruning field may be left empty, which saves `pruning_frequency_days:
 * null`. Sync does not read that as "no pruning": `resolveCareInterval` falls
 * back to the built-in profile for the variety (or the plant type), so a herb
 * saved with an empty field still gets a 21-day prune task. The forms showed
 * "Not set" — or no pruning row at all — for exactly that plant. This mirrors
 * the fallback so what the form says is what the Care Plan will do.
 */
export function scheduledPruningDays(
  enabled: boolean,
  frequency: string,
  plantVariety: string | null | undefined,
  plantType: PlantType
): number | null {
  if (!enabled) return null;
  const own = Number.parseInt(frequency, 10);
  if (Number.isFinite(own) && own >= 1) return own;
  const fallback = getPlantCareProfile(plantVariety ?? '', plantType)?.pruningFrequencyDays;
  return typeof fallback === 'number' && Number.isFinite(fallback) && fallback > 0
    ? fallback
    : null;
}

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

export interface CarePlanRow {
  key: string;
  icon: IoniconName;
  label: string;
  value: string;
  /** Secondary line under the value (e.g. "Weekly"). */
  detail?: string;
}

export interface CarePlanInput {
  sunlight: SunlightLevel;
  waterRequirement: WaterRequirement;
  soilType: SoilType;
  preferredFertiliser: FertiliserType;
  wateringEnabled: boolean;
  wateringFrequency: string;
  fertilisingEnabled: boolean;
  fertilisingFrequency: string;
  /** The months a source manures this tree in (`manuringNote`). */
  manuringNote?: string;
  pruningEnabled?: boolean;
  pruningFrequency?: string;
  /** A young tree's schedule (`establishmentWateringFrequencyDays` / `establishmentYears`). */
  establishment?: { days: number; years: number };
  growthStage?: GrowthStage;
  lifecycle?: PlantLifecycle;
}

const scheduleValue = (enabled: boolean, frequency: string, disabledCopy: string): string => {
  if (!enabled) return disabledCopy;
  const n = parseInt(frequency, 10);
  if (isNaN(n) || n < 1) return 'Not set';
  return n === 1 ? 'Every day' : `Every ${n} days`;
};

const scheduleDetail = (enabled: boolean, frequency: string): string | undefined => {
  if (!enabled) return undefined;
  const label = getFrequencyLabel(frequency);
  // "Every N days" would duplicate the value line; only surface friendly names.
  return label && !label.startsWith('Every') ? label : undefined;
};

/** A profile's young-tree watering schedule, or undefined when it has none (needs both fields). */
export function establishmentSchedule(
  profile: Pick<
    PlantCareProfile,
    'establishmentWateringFrequencyDays' | 'establishmentYears'
  > | null
): CarePlanInput['establishment'] {
  const days = profile?.establishmentWateringFrequencyDays;
  const years = profile?.establishmentYears;
  return days && years ? { days, years } : undefined;
}

/**
 * The watering row's second line. A tree with an establishment schedule is
 * watered on that for its first years, not the interval on the value line,
 * which is the bearing figure — so say so instead of naming the interval again.
 */
const wateringDetail = (input: CarePlanInput): string | undefined => {
  const young = input.establishment;
  if (input.wateringEnabled && young) {
    const cadence = young.days === 1 ? 'every day' : `every ${young.days} days`;
    const period = young.years === 1 ? 'year' : `${young.years} years`;
    return `Young trees: ${cadence} for the first ${period}`;
  }
  return scheduleDetail(input.wateringEnabled, input.wateringFrequency);
};

/** Builds the read-only care-plan rows shown in the wizard Review step and the edit form. */
export function buildCarePlanRows(input: CarePlanInput): CarePlanRow[] {
  const rows: CarePlanRow[] = [
    {
      key: 'sunlight',
      icon: 'sunny-outline',
      label: 'Sunlight',
      value: SUNLIGHT_LABELS[input.sunlight] ?? input.sunlight,
    },
    {
      key: 'waterNeeds',
      icon: 'water-outline',
      label: 'Water needs',
      value: WATER_REQUIREMENT_LABELS[input.waterRequirement] ?? input.waterRequirement,
    },
    {
      key: 'watering',
      icon: 'rainy-outline',
      label: 'Watering',
      value: scheduleValue(
        input.wateringEnabled,
        input.wateringFrequency,
        'No task · rain-fed or manual'
      ),
      detail: wateringDetail(input),
    },
    {
      key: 'feeding',
      icon: 'nutrition-outline',
      label: 'Feeding',
      value: scheduleValue(
        input.fertilisingEnabled,
        input.fertilisingFrequency,
        'No task · manual feeding only'
      ),
      detail:
        (input.fertilisingEnabled ? input.manuringNote : undefined) ??
        scheduleDetail(input.fertilisingEnabled, input.fertilisingFrequency),
    },
    {
      key: 'soil',
      icon: 'layers-outline',
      label: 'Soil',
      value: SOIL_LABELS[input.soilType] ?? input.soilType,
    },
    {
      key: 'fertiliser',
      icon: 'leaf-outline',
      label: 'Fertiliser',
      value: FERTILISER_LABELS[input.preferredFertiliser] ?? input.preferredFertiliser,
    },
  ];

  if (input.pruningEnabled !== undefined) {
    // With no interval sync schedules no prune task, so say that rather than
    // "Not set" — callers pass the interval `scheduledPruningDays` resolved.
    const pruningScheduled =
      input.pruningEnabled && Number.parseInt(input.pruningFrequency ?? '', 10) >= 1;
    rows.push({
      key: 'pruning',
      icon: 'cut-outline',
      label: 'Pruning',
      value: scheduleValue(
        pruningScheduled,
        input.pruningFrequency ?? '',
        'No pruning task scheduled'
      ),
      detail: scheduleDetail(input.pruningEnabled, input.pruningFrequency ?? ''),
    });
  }

  if (input.growthStage) {
    rows.push({
      key: 'growthStage',
      icon: 'trending-up-outline',
      label: 'Starting stage',
      value: GROWTH_STAGE_LABELS[input.growthStage] ?? input.growthStage,
    });
  }

  if (input.lifecycle) {
    rows.push({
      key: 'lifecycle',
      icon: 'sync-outline',
      label: 'Lifecycle',
      value: LIFECYCLE_LABELS[input.lifecycle] ?? input.lifecycle,
    });
  }

  return rows;
}
