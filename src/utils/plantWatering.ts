import type { Plant, TaskType } from '@/types/database.types';
import type { VisualIconKey } from '@/types/visual.types';
import {
  getCurrentSeason,
  getSeasonLabel,
  getWateringFrequencyMultiplier,
  shortenSeasonLabel,
} from '@/utils/seasonHelpers';
import { getSeasonIconKey } from '@/config/iconRegistry';
import { calendarDaysBetweenKeys, farmDateKey, farmToday } from '@/utils/farmDate';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';

/**
 * Whether a plant is due/overdue for watering, and why. Single source of truth
 * shared by the Today screen (per-plant attention) and the bed cards (a bed
 * "needs water" when any of its active plants does). Pure and Firebase-free.
 */
export interface PlantWaterStatus {
  /** Due today, overdue, or never watered but old enough to need it. */
  overdue: boolean;
  /** Days past the watering frequency; 0 when due today or at the no-history baseline. */
  daysOverdue: number;
  reason: 'overdue' | 'due_today' | 'no_history' | 'none';
}

/**
 * Whole farm-calendar days between `dateValue` and `now`.
 *
 * Counted on farm date keys, the same calendar `computeNextDueAt` dates the
 * water task on. Flooring to *device* midnight disagreed with it whenever the
 * phone was not on IST: a plant watered late one farm evening still read "not
 * due" the next farm morning while its Care Plan task already showed due today.
 */
function calendarDaysSince(dateValue: string | null | undefined, now: number): number | null {
  if (!dateValue) return null;
  const startKey = farmDateKey(dateValue);
  const todayKey = farmDateKey(now);
  if (!startKey || !todayKey) return null;
  return calendarDaysBetweenKeys(startKey, todayKey);
}

/**
 * The date a plant's current watering schedule was set on. Mirrors the base
 * chain `computeNextDueAt` uses, so the two agree about which day a plant's
 * cycle counts from.
 */
function scheduleReferenceDate(plant: Plant, now: number): Date {
  for (const value of [plant.last_watered_date, plant.planting_date, plant.created_at]) {
    if (!value) continue;
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date;
  }
  return new Date(now);
}

/** Days in a year, for counting an establishment period in whole days. */
const DAYS_PER_YEAR = 365.25;

/**
 * Whether `plant` is still inside its profile's establishment period at `at`,
 * and if so the establishment interval. Null when the profile has no
 * establishment schedule, the plant has no usable planting (or creation) date,
 * or the period has passed.
 */
export function establishmentWateringDays(plant: Plant, at: Date): number | null {
  const profile = getPlantCareProfile(plant.plant_variety ?? '', plant.plant_type);
  const days = profile?.establishmentWateringFrequencyDays;
  const years = profile?.establishmentYears;
  if (!days || days <= 0 || !years || years <= 0) return null;

  const plantedKey = farmDateKey(plant.planting_date ?? plant.created_at ?? '');
  const atKey = farmDateKey(at);
  if (!plantedKey || !atKey) return null;
  const ageDays = calendarDaysBetweenKeys(plantedKey, atKey);
  if (ageDays === null || ageDays < 0 || ageDays >= Math.round(years * DAYS_PER_YEAR)) {
    return null;
  }
  return days;
}

/**
 * The base watering interval for this plant's age at `at`.
 *
 * TNAU waters young trees far more often than bearing ones (mango: grafts
 * "every day" for the first two years, grown trees every 10 days after fruit
 * set). The plant stores one interval, the bearing figure, so while a tree is
 * inside its profile's establishment period the base drops to the
 * establishment interval. It never rises: a farmer who set a shorter interval
 * keeps it, and switching watering off is `watering_enabled`'s job.
 *
 * Every watering schedule reads its base through here (the Care Plan due date,
 * Today's status, and the completion schedule), so all three agree on a young
 * tree's cycle.
 */
export function wateringBaseForAge(plant: Plant, baseDays: number, at: Date): number {
  const young = establishmentWateringDays(plant, at);
  return young === null ? baseDays : Math.min(baseDays, young);
}

/**
 * Effective days between waterings: the user-configured base interval scaled by
 * the multiplier in force when the plant was last watered.
 *
 * That multiplier is read back from `last_watering_multiplier` rather than
 * recomputed. Recomputing is what made this disagree with the Care Plan:
 * `buildTaskDoneOps` freezes a due date at completion, while this re-derived an
 * interval from *today's* season — so at a season boundary every plant flipped
 * overdue while its task still showed a due date a week out. Once the multiplier
 * also reflects a forecast, recomputation is not merely inconsistent but
 * impossible, since that forecast has rolled out of its seven-day window.
 *
 * Plants watered before this field existed, and plants never watered at all,
 * fall back to the season multiplier as of the date their schedule was set.
 * Returns null when watering is disabled or no valid base interval is set.
 *
 * `baseDays` overrides the plant's own interval. Care-task sync passes the
 * interval it resolved, which may be a plant-type default the plant document
 * does not store.
 *
 * A young tree's base is read for its age on the day the cycle was set, the
 * same day the multiplier is read for (see `wateringBaseForAge`).
 */
export function getEffectiveWateringIntervalDays(
  plant: Plant,
  now: number = Date.now(),
  baseDays?: number
): number | null {
  if (plant.watering_enabled === false) return null;
  const configured = Number(baseDays ?? plant.watering_frequency_days);
  if (!Number.isFinite(configured) || configured <= 0) return null;

  const reference = scheduleReferenceDate(plant, now);
  const base = wateringBaseForAge(plant, configured, reference);
  const recorded = plant.last_watering_multiplier;
  const multiplier =
    typeof recorded === 'number' && Number.isFinite(recorded) && recorded > 0
      ? recorded
      : getWateringFrequencyMultiplier(plant.space_type, undefined, reference);

  return Math.max(1, Math.round(base * multiplier));
}

export function getPlantWaterStatus(plant: Plant, now: number = Date.now()): PlantWaterStatus {
  const none: PlantWaterStatus = { overdue: false, daysOverdue: 0, reason: 'none' };

  const frequency = getEffectiveWateringIntervalDays(plant, now);
  if (frequency === null) return none;

  const daysSinceLastWatered = calendarDaysSince(plant.last_watered_date, now);
  if (daysSinceLastWatered !== null && daysSinceLastWatered >= frequency) {
    const daysOverdue = Math.max(0, daysSinceLastWatered - frequency);
    return { overdue: true, daysOverdue, reason: daysOverdue > 0 ? 'overdue' : 'due_today' };
  }

  // Watered recently enough — not yet due.
  if (plant.last_watered_date) return none;

  // No watering history: flag once the plant is older than its watering frequency.
  const plantAgeDays = calendarDaysSince(plant.planting_date || plant.created_at, now);
  if (plantAgeDays === null || plantAgeDays < frequency) return none;

  return {
    overdue: true,
    daysOverdue: Math.max(0, plantAgeDays - frequency),
    reason: 'no_history',
  };
}

export function isPlantWaterOverdue(plant: Plant, now: number = Date.now()): boolean {
  return getPlantWaterStatus(plant, now).reason !== 'none';
}

export interface WateringCycleNote {
  iconKey: VisualIconKey;
  text: string;
}

/**
 * One line explaining why this watering cycle is not simply the base interval
 * the user configured.
 *
 * A water task almost never runs at its bare `frequency_days` — the season
 * stretches or shortens it, and the forecast corrects that again — so showing
 * only "Every 3 days" states something the app does not actually do. Returns
 * null when there is nothing to explain: a non-water task, or a cycle that did
 * land on the base interval.
 */
export function describeWateringCycle(
  plant: Plant | undefined,
  taskType: TaskType,
  baseDays: number | null | undefined,
  now: number = Date.now()
): WateringCycleNote | null {
  if (taskType !== 'water' || !plant) return null;
  const base = Number(baseDays);
  if (!Number.isFinite(base) || base <= 0) return null;

  const effective = getEffectiveWateringIntervalDays(plant, now);
  if (effective === null || effective === base) return null;

  const cycle = `${effective} day${effective === 1 ? '' : 's'} this cycle`;
  switch (plant.last_watering_adjustment) {
    case 'rain':
      return { iconKey: 'weather.rain', text: `${cycle} — rain expected` };
    case 'dry':
      return { iconKey: 'weather.clear', text: `${cycle} — little rain forecast` };
    default: {
      const setOn = scheduleReferenceDate(plant, now);
      const young = establishmentWateringDays(plant, setOn);
      if (young !== null && young < base) {
        return { iconKey: 'growth.seedling', text: `${cycle} — young tree` };
      }
      // Read on the farm calendar, as the multiplier itself is, so the label
      // never names a different season from the one that set the cycle.
      const reference = farmToday(setOn);
      return {
        iconKey: getSeasonIconKey(getCurrentSeason(reference)),
        text: `${cycle} — ${shortenSeasonLabel(getSeasonLabel(reference))}`,
      };
    }
  }
}

/**
 * Whole calendar days since the plant was last watered (midnight-floored), or
 * null when there is no watering history. Same day counting as the overdue
 * logic above, so informational labels and the overdue state never disagree.
 */
export function daysSinceLastWatered(plant: Plant, now: number = Date.now()): number | null {
  return calendarDaysSince(plant.last_watered_date, now);
}
