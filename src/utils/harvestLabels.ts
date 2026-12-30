/**
 * What the plant page and the Care Plan say about a plant's harvest. One wording
 * for both, read off the same window that decides when to prompt.
 *
 * Pure, so every line is directly unit-testable.
 */

import type { MonthSpan } from '@/config/longCropCalendar';
import type { Plant } from '@/types/database.types';
import { firstCoconutHarvestDueKey } from '@/utils/coconutCare';
import { farmDateKey, formatFarmDueDate } from '@/utils/farmDate';
import { firstHarvestKey, getHarvestWindow, harvestSpansOf } from '@/utils/harvestWindow';
import { firstLeafCutKey } from '@/utils/leafHarvest';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const monthName = (month: number): string => MONTHS[month - 1] ?? '';

/** The month of a farm date, e.g. "June". */
export const monthOfDateKey = (key: string): string => monthName(Number(key.slice(5, 7)));

/** "February to July, September to January". */
export function monthSpansLabel(spans: readonly MonthSpan[]): string {
  return spans
    .map(([start, end]) =>
      start === end ? monthName(start) : `${monthName(start)} to ${monthName(end)}`
    )
    .join(', ');
}

/**
 * The harvest lines for a plant, most useful first; empty when nothing supports
 * one. A tree states its months, and its first crop only while that is ahead: a
 * first-harvest date years past says nothing about when to look for fruit.
 */
export function harvestLines(plant: Plant, now: Date = new Date()): string[] {
  const todayKey = farmDateKey(now);
  if (!todayKey) return [];
  const day = (key: string): string =>
    formatFarmDueDate(key, { day: 'numeric', month: 'short' }, now);

  if (plant.plant_type === 'coconut_tree') {
    const firstKey = firstCoconutHarvestDueKey(plant, now);
    return firstKey ? [`Expected: ${day(firstKey)}`] : [];
  }

  const window = getHarvestWindow(plant, { now });
  if (window?.kind === 'crop') {
    if (window.phase === 'done') return [];
    if (window.isRepeatPicking || window.opensOn === window.closesOn) {
      return [`Expected: ${day(window.opensOn)}`];
    }
    return [`Expected: ${day(window.opensOn)} to ${day(window.closesOn)}`];
  }

  const spans = harvestSpansOf(plant);
  const lines = spans ? [`Harvest months: ${monthSpansLabel(spans)}`] : [];
  const firstKey = firstLeafCutKey(plant) ?? firstHarvestKey(plant);
  if (firstKey && firstKey > todayKey && !plant.last_harvest_date) {
    lines.push(`First harvest: around ${day(firstKey)}`);
  }
  return lines;
}
