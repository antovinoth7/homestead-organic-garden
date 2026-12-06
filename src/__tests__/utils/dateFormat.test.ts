import { formatDate, formatTime } from '@/utils/dateFormat';
import { formatFarmDate } from '@/utils/farmDate';

/**
 * `dateFormat` replaces `toLocaleDateString` / `toLocaleTimeString` with cached
 * formatters, so its one promise is byte-identical output. These compare it
 * against the original calls for every option set the app formats with, plus
 * the defaults the `toLocale*` methods add when no field of their kind is given.
 * (The journal card's two option sets are among the cases below;
 * `journalEntryOptions.test.ts` pins the card's own shape.)
 */

const FARM_TZ = 'Asia/Kolkata';

const DATE_CASES: [string, Intl.DateTimeFormatOptions][] = [
  // formatFarmDate call sites (the farm time zone is always added).
  ['en-IN', { month: 'short', day: 'numeric', timeZone: FARM_TZ }],
  ['en-IN', { weekday: 'short', month: 'short', day: 'numeric', timeZone: FARM_TZ }],
  [
    'en-IN',
    { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: FARM_TZ },
  ],
  ['en-IN', { month: 'long', year: 'numeric', timeZone: FARM_TZ }],
  ['en-IN', { weekday: 'long', month: 'long', day: 'numeric', timeZone: FARM_TZ }],
  // Journal card, device-local.
  ['en-GB', { day: 'numeric', month: 'short' }],
  // No date field: toLocaleDateString adds year/month/day and keeps the time.
  ['en-GB', { hour: 'numeric', minute: '2-digit' }],
  // Nothing at all: the bare defaults.
  ['en-US', {}],
];

const TIME_CASES: [string, Intl.DateTimeFormatOptions][] = [
  ['en-US', { hour: 'numeric', minute: '2-digit' }],
  ['en-IN', { hour: 'numeric', minute: '2-digit', timeZone: FARM_TZ }],
  // No time field: toLocaleTimeString adds hour/minute/second and keeps the date.
  ['en-GB', { day: 'numeric', month: 'short' }],
  ['en-US', {}],
];

/** Every ~13 hours across two years, so every hour of the day and both sides of midnight. */
function sampleDates(): Date[] {
  const dates: Date[] = [];
  for (let t = Date.UTC(2025, 0, 1); t < Date.UTC(2027, 0, 1); t += 13 * 60 * 60_000 + 7 * 60_000) {
    dates.push(new Date(t));
  }
  return dates;
}

describe('dateFormat', () => {
  const dates = sampleDates();

  it.each(DATE_CASES)('formatDate matches toLocaleDateString (%s, %j)', (locale, options) => {
    const mismatches = dates.filter(
      (date) => formatDate(date, locale, options) !== date.toLocaleDateString(locale, options)
    );
    expect(mismatches).toEqual([]);
  });

  it.each(TIME_CASES)('formatTime matches toLocaleTimeString (%s, %j)', (locale, options) => {
    const mismatches = dates.filter(
      (date) => formatTime(date, locale, options) !== date.toLocaleTimeString(locale, options)
    );
    expect(mismatches).toEqual([]);
  });

  it('reads an invalid date as "Invalid Date", like toLocaleDateString, instead of throwing', () => {
    const invalid = new Date(Number.NaN);
    expect(formatDate(invalid, 'en-GB', { day: 'numeric' })).toBe(
      invalid.toLocaleDateString('en-GB', { day: 'numeric' })
    );
    expect(formatTime(invalid, 'en-US', { hour: 'numeric' })).toBe('Invalid Date');
  });

  it('builds one formatter per locale and option set, then reuses it', () => {
    const spy = jest.spyOn(Intl, 'DateTimeFormat');
    try {
      // An option set no other test uses, so the cache starts cold for it.
      const options: Intl.DateTimeFormatOptions = { month: 'narrow', day: '2-digit' };
      for (const date of dates.slice(0, 25)) formatDate(date, 'en-AU', options);
      expect(spy).toHaveBeenCalledTimes(1);

      // A different locale is a different formatter.
      formatDate(dates[0]!, 'en-NZ', options);
      expect(spy).toHaveBeenCalledTimes(2);
    } finally {
      spy.mockRestore();
    }
  });

  it('keeps formatFarmDate identical to toLocaleDateString in the farm zone', () => {
    const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
    const mismatches = dates.filter(
      (date) =>
        formatFarmDate(date, options) !==
        date.toLocaleDateString('en-IN', { ...options, timeZone: FARM_TZ })
    );
    expect(mismatches).toEqual([]);
    expect(formatFarmDate('not-a-date', options)).toBe('');
  });
});
