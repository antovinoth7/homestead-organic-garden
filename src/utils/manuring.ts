/**
 * When a tree is manured. The horticulture guide feeds most fruit trees once or
 * twice a year in named months, not every so many days, so a feeding reminder
 * follows those months unless the farmer set an interval of their own.
 *
 * Pure: no React, no Firestore.
 */

import {
  getLongCropRule,
  monthInSpan,
  type ManuringRule,
  type MonthSpan,
} from '@/config/longCropCalendar';
import type { Plant } from '@/types/database.types';
import { addDaysToDateKey, addMonthsToDateKey } from '@/utils/farmDate';
import { monthSpansText } from '@/utils/monthNames';

type ManuredPlant = Pick<Plant, 'plant_type' | 'plant_variety'> & { name?: string | null };

/** A round given this long before its months open counts as that round, come early. */
const EARLY_ROUND_DAYS = 30;

/** The interval a tree on the guide's months carries: a year, or half of one. */
export const manuringIntervalDays = (rule: ManuringRule): number => (rule.rounds === 1 ? 365 : 180);

/**
 * The guide's manuring for a plant whose feeding interval is the guide's own.
 * Null when no source gives one, or the farmer feeds on another interval.
 */
export function manuringFor(
  plant: ManuredPlant,
  intervalDays: number | null | undefined
): ManuringRule | null {
  const rule = getLongCropRule(plant)?.manuring;
  return rule && intervalDays === manuringIntervalDays(rule) ? rule : null;
}

/** The first day after `key` on which one of the spans opens. */
function nextOpeningAfter(spans: readonly MonthSpan[], key: string): string {
  const year = Number(key.slice(0, 4));
  const openings = [year, year + 1].flatMap((y) =>
    spans.map(([start]) => `${y}-${String(start).padStart(2, '0')}-01`)
  );
  // Next year's openings always follow `key`, so there is always one to find.
  return openings.filter((opening) => opening > key).sort((a, b) => a.localeCompare(b))[0] ?? key;
}

/**
 * The day the next round is due: the first day of the next manuring months after
 * the last feeding. Null when the source names no months.
 *
 * A round that was missed is not owed. Manure goes in now if its months are
 * still open, else in the next ones.
 */
export function nextManuringKey(
  rule: ManuringRule,
  lastFedKey: string,
  todayKey: string
): string | null {
  const { spans } = rule;
  if (!spans) return null;
  const next = nextOpeningAfter(
    spans,
    addDaysToDateKey(lastFedKey, EARLY_ROUND_DAYS) ?? lastFedKey
  );
  if (next >= todayKey) return next;
  const month = Number(todayKey.slice(5, 7));
  return spans.some((span) => monthInSpan(month, span))
    ? todayKey
    : nextOpeningAfter(spans, todayKey);
}

/**
 * The last day of the months a round due on `dueKey` belongs to: until then it
 * is on time. Null when the source names no months, or the round was put off
 * past them.
 */
export function manuringOpenUntilKey(rule: ManuringRule, dueKey: string): string | null {
  const month = Number(dueKey.slice(5, 7));
  const span = rule.spans?.find((candidate) => monthInSpan(month, candidate));
  if (!span) return null;
  const monthsLeft = (span[1] - month + 12) % 12;
  const nextMonth = addMonthsToDateKey(`${dueKey.slice(0, 7)}-01`, monthsLeft + 1);
  return nextMonth ? addDaysToDateKey(nextMonth, -1) : null;
}

/** "Manure in March and October: 50 kg of farmyard manure a year for a grown tree, half each time." */
export function manuringText(rule: ManuringRule): string {
  const when = rule.spans ? `in ${monthSpansText(rule.spans)}` : 'twice a year';
  const stages = rule.stages ? `, ${rule.stages}` : '';
  if (!rule.amount) return `Manure ${when}${stages}.`;
  const share =
    rule.rounds === 2 ? ' a year for a grown tree, half each time' : ' for a grown tree';
  return `Manure ${when}${stages}: ${rule.amount}${share}.`;
}

/** The guide's manuring in words, for a plant whose feeding follows it. */
export function manuringNote(
  plant: ManuredPlant,
  intervalDays: number | null | undefined
): string | undefined {
  const rule = manuringFor(plant, intervalDays);
  return rule ? manuringText(rule) : undefined;
}
