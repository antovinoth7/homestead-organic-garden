import type { Plant, PlantProfiles, PlantType, TaskTemplate } from '@/types/database.types';
import {
  careNextDueAt,
  careTemplateUpdates,
  desiredCareTasks,
  dueHourForTemplate,
  isSyncOwnedTemplate,
} from '@/services/taskSchedulingLogic';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';
import { getDefaultHarvestSeason, isPlantArchived } from '@/utils/plantHelpers';
import { isJsonEqual } from '@/utils/structuralShare';
import { OLD_REFERENCE_FIGURES, type OldFigures } from './oldReferenceFiguresV21';
import { planTamilNameRepair, STALE_TAMIL_NAMES_V21 } from './staleTamilNamesLogic';

/**
 * Saving any change to a catalog entry stores a copy of every figure on the
 * form, and that copy then hides a later correction. Each stored figure that is
 * still the app's own old one is dropped, so the corrected one shows through. A
 * figure the grower changed no longer matches and stays.
 *
 * Returns null when nothing changes, so a second run writes nothing.
 */
export function planReferenceEntryFixes(profiles: PlantProfiles): PlantProfiles | null {
  let next = planTamilNameRepair(profiles, STALE_TAMIL_NAMES_V21) ?? profiles;

  for (const type of Object.keys(OLD_REFERENCE_FIGURES) as PlantType[]) {
    for (const [name, old] of Object.entries(OLD_REFERENCE_FIGURES[type] ?? {})) {
      const entry = next[type]?.[name];
      if (!entry || entry.isDeleted) continue;

      const outdated = (Object.keys(old) as (keyof OldFigures)[]).filter((key) =>
        isJsonEqual(entry[key], old[key])
      );
      if (outdated.length === 0) continue;

      const fixed: Partial<typeof entry> = { ...entry };
      for (const key of outdated) delete fixed[key];
      next = { ...next, [type]: { ...next[type], [name]: fixed } };
    }
  }

  return next === profiles ? null : next;
}

type ReferencePlantFields = Pick<
  Plant,
  'plant_type' | 'plant_variety' | 'name' | 'fertilising_frequency_days' | 'harvest_season'
>;

export type ReferencePlantFix = Partial<
  Pick<Plant, 'fertilising_frequency_days' | 'harvest_season'>
>;

const cropNameOf = (plant: Partial<ReferencePlantFields>): string | undefined =>
  plant.plant_variety || plant.name || undefined;

const oldFiguresOf = (plant: Partial<ReferencePlantFields>): OldFigures | undefined => {
  const name = cropNameOf(plant);
  return plant.plant_type && name ? OLD_REFERENCE_FIGURES[plant.plant_type]?.[name] : undefined;
};

/**
 * The correction for one garden plant, or null to leave it alone.
 *
 * - A tree still fed on the app's old interval moves to the guide's once or
 *   twice a year. Any other number is the grower's own.
 * - The add-plant form used to store a crop's planting season as its harvest
 *   season. That copy is replaced by the harvest months, or cleared when the
 *   crop is dated from its planting day instead.
 */
export function plannedReferencePlantFix(
  plant: Partial<ReferencePlantFields>
): ReferencePlantFix | null {
  const { plant_type: type, harvest_season: season } = plant;
  const name = cropNameOf(plant);
  if (!type || !name) return null;

  const old = oldFiguresOf(plant);
  const profile = getPlantCareProfile(name, type);
  const fix: ReferencePlantFix = {};

  if (
    old?.fertilisingFrequencyDays !== undefined &&
    plant.fertilising_frequency_days === old.fertilisingFrequencyDays &&
    profile
  ) {
    fix.fertilising_frequency_days = profile.fertilisingFrequencyDays;
  }

  if (season && (season === old?.growingSeason || season === profile?.growingSeason)) {
    const corrected = getDefaultHarvestSeason(name, type);
    if (corrected !== season) fix.harvest_season = corrected;
  }

  return Object.keys(fix).length > 0 ? fix : null;
}

/**
 * What a tree's saved feeding task needs once its plant is corrected, or null.
 *
 * Only a task the app made, still on the app's old interval, moves. The new date
 * comes from the rules a plant save applies, so the two cannot disagree.
 */
export function plannedFeedingTaskFix(
  template: TaskTemplate,
  plant: Plant | undefined,
  now: Date = new Date()
): Partial<TaskTemplate> | null {
  if (template.task_type !== 'fertilise' || !template.enabled) return null;
  if (!isSyncOwnedTemplate(template) || !plant || isPlantArchived(plant)) return null;
  if (template.frequency_days !== oldFiguresOf(plant)?.fertilisingFrequencyDays) return null;

  const wanted = desiredCareTasks(plant).find((task) => task.taskType === 'fertilise');
  if (!wanted?.enabled || wanted.frequency === null) return null;

  const nextDueAt = careNextDueAt(
    plant,
    'fertilise',
    wanted.frequency,
    dueHourForTemplate(template),
    now
  );
  const updates = careTemplateUpdates(
    template,
    plant,
    'fertilise',
    wanted.frequency,
    nextDueAt,
    now
  );
  return Object.keys(updates).length > 0 ? updates : null;
}

// The same corrections over a restored backup. One made before them carries the
// old figures, and the migration does not run a second time.

export function withReferencePlantsCorrected(plants: readonly Plant[]): Plant[] {
  return plants.map((plant) => {
    const fix = plannedReferencePlantFix(plant);
    return fix ? { ...plant, ...fix } : plant;
  });
}

/** `plants` are the corrected ones. */
export function withFeedingTasksCorrected(
  templates: readonly TaskTemplate[],
  plants: readonly Plant[],
  now: Date = new Date()
): TaskTemplate[] {
  const plantsById = new Map(plants.map((plant) => [plant.id, plant]));
  return templates.map((template) => {
    const patch = plannedFeedingTaskFix(template, plantsById.get(template.plant_id ?? ''), now);
    return patch ? { ...template, ...patch } : template;
  });
}
