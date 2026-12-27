/**
 * Farm alert aggregation — pure domain logic (Phase C, C.10).
 *
 * No Firestore / React-Native imports so it can be unit-tested directly. The
 * service wrapper in `alerts.ts` re-exports these for screens/hooks.
 *
 * Care alerts are a *presentation of task templates*, not a second scheduler:
 * `water_needed` / `fertilise_due` / `prune_due` / `harvest_due` come from
 * overdue `TaskTemplate`s, so no surface built on this can disagree with the
 * Care Plan about what is due. Only conditions with no template behind them are
 * derived from plant fields here — a plant marked sick, harvest readiness for
 * crops that get no harvest task, a crop past its season, bed rotation, green
 * manure. That split is what `isActionable` keys off to separate exceptions from routine work.
 */

import {
  Plant,
  FarmAlert,
  FarmAlertSeverity,
  FarmAlertType,
  RotationStatus,
  HarvestGapWarning,
  TaskTemplate,
  TaskType,
} from '@/types/database.types';
import type { VisualIconKey } from '@/types/visual.types';
// This module must stay free of React-Native imports so the alert rules can run
// anywhere. Its dependencies below all honour that: `harvestStats` and the
// `farmDate`/`taskConstants` it reaches are RN-free, and the icon-bearing
// module in that neighbourhood (`journalEntryOptions.ts`) is never on this path.
import { isLivePlant } from '@/utils/plantHelpers';
import { cropsAwaitingFinish, getCropFinishDue } from '@/utils/cropFinish';
import { HARVEST_TASK_TYPES, isHarvestSatisfied } from '@/utils/harvestStats';
import { calendarDaysOverdue } from '@/services/taskSchedulingLogic';
import { getGreenManureForMonth } from '@/config/beds';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * How far a task must have slipped before it earns a care alert. Work due
 * *today* is already stated by the per-plot due counts, so these start one whole
 * day late.
 *
 * Care alerts no longer reach the Today queue (`isActionable` drops anything
 * with a `templateId`), but they remain part of this service's output for
 * callers that want the schedule expressed as alerts.
 */
export const ATTENTION_MIN_DAYS_OVERDUE = 1;

/**
 * "Is this crop finished?" cards shown at once. A farm that has never closed a
 * crop can have dozens waiting; the rest are listed under Past crops and take
 * their turn here as these are answered.
 */
export const MAX_CROP_FINISH_ALERTS = 3;

/**
 * Task types that have a matching alert shape, with the wording and icon their
 * card uses. Types absent here (spray, mulch, repot, weeding, …) stay the
 * ring's and the Care Plan's business — they have no `FarmAlertType`, and
 * inventing one per task type would just rebuild the Care Plan on the Home tab.
 *
 * Declared locally rather than imported from `taskConstants`, which pulls in
 * `@expo/vector-icons` — this module is contractually RN-free.
 */
const TASK_ALERT_SHAPE: Partial<
  Record<TaskType, { type: FarmAlertType; verb: string; iconKey: VisualIconKey }>
> = {
  water: { type: 'water_needed', verb: 'Watering', iconKey: 'alert.water_needed' },
  fertilise: { type: 'fertilise_due', verb: 'Fertilising', iconKey: 'alert.fertilise_due' },
  prune: { type: 'prune_due', verb: 'Pruning', iconKey: 'alert.prune_due' },
  harvest: { type: 'harvest_due', verb: 'Harvest', iconKey: 'alert.harvest_due' },
  harvest_leaves: { type: 'harvest_due', verb: 'Leaf harvest', iconKey: 'alert.harvest_due' },
};

// `HARVEST_TASK_TYPES` (imported above) is what makes a template supersede the
// field-derived harvest-readiness nudge below.

const SEVERITY_RANK: Record<FarmAlertSeverity, number> = {
  critical: 3,
  warning: 2,
  info: 1,
};

/**
 * Alert types the Today screen's "Needs action" queue lists.
 *
 * The queue is an *exception* list, not a second overdue count: the plot cards
 * state how much scheduled work each plot owes, so a card for work that already
 * has a task behind it would say the same thing twice, in numbers that cannot
 * be reconciled (the cards count every task type and drop what was completed
 * today; these alerts do neither). Only conditions with no task to complete
 * belong here — see `isActionable`, which enforces that with `templateId`.
 *
 * `bed_resting_end` stays out because a seasonal green-manure suggestion is
 * advice, not something the farm has fallen behind on; it renders as the season
 * block's closing line instead. `pest_spotted` and `health_stressed` are
 * likewise informational.
 */
const EXCEPTION_TYPES = new Set<FarmAlert['type']>([
  'health_sick',
  // Only the field-derived readiness nudge reaches the queue — a harvest that
  // has a real task carries `templateId` and is counted on its plot card.
  'harvest_due',
  // Rotation conflicts and harvest-gap risk. Nothing else on the screen states
  // these, so without them they are computed and shown nowhere.
  'rotation_due',
  // A seasonal crop past its season: only the grower knows whether it is over.
  'crop_finish_due',
]);

export interface FarmAlertInputs {
  plants: Plant[];
  /**
   * Today's task templates (`getTodayTasks`) — the single source of truth for
   * care that is due. Overdue entries become the care alerts; omit it and only
   * the template-less conditions are reported.
   */
  todayTasks?: TaskTemplate[];
  /**
   * Every task template, not only those due today. A plant with any enabled
   * harvest task here gets no field-derived harvest nudge, so a harvest the
   * farmer postponed is not reported as late against an old expected date.
   */
  allTasks?: TaskTemplate[];
  /** Cross-bed rotation statuses from `getCrossBedStatus` (optional). */
  rotationStatuses?: RotationStatus[];
  /** Harvest-gap warnings from `getHarvestGapWarnings` (optional). */
  harvestGapWarnings?: HarvestGapWarning[];
  /** Map of bedId → bed display name, for labelling bed alerts. */
  bedNames?: Record<string, string>;
  /**
   * How many beds are empty or resting (candidates for green manure).
   * `null`/`undefined` = beds not loaded yet — the seasonal green-manure card
   * still shows (generic wording). `0` = every bed is planted — the card is
   * considered done and is omitted.
   */
  emptyOrRestingBedCount?: number | null;
  /** Injectable clock for deterministic tests. */
  now?: number;
}

/**
 * Whole days from a plant's date field to today, both floored to device-local
 * midnight. For plant fields only (see `isHarvestSatisfied` on why that clock
 * is kept) — task due dates go through `calendarDaysOverdue`.
 */
function daysSince(dateValue: string | null | undefined, now: number): number | null {
  if (!dateValue) return null;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return Math.floor((today.getTime() - start.getTime()) / MS_PER_DAY);
}

function plural(n: number): string {
  return n === 1 ? '' : 's';
}

/**
 * Aggregate every farm-wide alert from already-loaded data. Pure: callers pass
 * in plants plus (optionally) precomputed bed rotation data. Result is sorted
 * most-urgent-first (severity, then days overdue, then name).
 */
export function getFarmAlerts(inputs: FarmAlertInputs): FarmAlert[] {
  const {
    plants,
    todayTasks,
    allTasks,
    rotationStatuses,
    harvestGapWarnings,
    bedNames,
    emptyOrRestingBedCount,
    now = Date.now(),
  } = inputs;
  const nowIso = new Date(now).toISOString();

  // Finished plants are done — they must not keep emitting care/harvest alerts.
  // Mirrors the filter every other surface applies.
  const activePlants = plants.filter(isLivePlant);
  const plantsById = new Map(activePlants.map((p) => [p.id, p]));

  const care = taskAlerts(todayTasks ?? [], plantsById, bedNames, now, nowIso);
  const plantsWithHarvestTask = harvestTaskPlantIds([...(todayTasks ?? []), ...(allTasks ?? [])]);
  const greenManure = greenManureAlert(emptyOrRestingBedCount, now, nowIso);
  const awaitingFinish = cropsAwaitingFinish(activePlants, now);
  // Every crop waiting for an answer, not only the ones shown: "Harvest overdue
  // by 90 days" and "Is this crop finished?" are the same question.
  const noHarvestNudge = new Set([
    ...plantsWithHarvestTask,
    ...awaitingFinish.map((plant) => plant.id),
  ]);

  return sortAlerts([
    ...care,
    ...plantAlerts(activePlants, noHarvestNudge, now, nowIso),
    ...cropFinishAlerts(awaitingFinish, now, nowIso),
    ...rotationAlerts(rotationStatuses ?? [], bedNames, nowIso),
    ...(greenManure ? [greenManure] : []),
    ...harvestGapAlerts(harvestGapWarnings ?? [], bedNames, nowIso),
  ]);
}

/**
 * Care alerts, straight from the task schedule. Nothing is recomputed from
 * plant date fields here: a disabled care type has no enabled template, so it
 * simply produces no card — the two can't drift.
 */
function taskAlerts(
  templates: TaskTemplate[],
  plantsById: Map<string, Plant>,
  bedNames: Record<string, string> | undefined,
  now: number,
  nowIso: string
): FarmAlert[] {
  const alerts: FarmAlert[] = [];
  for (const template of templates) {
    if (!template?.enabled) continue;

    const plant = template.plant_id ? plantsById.get(template.plant_id) : null;
    // A template for a deleted/archived plant is stale — skip it. Bed and farm
    // tasks carry no plant_id and are kept.
    if (template.plant_id && !plant) continue;

    const alert = taskAlert(template, plant, bedNames, now, nowIso);
    if (alert) alerts.push(alert);
  }
  return alerts;
}

/** Plants whose harvest is on a task, so the nudge in `plantAlerts` stands down for them. */
function harvestTaskPlantIds(templates: TaskTemplate[]): Set<string> {
  const ids = new Set<string>();
  for (const template of templates) {
    if (template?.enabled && template.plant_id && HARVEST_TASK_TYPES.has(template.task_type)) {
      ids.add(template.plant_id);
    }
  }
  return ids;
}

/** One live template's care alert, or null when it has no alert shape or is not late enough. */
function taskAlert(
  template: TaskTemplate,
  plant: Plant | null | undefined,
  bedNames: Record<string, string> | undefined,
  now: number,
  nowIso: string
): FarmAlert | null {
  const shape = TASK_ALERT_SHAPE[template.task_type];
  if (!shape) return null;

  // Counted in farm calendar days by the Care Plan's own function, not
  // `daysSince`: due dates are stamped in farm wall-clock time, so device-local
  // midnight puts them on the wrong day on a phone set to another timezone.
  const daysOverdue = calendarDaysOverdue(template, new Date(now));
  if (daysOverdue === null || daysOverdue < ATTENTION_MIN_DAYS_OVERDUE) return null;

  const frequency = Number(template.frequency_days);
  const halfCycle = Number.isFinite(frequency) && frequency > 0 ? Math.ceil(frequency / 2) : 2;

  return {
    id: `task_${template.id}`,
    type: shape.type,
    templateId: template.id,
    ...(plant ? { plantId: plant.id } : {}),
    ...(template.bed_id ? { bedId: template.bed_id } : {}),
    title: taskAlertTitle(plant, template.bed_id, bedNames),
    message: `${shape.verb} overdue by ${daysOverdue} day${plural(daysOverdue)}`,
    severity: daysOverdue >= Math.max(2, halfCycle) ? 'critical' : 'warning',
    iconKey: shape.iconKey,
    daysOverdue,
    created_at: nowIso,
  };
}

/** The plant's name; else the bed's name ("Bed" if unnamed); else "Farm" for a farm-wide task. */
function taskAlertTitle(
  plant: Plant | null | undefined,
  bedId: string | null | undefined,
  bedNames: Record<string, string> | undefined
): string {
  if (!bedId) return plant?.name ?? 'Farm';
  return plant?.name ?? bedNames?.[bedId] ?? 'Bed';
}

/** Conditions read off each plant's own fields: marked sick, and harvest readiness. */
function plantAlerts(
  activePlants: Plant[],
  noHarvestNudge: ReadonlySet<string>,
  now: number,
  nowIso: string
): FarmAlert[] {
  const alerts: FarmAlert[] = [];
  for (const plant of activePlants) {
    // Health
    if (plant.health_status === 'sick') {
      alerts.push({
        id: `health_sick_${plant.id}`,
        type: 'health_sick',
        plantId: plant.id,
        title: plant.name,
        message: 'Marked sick — needs care',
        severity: 'critical',
        iconKey: 'alert.health_sick',
        daysOverdue: 0,
        created_at: nowIso,
      });
    }

    // Watering, fertilising and pruning are not derived here — they arrive from
    // their task templates, so a care type switched off (which disables its
    // template) can no longer keep firing a card the Care Plan has dropped.

    // Harvest-ready. One-shot readiness nudge: once the plant has actually been
    // harvested on or after its expected date the prompt is done, otherwise the
    // card would sit here forever with an ever-growing overdue count. Recurring
    // harvests (perennials, coconut) are driven by their harvest task instead,
    // and a crop past its season is asked about — the guard below is what keeps
    // those from being reported twice.
    if (noHarvestNudge.has(plant.id)) continue;

    const harvest = harvestReadyAlert(plant, now, nowIso);
    if (harvest) alerts.push(harvest);
  }
  return alerts;
}

/** The harvest-readiness nudge for a plant with no harvest task, or null. */
function harvestReadyAlert(plant: Plant, now: number, nowIso: string): FarmAlert | null {
  // A palm's harvests run on its task. Its stored date is the first harvest,
  // which on an old palm is years past.
  if (plant.plant_type === 'coconut_tree') return null;

  const toHarvest = daysSince(plant.expected_harvest_date, now);
  // `daysSince` counts back from today, so a *later* date yields a *smaller*
  // number: the gap between the two is how far the harvest fell after the
  // expected date, which is what `isHarvestSatisfied` reads. That rule is
  // shared with the Care Plan's Harvest Ready section — cut-and-come-again
  // crops get no care task of their own, so it is the only thing re-arming
  // their prompt one picking cycle on.
  const sinceHarvest = daysSince(plant.last_harvest_date, now);
  const alreadyHarvested = isHarvestSatisfied(
    plant.harvest_mode,
    sinceHarvest !== null && toHarvest !== null ? toHarvest - sinceHarvest : null,
    sinceHarvest
  );
  if (toHarvest === null || toHarvest < 0 || alreadyHarvested) return null;
  return {
    id: `harvest_${plant.id}`,
    type: 'harvest_due',
    plantId: plant.id,
    title: plant.name,
    message:
      toHarvest === 0
        ? 'Ready to harvest today'
        : `Harvest overdue by ${toHarvest} day${plural(toHarvest)}`,
    severity: 'warning',
    iconKey: 'alert.harvest_due',
    daysOverdue: toHarvest,
    created_at: nowIso,
  };
}

/** "Is this crop finished?" for the crops longest past their season. */
function cropFinishAlerts(awaiting: Plant[], now: number, nowIso: string): FarmAlert[] {
  return awaiting.slice(0, MAX_CROP_FINISH_ALERTS).map(
    (plant): FarmAlert => ({
      id: `crop_finish_${plant.id}`,
      type: 'crop_finish_due',
      plantId: plant.id,
      title: plant.name,
      message: 'Past its season. Is this crop finished?',
      severity: 'info',
      iconKey: 'alert.crop_finish_due',
      daysOverdue: getCropFinishDue(plant, now)?.daysPastSeason ?? 0,
      created_at: nowIso,
    })
  );
}

/** Bed rotation alerts. */
function rotationAlerts(
  statuses: RotationStatus[],
  bedNames: Record<string, string> | undefined,
  nowIso: string
): FarmAlert[] {
  return statuses
    .filter((status) => status.has_solanaceae_violation)
    .map(
      (status): FarmAlert => ({
        id: `rotation_${status.bed_id}`,
        type: 'rotation_due',
        bedId: status.bed_id,
        title: bedNames?.[status.bed_id] ?? 'Bed',
        message: 'Same-family repeat — rotate this bed',
        severity: 'critical',
        iconKey: 'alert.rotation_due',
        daysOverdue: 0,
        created_at: nowIso,
      })
    );
}

/**
 * Seasonal green-manure suggestion — a single farm-level card rather than one
 * per bed. Computed straight from the calendar so it never blinks out while
 * bed data loads; it drops away ("completes") once every bed is planted.
 */
function greenManureAlert(
  emptyOrRestingBedCount: number | null | undefined,
  now: number,
  nowIso: string
): FarmAlert | null {
  if (emptyOrRestingBedCount === 0) return null;
  const nowDate = new Date(now);
  const month = nowDate.getMonth() + 1;
  const gm = getGreenManureForMonth(month);
  return {
    id: `green_manure_${nowDate.getFullYear()}_${month}`,
    type: 'bed_resting_end',
    title: 'Green manure',
    message:
      emptyOrRestingBedCount != null
        ? `Sow ${gm.name} in ${emptyOrRestingBedCount} empty bed${plural(emptyOrRestingBedCount)}`
        : `Sow ${gm.name} green manure in empty beds`,
    severity: 'info',
    iconKey: 'alert.bed_resting_end',
    daysOverdue: 0,
    created_at: nowIso,
  };
}

/** Harvest-gap warnings (two same-guild beds clearing within 21 days). */
function harvestGapAlerts(
  gaps: HarvestGapWarning[],
  bedNames: Record<string, string> | undefined,
  nowIso: string
): FarmAlert[] {
  return gaps.map(
    (gap): FarmAlert => ({
      id: `gap_${gap.bed_id}_${gap.gap_start}`,
      type: 'rotation_due',
      bedId: gap.bed_id,
      title: bedNames?.[gap.bed_id] ?? 'Bed',
      message: `Harvest gap risk (${gap.category}) — stagger clearing`,
      severity: 'warning',
      iconKey: 'alert.rotation_due',
      daysOverdue: 0,
      created_at: nowIso,
    })
  );
}

/** Sort most-urgent-first: severity desc, then days overdue desc, then title. */
export function sortAlerts(alerts: FarmAlert[]): FarmAlert[] {
  return [...alerts].sort((a, b) => {
    const bySeverity = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    if (bySeverity !== 0) return bySeverity;
    const byOverdue = b.daysOverdue - a.daysOverdue;
    if (byOverdue !== 0) return byOverdue;
    return a.title.localeCompare(b.title);
  });
}

/**
 * Whether an alert belongs in the Today screen's "Needs action" queue.
 *
 * `templateId` is the exact test for "a task already covers this": it is set
 * only on the alerts built from `todayTasks`. Anything carrying one is routine
 * scheduled work that the plot cards count and the Care Plan owns; what is left
 * is a condition with nothing to complete, which no count on the screen states.
 */
export function isActionable(alert: FarmAlert): boolean {
  return alert.templateId === undefined && EXCEPTION_TYPES.has(alert.type);
}
