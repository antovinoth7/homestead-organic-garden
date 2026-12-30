/**
 * What follows the harvest of a crop that stands for more than one season: a
 * ratoon from the same plant, or a new plant in its place.
 *
 * `cropFinish.ts` asks a crop of one season whether it is over. These crops are
 * not over after a harvest, and nothing used to say what comes next: a banana
 * stayed at "fruiting" for years and an old papaya was never questioned. As
 * there, the app only decides when to ask. The grower answers.
 *
 * Pure — no React, no Firestore.
 */

import { byVariety, getLongCropRule, type RatoonRule } from '@/config/longCropCalendar';
import type { NumericRange, Plant } from '@/types/database.types';
import { FRUITING_FINISH_MARGIN_DAYS, RECENT_HARVEST_DAYS } from '@/utils/cropFinish';
import {
  addDaysToDateKey,
  addMonthsToDateKey,
  calendarDaysBetweenKeys,
  calendarMonthsBetweenKeys,
  farmDateKey,
} from '@/utils/farmDate';
import { getHarvestRound, ratoonHarvestRange } from '@/utils/harvestWindow';
import { isLivePlant } from '@/utils/plantHelpers';

export interface LongCropEnd {
  question: 'ratoon' | 'replace';
  /** Days since the question became due. */
  waitingDays: number;
  /** Why it is asked, with the source's advice for a ratoon. */
  message: string;
}

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/** "3 years", "24 to 30 months". */
const monthsLabel = ({ min, max }: NumericRange): string => {
  if (min !== max) return `${min} to ${max} months`;
  return max % 12 === 0 ? plural(max / 12, 'year') : plural(max, 'month');
};

/** The plant's age in words, by the larger unit: "7 months", "5 years". */
const ageLabel = (months: number): string =>
  months < 24 ? plural(months, 'month') : plural(Math.floor(months / 12), 'year');

const ratoonNumberOf = (plant: Plant): number => plant.ratoon_number ?? 0;

/** Whether the source itself ratoons this plant's variety, not only the crop. */
const isRatoonAdvised = (plant: Plant, ratoon: RatoonRule): boolean =>
  !ratoon.varieties ||
  byVariety(Object.fromEntries(ratoon.varieties.map((name) => [name, true])), plant.variety) ===
    true;

/**
 * The day this round's harvest was over, or null while it is not.
 *
 * One bunch or fruit is over the day it is harvested. A crop picked for weeks is
 * over once the picking has stopped. With nothing logged, the last day it could
 * have been harvested on is all there is to go by.
 */
const roundOverOn = (plant: Plant, singleHarvest: boolean, todayKey: string): string | null => {
  const round = getHarvestRound(plant);
  if (!round) return null;
  const margin = singleHarvest
    ? { logged: 0, unlogged: 1 }
    : { logged: RECENT_HARVEST_DAYS, unlogged: FRUITING_FINISH_MARGIN_DAYS };
  const overOn = round.harvestedOn
    ? addDaysToDateKey(round.harvestedOn, margin.logged)
    : addDaysToDateKey(round.closesOn, margin.unlogged);
  return overOn !== null && overOn <= todayKey ? overOn : null;
};

/**
 * Whether the plant can be kept as a ratoon now: its harvest is over, and the
 * source ratoons this crop. Wider than the question, which is asked only for the
 * varieties the source names and only up to its number of ratoons.
 */
export function canStartRatoon(plant: Plant, now: Date | number = Date.now()): boolean {
  const ratoon = getLongCropRule(plant)?.ratoon;
  const todayKey = farmDateKey(now);
  if (!ratoon || !todayKey || !isLivePlant(plant)) return false;
  if (!isRatoonAdvised(plant, ratoon) && !ratoon.otherVarieties) return false;
  return roundOverOn(plant, ratoon.singleHarvest, todayKey) !== null;
}

/** A question with the day it became due. */
type DatedQuestion = Omit<LongCropEnd, 'waitingDays'> & { dueOn: string };

/** After a harvest: another ratoon, or a new plant once the last one is over. */
const askAfterHarvest = (
  plant: Plant,
  ratoon: RatoonRule,
  todayKey: string
): DatedQuestion | null => {
  const dueOn = isRatoonAdvised(plant, ratoon)
    ? roundOverOn(plant, ratoon.singleHarvest, todayKey)
    : null;
  if (dueOn === null) return null;
  const count = ratoonNumberOf(plant);
  const max = byVariety(ratoon.maxByVariety, plant.variety) ?? ratoon.max;
  if (count >= max) {
    return {
      question: 'replace',
      dueOn,
      message: `The harvest of ratoon ${count} is over. That is usually the last one before planting afresh.`,
    };
  }
  const opening = getHarvestRound(plant)?.harvestedOn
    ? 'This harvest is over.'
    : 'Its usual harvest time has passed.';
  return { question: 'ratoon', dueOn, message: `${opening} ${ratoon.advice}` };
};

/** Past the age the crop is usually kept to: a new plant. */
const askByAge = (plant: Plant, life: NumericRange, todayKey: string): DatedQuestion | null => {
  const plantedOn = plant.planting_date || plant.sow_date;
  const plantedKey = plantedOn ? farmDateKey(plantedOn) : null;
  const dueOn = plantedKey ? addMonthsToDateKey(plantedKey, life.max) : null;
  if (!plantedKey || !dueOn || dueOn > todayKey) return null;
  const age = ageLabel(calendarMonthsBetweenKeys(plantedKey, todayKey) ?? life.max);
  return {
    question: 'replace',
    dueOn,
    message: `It is ${age} old. This crop is usually replaced after ${monthsLabel(life)}.`,
  };
};

/**
 * What to ask about a long crop now, or null when there is nothing to ask: no
 * source says how it ends, it is still giving, or "Still growing" was tapped.
 */
export function getLongCropEnd(
  plant: Plant,
  now: Date | number = Date.now()
): LongCropEnd | null {
  const rule = getLongCropRule(plant);
  const todayKey = farmDateKey(now);
  if (!rule || !todayKey || !isLivePlant(plant)) return null;
  if (plant.finish_snoozed_until && plant.finish_snoozed_until > todayKey) return null;

  const ask = rule.ratoon
    ? askAfterHarvest(plant, rule.ratoon, todayKey)
    : rule.lifeMonths && askByAge(plant, rule.lifeMonths, todayKey);
  if (!ask) return null;

  const { dueOn, question, message } = ask;
  return { question, message, waitingDays: calendarDaysBetweenKeys(dueOn, todayKey) ?? 0 };
}

/** Every plant with a question, longest waiting first. */
export function longCropsToAsk(
  plants: readonly Plant[],
  now: Date | number = Date.now()
): { plant: Plant; end: LongCropEnd }[] {
  return plants
    .flatMap((plant) => {
      const end = getLongCropEnd(plant, now);
      return end ? [{ plant, end }] : [];
    })
    .sort((a, b) => b.end.waitingDays - a.end.waitingDays);
}

/**
 * The day a ratoon started now counts from. A sucker grows on from the day the
 * bunch was cut, so that is the harvest date, unless the ratoon would already be
 * past its own harvest. A tree cut back after its last pods starts today.
 */
export function ratoonStartKey(plant: Plant, now: Date | number = Date.now()): string {
  const todayKey = farmDateKey(now) ?? '';
  const rule = getLongCropRule(plant);
  const harvestedOn = getHarvestRound(plant)?.harvestedOn;
  if (!rule?.ratoon?.singleHarvest || !harvestedOn || harvestedOn > todayKey) return todayKey;
  const range = ratoonHarvestRange(rule, harvestedOn);
  return range && range.closesOn >= todayKey ? harvestedOn : todayKey;
}

/** The fields that put a plant on its next ratoon: its clock and stage start again. */
export function ratoonPatch(plant: Plant, now: Date | number = Date.now()): Partial<Plant> {
  return {
    ratoon_number: ratoonNumberOf(plant) + 1,
    ratoon_started_on: ratoonStartKey(plant, now),
    growth_stage_pinned: null,
    finish_snoozed_until: null,
  };
}
