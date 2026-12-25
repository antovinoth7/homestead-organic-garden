import { TASK_DUE_TIME_HOUR } from '@/utils/taskConstants';
import { formatDate } from '@/utils/dateFormat';

export const FARM_TIME_ZONE = 'Asia/Kolkata';
export const FARM_DEFAULT_LOCALE = 'en-IN';

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * India Standard Time has been a fixed UTC+05:30, with no daylight saving,
 * since 15 October 1945 — `farmDateTimeFromKey` relies on the same fact in the
 * other direction. So a farm date key is plain arithmetic: shift the instant by
 * the offset and read the UTC calendar fields.
 *
 * That replaced `Intl.DateTimeFormat.formatToParts` on the hot path. The
 * schedule helpers (`calendarDaysOverdue`, `isFutureTask`) read today's key
 * with a fresh `Date` for every task they look at — inside the Care Plan's
 * priority map, its due-status facet counts and its Catch up sort comparator —
 * and a `Date` can never hit the string cache below, so each of those calls
 * paid for a full Intl format. Under Hermes on Android Intl crosses into ICU,
 * which made it the dominant cost of a Care Plan recompute.
 */
const IST_OFFSET_MS = (5 * 60 + 30) * 60_000;
/**
 * Before this the zone moved (+06:30 in the war years), so the arithmetic is
 * only exact from here on; older instants still go through Intl.
 */
const FIXED_OFFSET_SINCE_MS = Date.UTC(1946, 0, 1);
const historicalKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: FARM_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const toKey = (year: number, month: number, day: number): string =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

function parseDateKey(key: string): { year: number; month: number; day: number } | null {
  const match = DATE_KEY_PATTERN.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function partsToKey(parts: Intl.DateTimeFormatPart[]): string | null {
  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  return year && month && day ? `${year}-${month}-${day}` : null;
}

function computeDateKey(value: Date | string | number): string | null {
  const date = value instanceof Date ? value : new Date(value);
  const time = date.getTime();
  if (Number.isNaN(time)) return null;
  if (time < FIXED_OFFSET_SINCE_MS) {
    return partsToKey(historicalKeyFormatter.formatToParts(date));
  }
  const farmWallClock = new Date(time + IST_OFFSET_MS);
  return toKey(
    farmWallClock.getUTCFullYear(),
    farmWallClock.getUTCMonth() + 1,
    farmWallClock.getUTCDate()
  );
}

/**
 * Cache of already-resolved date keys, for string inputs only.
 *
 * The Care Plan's memo chain calls this six to eight times per task, re-running
 * on every filter, week and segment change, and the dominant argument by far is
 * a task's `next_due_at`. A Map lookup skips re-parsing the ISO string each
 * time.
 *
 * Caching is permanently safe here: the key is pinned to `Asia/Kolkata` and
 * India has no DST, so a given input string maps to the same key forever.
 * `Date` arguments deliberately bypass the cache — "now" must stay live, and a
 * fresh Date could never hit a cache anyway; they take the arithmetic path,
 * which is cheap.
 */
const dateKeyCache = new Map<string, string | null>();
const DATE_KEY_CACHE_LIMIT = 4096;

/** Calendar date of a timestamp in the farm's Tamil Nadu timezone. */
export function farmDateKey(value: Date | string | number): string | null {
  if (typeof value !== 'string') return computeDateKey(value);

  const cached = dateKeyCache.get(value);
  // `undefined` means "not seen"; a stored `null` is a real cached answer for a
  // malformed input, and must not be recomputed on every call.
  if (cached !== undefined) return cached;

  const key = computeDateKey(value);
  // Cleared wholesale rather than evicted one by one: the limit is far above
  // what a session touches, so this effectively never runs.
  if (dateKeyCache.size >= DATE_KEY_CACHE_LIMIT) dateKeyCache.clear();
  dateKeyCache.set(value, key);
  return key;
}

/** Calendar date selected by the user. Date objects from calendar cells are wall dates. */
export function calendarDateKey(date: Date): string | null {
  if (Number.isNaN(date.getTime())) return null;
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Local-noon Date used to render a farm date without crossing a device timezone boundary. */
export function calendarDateFromKey(key: string): Date | null {
  const parsed = parseDateKey(key);
  if (!parsed) return null;
  const date = new Date(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function farmToday(now: Date = new Date()): Date {
  return calendarDateFromKey(farmDateKey(now) ?? '') ?? new Date(now);
}

export function addDaysToDateKey(key: string, days: number): string | null {
  const parsed = parseDateKey(key);
  if (!parsed || !Number.isFinite(days)) return null;
  const date = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  date.setUTCDate(date.getUTCDate() + Math.trunc(days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(
    date.getUTCDate()
  ).padStart(2, '0')}`;
}

export function addCalendarDays(date: Date, days: number): Date {
  const key = calendarDateKey(date);
  const nextKey = key ? addDaysToDateKey(key, days) : null;
  return (nextKey ? calendarDateFromKey(nextKey) : null) ?? new Date(date);
}

/** Converts a farm wall-clock date/time to an absolute timestamp. India has no DST. */
export function farmDateTimeFromKey(
  key: string,
  hour: number = TASK_DUE_TIME_HOUR,
  minute = 0
): Date | null {
  const parsed = parseDateKey(key);
  if (!parsed || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  const timestamp = Date.UTC(parsed.year, parsed.month - 1, parsed.day, hour - 5, minute - 30);
  const date = new Date(timestamp);
  return farmDateKey(date) === key ? date : null;
}

export function calendarDaysBetweenKeys(earlierKey: string, laterKey: string): number | null {
  const earlier = parseDateKey(earlierKey);
  const later = parseDateKey(laterKey);
  if (!earlier || !later) return null;
  const earlierUtc = Date.UTC(earlier.year, earlier.month - 1, earlier.day);
  const laterUtc = Date.UTC(later.year, later.month - 1, later.day);
  return Math.round((laterUtc - earlierUtc) / 86_400_000);
}

/**
 * The same day of the month, `months` later. A day that month does not have
 * becomes its last one: 31 January plus one month is 28 February.
 */
export function addMonthsToDateKey(key: string, months: number): string | null {
  const parsed = parseDateKey(key);
  if (!parsed || !Number.isFinite(months)) return null;
  const monthCount = parsed.year * 12 + (parsed.month - 1) + Math.trunc(months);
  const year = Math.floor(monthCount / 12);
  const month = monthCount - year * 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return toKey(year, month + 1, Math.min(parsed.day, lastDay));
}

/**
 * Whole calendar months from one farm date to another, negative when the second
 * comes first. Ages count this way, not in average months of 30.44 days, which
 * reach an anniversary up to a day late.
 */
export function calendarMonthsBetweenKeys(earlierKey: string, laterKey: string): number | null {
  const earlier = parseDateKey(earlierKey);
  const later = parseDateKey(laterKey);
  if (!earlier || !later) return null;
  const months = (later.year - earlier.year) * 12 + later.month - earlier.month;
  const reachedKey = addMonthsToDateKey(earlierKey, months);
  return reachedKey !== null && reachedKey > laterKey ? months - 1 : months;
}

/**
 * A farm-calendar date for display, e.g. "21 Aug". Same output as
 * `toLocaleDateString` with the farm time zone, through a cached formatter —
 * it runs once per Care Plan card render, where building a fresh
 * `Intl.DateTimeFormat` on every call was the expensive part.
 */
export function formatFarmDate(
  value: Date | string | number,
  options: Intl.DateTimeFormatOptions,
  locale: string = FARM_DEFAULT_LOCALE
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return formatDate(date, locale, { ...options, timeZone: FARM_TIME_ZONE });
}

/**
 * {@link formatFarmDate}, with the year added when it is not this year's. A
 * coconut palm's first harvest can be due years ahead, where "1 Dec" misleads.
 */
export function formatFarmDueDate(
  value: Date | string | number,
  options: Intl.DateTimeFormatOptions,
  now: Date = new Date()
): string {
  const sameYear = farmDateKey(value)?.slice(0, 4) === farmDateKey(now)?.slice(0, 4);
  return formatFarmDate(value, sameYear ? options : { ...options, year: 'numeric' });
}
