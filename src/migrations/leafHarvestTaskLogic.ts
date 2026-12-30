import type { Plant, TaskTemplate } from '@/types/database.types';
import {
  careNextDueAt,
  careTemplateUpdates,
  desiredCareTasks,
  dueHourForTemplate,
  isSyncOwnedTemplate,
} from '@/services/taskSchedulingLogic';
import { isPlantArchived } from '@/utils/plantHelpers';

/**
 * What a saved "Harvest leaves" task needs, or null when it is right as it is.
 *
 * Older builds gave one to every perennial, due every 14 days from planting. It
 * is switched off for a crop that is not grown for its leaves, and moved to the
 * crop's own first cut and interval for one that is. The rules are the ones a
 * plant save applies, so the two cannot disagree.
 *
 * A task the grower made, one already off, and one whose plant is finished or
 * not found are all left alone.
 */
export function plannedLeafTaskFix(
  template: TaskTemplate,
  plant: Plant | undefined,
  now: Date = new Date()
): Partial<TaskTemplate> | null {
  if (template.task_type !== 'harvest_leaves' || !template.enabled) return null;
  if (!isSyncOwnedTemplate(template) || !plant || isPlantArchived(plant)) return null;

  const wanted = desiredCareTasks(plant).find((task) => task.taskType === 'harvest_leaves');
  if (!wanted) return null;
  if (!wanted.enabled) return { enabled: false };
  if (wanted.frequency === null) return null;

  const nextDueAt = careNextDueAt(
    plant,
    'harvest_leaves',
    wanted.frequency,
    dueHourForTemplate(template),
    now
  );
  const updates = careTemplateUpdates(
    template,
    plant,
    'harvest_leaves',
    wanted.frequency,
    nextDueAt,
    now
  );
  return Object.keys(updates).length > 0 ? updates : null;
}

/**
 * The same correction over a restored backup. One made before it carries the old
 * tasks, and the migration does not run a second time.
 */
export function withLeafTasksCorrected(
  templates: readonly TaskTemplate[],
  plants: readonly Plant[],
  now: Date = new Date()
): TaskTemplate[] {
  const plantsById = new Map(plants.map((plant) => [plant.id, plant]));
  return templates.map((template) => {
    const patch = plannedLeafTaskFix(template, plantsById.get(template.plant_id ?? ''), now);
    return patch ? { ...template, ...patch } : template;
  });
}
