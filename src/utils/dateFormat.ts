/**
 * Cached `Intl.DateTimeFormat` instances for display strings.
 *
 * `Date.prototype.toLocaleDateString(locale, options)` (and its time twin)
 * builds a new `Intl.DateTimeFormat` on every call, and building one is the
 * expensive part of formatting — about 56 µs a call even on desktop V8, more
 * under Hermes on Android, where Intl crosses into ICU. Once per list row that
 * adds up on first render and while scrolling. These helpers keep one
 * formatter per locale and option set and reuse it.
 *
 * The output is the same as the `toLocale*` call each one replaces: they add
 * the same defaults those methods add (see `withDefaults`), and an invalid date
 * reads "Invalid Date" rather than throwing, as `format` itself would.
 *
 * A formatter built without a `timeZone` option pins the device zone at
 * construction, where `toLocale*` read it afresh on every call. The cache key
 * therefore carries the device's current UTC offset, so a change of zone
 * retires the old formatter instead of formatting in the zone it left.
 *
 * Pure — no React, no services — so it is directly unit-testable.
 */

type FormatKind = 'date' | 'time';
type OptionName = keyof Intl.DateTimeFormatOptions;

/** The fields whose presence stops `toLocaleDateString` adding its defaults. */
const DATE_FIELDS: readonly OptionName[] = ['weekday', 'year', 'month', 'day'];
/** The fields whose presence stops `toLocaleTimeString` adding its defaults. */
const TIME_FIELDS: readonly OptionName[] = [
  'dayPeriod',
  'hour',
  'minute',
  'second',
  'fractionalSecondDigits',
];

const DEFAULTS: Record<FormatKind, Intl.DateTimeFormatOptions> = {
  date: { year: 'numeric', month: 'numeric', day: 'numeric' },
  time: { hour: 'numeric', minute: 'numeric', second: 'numeric' },
};

/**
 * ECMA-402's ToDateTimeOptions as the `toLocale*` methods run it: when none of
 * its own kind's fields are given (and no date or time style), the method adds
 * its defaults. A bare `new Intl.DateTimeFormat` would differ for a time string
 * with no time fields — it falls back to a date — so the kind is applied here.
 */
function withDefaults(
  kind: FormatKind,
  options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormatOptions {
  if (options.dateStyle !== undefined || options.timeStyle !== undefined) return options;
  const fields = kind === 'date' ? DATE_FIELDS : TIME_FIELDS;
  if (fields.some((field) => options[field] !== undefined)) return options;
  return { ...options, ...DEFAULTS[kind] };
}

const formatters = new Map<string, Intl.DateTimeFormat>();
/** Far above the handful of option sets the app formats with; cleared wholesale if reached. */
const FORMATTER_CACHE_LIMIT = 64;

function formatterFor(
  kind: FormatKind,
  locale: string,
  options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat {
  const zone = options.timeZone ?? `local:${new Date().getTimezoneOffset()}`;
  const key = `${kind}|${locale}|${zone}|${JSON.stringify(options)}`;
  const cached = formatters.get(key);
  if (cached) return cached;

  if (formatters.size >= FORMATTER_CACHE_LIMIT) formatters.clear();
  const formatter = new Intl.DateTimeFormat(locale, withDefaults(kind, options));
  formatters.set(key, formatter);
  return formatter;
}

function formatWith(
  kind: FormatKind,
  value: Date,
  locale: string,
  options: Intl.DateTimeFormatOptions
): string {
  if (Number.isNaN(value.getTime())) return 'Invalid Date';
  return formatterFor(kind, locale, options).format(value);
}

/** `value.toLocaleDateString(locale, options)`, through a cached formatter. */
export function formatDate(
  value: Date,
  locale: string,
  options: Intl.DateTimeFormatOptions
): string {
  return formatWith('date', value, locale, options);
}

/** `value.toLocaleTimeString(locale, options)`, through a cached formatter. */
export function formatTime(
  value: Date,
  locale: string,
  options: Intl.DateTimeFormatOptions
): string {
  return formatWith('time', value, locale, options);
}
