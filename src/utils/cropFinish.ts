/**
 * Closing a crop: when to ask, what the closing does to its bed, and how the
 * finished records are listed.
 *
 * A finished plant keeps its record for good (`archived_at` set, see
 * `isLivePlant`). Nothing here closes a crop by itself — `getCropFinishDue` only
 * decides when the app asks, and the grower answers.
 *
 * Pure — no React, no Firestore — so every rule is directly unit-testable.
 */

import type {
  Bed,
  CropFamily,
  FinishReason,
  Plant,
  PlantCareProfile,
} from '@/types/database.types';
import { addDaysToDateKey, calendarDaysBetweenKeys, farmDateKey } from '@/utils/farmDate';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';
import { deriveInstanceLifecycle, isLivePlant, isPlantArchived } from '@/utils/plantHelpers';

/**
 * Days past the crop's last stage before asking. The care profile's figures run
 * to about the first full harvest, and a fruiting crop is picked for weeks after
 * that, so it is given longer. These are the app's own margins, not a published
 * crop duration: they decide only when a question appears.
 */
export const FRUITING_FINISH_MARGIN_DAYS = 60;
export const SINGLE_HARVEST_FINISH_MARGIN_DAYS = 21;

/** A harvest this recent means the crop is still giving, whatever its age. */
export const RECENT_HARVEST_DAYS = 21;

/** How long "Still growing" holds the question back. */
export const FINISH_SNOOZE_DAYS = 30;

/** Rest a bed gets once its last crop is finished, counted from the finish date. */
export const BED_REST_AFTER_FINISH_DAYS = 30;

/**
 * Perennial by botany, so the catalog says so, but lifted whole after one
 * season: the record is over once the crop is dug up. Their lifecycle is left
 * alone — it also decides the recurring harvest-leaves task.
 */
const LIFTED_AFTER_ONE_SEASON: ReadonlySet<string> = new Set([
  'ginger',
  'turmeric',
  'tapioca',
  'taro',
  'elephant yam',
  'sweet potato',
  'garlic',
  'shallot',
]);

const cropNameOf = (plant: Plant): string => plant.plant_variety || plant.name;

/** Whether the plant is a crop of one season, and so gets asked about at its end. */
export function isSeasonalCrop(plant: Plant, profile: PlantCareProfile | null): boolean {
  if (LIFTED_AFTER_ONE_SEASON.has(cropNameOf(plant).trim().toLowerCase())) return true;
  const lifecycle =
    plant.lifecycle_type ?? deriveInstanceLifecycle(profile?.lifecycle, plant.plant_type);
  return lifecycle === 'annual' || lifecycle === 'biennial';
}

/**
 * The reason the Finish sheet starts on. A seasonal crop nearly always ends with
 * its harvest; a perennial or a tree has no usual end, so nothing is presumed.
 */
export function defaultFinishReason(plant: Plant): FinishReason | null {
  const profile = getPlantCareProfile(cropNameOf(plant), plant.plant_type);
  return isSeasonalCrop(plant, profile) ? 'harvested' : null;
}

/** Days from planting after which the crop's season is taken to be over, or null if unknown. */
export function cropSeasonDays(profile: PlantCareProfile | null): number | null {
  const stages = profile?.growthStageDurations;
  const stageDays = Object.values(stages ?? {}).reduce<number>((sum, days) => sum + (days ?? 0), 0);
  const seasonDays = Math.max(stageDays, profile?.daysToHarvest?.max ?? 0);
  if (seasonDays <= 0) return null;
  return (
    seasonDays +
    (stages?.fruiting ? FRUITING_FINISH_MARGIN_DAYS : SINGLE_HARVEST_FINISH_MARGIN_DAYS)
  );
}

export interface CropFinishDue {
  daysSincePlanting: number;
  /** Days since the question became due — the longest-waiting crop is asked about first. */
  daysPastSeason: number;
}

/**
 * Whether to ask "Is this crop finished?", or null when there is nothing to ask:
 * not a seasonal crop, still in season, harvested lately, snoozed, or planted on
 * an unknown date.
 */
export function getCropFinishDue(
  plant: Plant,
  now: Date | number = Date.now()
): CropFinishDue | null {
  if (!isLivePlant(plant)) return null;

  const plantedOn = plant.planting_date || plant.sow_date;
  const plantedKey = plantedOn ? farmDateKey(plantedOn) : null;
  const todayKey = farmDateKey(now);
  if (!plantedKey || !todayKey) return null;
  if (plant.finish_snoozed_until && plant.finish_snoozed_until > todayKey) return null;

  const profile = getPlantCareProfile(cropNameOf(plant), plant.plant_type);
  if (!isSeasonalCrop(plant, profile)) return null;

  const seasonDays = cropSeasonDays(profile);
  const daysSincePlanting = calendarDaysBetweenKeys(plantedKey, todayKey);
  if (seasonDays === null || daysSincePlanting === null || daysSincePlanting <= seasonDays) {
    return null;
  }

  const harvestKey = plant.last_harvest_date ? farmDateKey(plant.last_harvest_date) : null;
  const sinceHarvest = harvestKey ? calendarDaysBetweenKeys(harvestKey, todayKey) : null;
  if (sinceHarvest !== null && sinceHarvest < RECENT_HARVEST_DAYS) return null;

  return { daysSincePlanting, daysPastSeason: daysSincePlanting - seasonDays };
}

/** The farm date until which "Still growing" keeps the question away. */
export function finishSnoozeUntil(now: Date | number = Date.now()): string | null {
  const todayKey = farmDateKey(now);
  return todayKey ? addDaysToDateKey(todayKey, FINISH_SNOOZE_DAYS) : null;
}

/**
 * The finish date to store: the grower's own when it is a real past day, else
 * today. A date still to come would put the crop in a year that has not ended.
 */
export function resolveFinishDate(
  finishedOn: string | null | undefined,
  now: Date | number = Date.now()
): string {
  const todayKey = farmDateKey(now) ?? '';
  if (!finishedOn || calendarDaysBetweenKeys(finishedOn, todayKey) === null) return todayKey;
  return finishedOn > todayKey ? todayKey : finishedOn;
}

/** The farm date a plant was finished on, or null while it is growing. */
export function finishDateKey(
  plant: Pick<Plant, 'cleared_date' | 'archived_at'>
): string | null {
  if (!plant.archived_at) return null;
  return plant.cleared_date || farmDateKey(plant.archived_at);
}

/** Newest finished crop of the bed that has a family on record, or null. */
function lastFinishedCrop(bedPlants: readonly Plant[]): Plant | null {
  let last: Plant | null = null;
  for (const plant of bedPlants) {
    if (plant.is_deleted || !isPlantArchived(plant) || !plant.crop_family) continue;
    if (!last || (finishDateKey(plant) ?? '') > (finishDateKey(last) ?? '')) last = plant;
  }
  return last;
}

type RotationFields = { prev_crop_family?: CropFamily | null; prev_crop_season?: string | null };

export interface BedFinishEffect {
  /** Rotation history to write to the bed; empty when a later crop already set it. */
  updates: RotationFields;
  /** Days of rest left to give the bed, or null for none. */
  restDays: number | null;
}

/**
 * What finishing a crop does to its bed.
 *
 * The bed rests only when it is really empty: resting it after every crop hid
 * the ones still growing beside it. A crop closed late with a past date is
 * history, not news — it neither overwrites a later crop's family nor starts a
 * rest that would already be over.
 *
 * `bedPlants` is every plant on record for the bed, the finished one included or not.
 */
export function bedEffectOfFinish(input: {
  plant: Plant;
  finishedOn: string;
  bed: Pick<Bed, 'is_permanent'>;
  bedPlants: readonly Plant[];
  now?: Date | number;
}): BedFinishEffect {
  const { plant, finishedOn, bed, bedPlants, now = Date.now() } = input;
  const others = bedPlants.filter((other) => other.id !== plant.id && !other.is_deleted);

  const later = lastFinishedCrop(others);
  const isLatest = !later || (finishDateKey(later) ?? '') <= finishedOn;
  const updates: RotationFields = {};
  if (isLatest && plant.crop_family) updates.prev_crop_family = plant.crop_family;
  if (isLatest && plant.harvest_season) updates.prev_crop_season = plant.harvest_season;

  if (bed.is_permanent || others.some(isLivePlant)) return { updates, restDays: null };

  const since = calendarDaysBetweenKeys(finishedOn, farmDateKey(now) ?? finishedOn) ?? 0;
  const restDays = BED_REST_AFTER_FINISH_DAYS - since;
  return { updates, restDays: restDays > 0 ? restDays : null };
}

export interface BedBringBackEffect {
  updates: RotationFields;
  endRest: boolean;
}

/**
 * What bringing a crop back does to its bed: a bed with a live crop is not
 * resting, and the crop is no longer the *previous* one, so rotation goes back
 * to the crop finished before it.
 */
export function bedEffectOfBringBack(input: {
  plant: Plant;
  bed: Pick<Bed, 'is_resting' | 'prev_crop_family'>;
  bedPlants: readonly Plant[];
}): BedBringBackEffect {
  const { plant, bed, bedPlants } = input;
  const updates: RotationFields = {};
  if (plant.crop_family && bed.prev_crop_family === plant.crop_family) {
    const previous = lastFinishedCrop(bedPlants.filter((other) => other.id !== plant.id));
    updates.prev_crop_family = previous?.crop_family ?? null;
    updates.prev_crop_season = previous?.harvest_season ?? null;
  }
  return { updates, endRest: bed.is_resting === true };
}

/** Longest gap between the two writes of the old delete, which also waited on the network. */
const DELETE_FINISH_WINDOW_MS = 5 * 60_000;

/**
 * True for a live plant that was only marked finished on its way to being
 * deleted. Deleting used to finish the plant first, so restoring it brought back
 * a finished crop with no care tasks. A finish the grower made has a reason.
 */
export function wasFinishedByDelete(
  plant: Pick<Plant, 'archived_at' | 'deleted_at' | 'finish_reason'>
): boolean {
  if (!plant.archived_at || !plant.deleted_at || plant.finish_reason) return false;
  const gap = new Date(plant.deleted_at).getTime() - new Date(plant.archived_at).getTime();
  return gap >= 0 && gap <= DELETE_FINISH_WINDOW_MS;
}

export interface PastCropYear {
  /** "2026" — the year the crops ended. */
  year: string;
  plants: Plant[];
}

/** Finished plants by the year they ended, newest year and newest crop first. */
export function groupPastCropsByYear(plants: readonly Plant[]): PastCropYear[] {
  const finished = plants
    .filter((plant) => !plant.is_deleted && isPlantArchived(plant))
    .map((plant) => ({ plant, key: finishDateKey(plant) ?? '' }))
    .sort((a, b) => b.key.localeCompare(a.key) || a.plant.name.localeCompare(b.plant.name));

  const groups: PastCropYear[] = [];
  for (const { plant, key } of finished) {
    const year = key.slice(0, 4);
    const current = groups[groups.length - 1];
    if (current?.year === year) current.plants.push(plant);
    else groups.push({ year, plants: [plant] });
  }
  return groups;
}

/** Live crops waiting for an answer, longest past their season first. */
export function cropsAwaitingFinish(
  plants: readonly Plant[],
  now: Date | number = Date.now()
): Plant[] {
  return plants
    .map((plant) => ({ plant, due: getCropFinishDue(plant, now) }))
    .filter((item): item is { plant: Plant; due: CropFinishDue } => item.due !== null)
    .sort(
      (a, b) =>
        b.due.daysPastSeason - a.due.daysPastSeason || a.plant.name.localeCompare(b.plant.name)
    )
    .map((item) => item.plant);
}
