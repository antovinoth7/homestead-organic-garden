/** Open-Meteo seven-day forecast with validated cache-first/offline behavior. */

import { WeatherForecast, DailyWeather, HourlyTemperatures } from '@/types/database.types';
import { safeGetAllKeys, safeGetItem, safeMultiRemove, safeSetItem } from '@/utils/safeStorage';
import { KEYS } from '@/lib/storage';
import { DEFAULT_COORDINATES } from '@/config/zones/districtCoordinates';
import { CACHED_READ_OPTIONS, withTimeoutAndRetry } from '@/utils/firestoreTimeout';
import { peekCached, setCached, dedup, CACHE_KEYS } from '@/lib/dataCache';
import { isConnectivityError, logError } from '@/utils/errorLogging';
import { logger } from '@/utils/logger';
import { FARM_TIMEZONE } from '@/utils/weatherWords';
import { isValidWeatherCoordinates } from './weatherLogic';

export { resolveWeatherCoords } from './weatherLogic';

export const WEATHER_FRESH_MS = 3 * 60 * 60 * 1000;

const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

interface OpenMeteoResponse {
  latitude?: unknown;
  longitude?: unknown;
  timezone?: unknown;
  utc_offset_seconds?: unknown;
  hourly?: {
    time?: unknown;
    temperature_2m?: unknown;
  };
  daily?: {
    time?: unknown;
    weather_code?: unknown;
    temperature_2m_max?: unknown;
    temperature_2m_min?: unknown;
    precipitation_sum?: unknown;
    precipitation_probability_max?: unknown;
    wind_speed_10m_max?: unknown;
  };
}

export interface WeatherFetchOptions {
  /** Bypass the three-hour freshness check, e.g. an explicit pull-to-refresh. */
  force?: boolean;
}

/**
 * An error status from Open-Meteo. Asking again at once does not change a
 * refusal (4xx), so it carries a code that `withTimeoutAndRetry` never retries.
 */
class OpenMeteoHttpError extends Error {
  readonly code: string | undefined;
  constructor(status: number) {
    super(`Open-Meteo HTTP ${status}`);
    this.name = 'OpenMeteoHttpError';
    if (status === 429) this.code = 'resource-exhausted';
    else if (status >= 400 && status < 500) this.code = 'invalid-argument';
  }
}

function buildUrl(lat: number, lng: number): string {
  const params = new URLSearchParams({
    // Two decimals, about a kilometre. The forecast grid is several times
    // coarser, so the answer is the same and Open-Meteo is not told exactly
    // where the farm is.
    latitude: lat.toFixed(2),
    longitude: lng.toFixed(2),
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',
    timezone: FARM_TIMEZONE,
    forecast_days: '7',
    // For "Now". In the same request, so it costs no extra one.
    hourly: 'temperature_2m',
    forecast_hours: '48',
  });
  return `${OPEN_METEO_FORECAST_URL}?${params.toString()}`;
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function asNumberArray(value: unknown, length: number, name: string): number[] {
  if (!Array.isArray(value) || value.length !== length) {
    throw new Error(`Open-Meteo ${name} length does not match daily.time`);
  }
  if (!value.every((item) => typeof item === 'number' && Number.isFinite(item))) {
    throw new Error(`Open-Meteo ${name} contains a non-finite value`);
  }
  return value as number[];
}

/**
 * The same length check, but a missing element degrades to `null` instead of
 * rejecting the payload. Open-Meteo omits values it has no model data for —
 * `precipitation_probability_max` in particular thins out towards day 7 — and a
 * day without a probability is still a usable day. `DailyWeather` types both of
 * these fields nullable for exactly this reason. Reserved for the fields the UI
 * can render as "—"; dates, temperatures and precipitation stay strict.
 */
function asOptionalNumberArray(value: unknown, length: number, name: string): (number | null)[] {
  if (!Array.isArray(value) || value.length !== length) {
    throw new Error(`Open-Meteo ${name} length does not match daily.time`);
  }
  return value.map((item) => (typeof item === 'number' && Number.isFinite(item) ? item : null));
}

/**
 * Hourly temperatures the app can use, else undefined. They only feed "Now", so
 * a gap in them leaves that out instead of rejecting the forecast.
 */
function normalizeHourly(value: unknown): HourlyTemperatures | undefined {
  const { startsAt, temperaturesC } = (value ?? {}) as Partial<HourlyTemperatures>;
  if (typeof startsAt !== 'string' || Number.isNaN(Date.parse(startsAt))) return undefined;
  if (!Array.isArray(temperaturesC) || temperaturesC.length === 0) return undefined;
  if (temperaturesC.some((item) => numberInRange(item, -100, 70) === null)) return undefined;
  return { startsAt, temperaturesC };
}

function parseHourly(json: OpenMeteoResponse): HourlyTemperatures | undefined {
  const times = json.hourly?.time;
  const temperaturesC = json.hourly?.temperature_2m;
  const offset = json.utc_offset_seconds;
  if (!Array.isArray(times) || !Array.isArray(temperaturesC)) return undefined;
  if (times.length !== temperaturesC.length || typeof offset !== 'number') return undefined;
  // Open-Meteo writes the hours in farm time, without saying so in the text.
  const start = new Date(Date.parse(`${times[0]}:00Z`) - offset * 1000);
  if (Number.isNaN(start.getTime())) return undefined;
  return normalizeHourly({ startsAt: start.toISOString(), temperaturesC });
}

export function parseOpenMeteoForecast(value: unknown): WeatherForecast {
  if (!value || typeof value !== 'object')
    throw new Error('Open-Meteo returned an invalid payload');
  const json = value as OpenMeteoResponse;
  if (
    typeof json.latitude !== 'number' ||
    typeof json.longitude !== 'number' ||
    !isValidWeatherCoordinates(json.latitude, json.longitude)
  ) {
    throw new Error('Open-Meteo returned invalid coordinates');
  }

  const times = json.daily?.time;
  if (!Array.isArray(times) || times.length < 1 || times.length > 7 || !times.every(isValidDate)) {
    throw new Error('Open-Meteo returned invalid daily dates');
  }
  if (
    new Set(times).size !== times.length ||
    times.some((date, i) => i > 0 && date <= times[i - 1]!)
  ) {
    throw new Error('Open-Meteo daily dates are not unique and ascending');
  }

  const length = times.length;
  const codes = asOptionalNumberArray(json.daily?.weather_code, length, 'weather_code');
  const maxTemps = asNumberArray(json.daily?.temperature_2m_max, length, 'temperature_2m_max');
  const minTemps = asNumberArray(json.daily?.temperature_2m_min, length, 'temperature_2m_min');
  const precipitation = asNumberArray(json.daily?.precipitation_sum, length, 'precipitation_sum');
  const probabilities = asOptionalNumberArray(
    json.daily?.precipitation_probability_max,
    length,
    'precipitation_probability_max'
  );
  const windSpeeds =
    json.daily?.wind_speed_10m_max == null
      ? new Array<number | null>(length).fill(null)
      : asOptionalNumberArray(json.daily.wind_speed_10m_max, length, 'wind_speed_10m_max');

  const daily: DailyWeather[] = times.map((date, i) => {
    const rawCode = codes[i] ?? null;
    const tempMaxC = maxTemps[i]!;
    const tempMinC = minTemps[i]!;
    const precipitationMm = precipitation[i]!;
    const rawProbability = probabilities[i] ?? null;
    const rawWindSpeed = windSpeeds[i] ?? null;
    // An out-of-range code is as uninformative as a missing one — fall back to
    // the precipitation-derived wording rather than discarding the whole day.
    const weatherCode =
      rawCode !== null && Number.isInteger(rawCode) && rawCode >= 0 && rawCode <= 99
        ? rawCode
        : null;
    const precipitationProbabilityPct =
      rawProbability !== null && rawProbability >= 0 && rawProbability <= 100
        ? rawProbability
        : null;
    const windSpeedMaxKph = rawWindSpeed !== null && rawWindSpeed >= 0 ? rawWindSpeed : null;
    if (
      tempMaxC < -100 ||
      tempMaxC > 70 ||
      tempMinC < -100 ||
      tempMinC > 70 ||
      tempMinC > tempMaxC
    ) {
      throw new Error('Open-Meteo returned an out-of-range temperature');
    }
    if (precipitationMm < 0 || precipitationMm > 2000) {
      throw new Error('Open-Meteo returned out-of-range precipitation');
    }
    return {
      date,
      tempMaxC,
      tempMinC,
      precipitationMm,
      weatherCode,
      precipitationProbabilityPct,
      windSpeedMaxKph,
    };
  });

  return {
    latitude: json.latitude,
    longitude: json.longitude,
    timezone:
      typeof json.timezone === 'string' && json.timezone.trim() ? json.timezone : FARM_TIMEZONE,
    daily,
    hourly: parseHourly(json),
    fetched_at: new Date().toISOString(),
  };
}

type RawCachedForecast = Partial<WeatherForecast> & { daily?: unknown };
type CheckedCachedForecast = RawCachedForecast & {
  latitude: number;
  longitude: number;
  fetched_at: string;
  daily: unknown[];
};

/** Coordinates, fetch time and a 1–7 day list are all present and valid. */
function isValidCachedHeader(raw: RawCachedForecast): raw is CheckedCachedForecast {
  return (
    typeof raw.latitude === 'number' &&
    typeof raw.longitude === 'number' &&
    isValidWeatherCoordinates(raw.latitude, raw.longitude) &&
    typeof raw.fetched_at === 'string' &&
    !Number.isNaN(new Date(raw.fetched_at).getTime()) &&
    Array.isArray(raw.daily) &&
    raw.daily.length >= 1 &&
    raw.daily.length <= 7
  );
}

/** `v` when it is a finite number within [min, max], else null. */
function numberInRange(v: unknown, min: number, max = Infinity): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null;
}

/** `v` when it is an integer within [min, max], else null. */
function integerInRange(v: unknown, min: number, max: number): number | null {
  return Number.isInteger(v) ? numberInRange(v, min, max) : null;
}

/**
 * One cached day, or null when a required field is missing or out of range.
 * Optional fields that fail their range check are cleared to null instead.
 */
function normalizeCachedDay(item: unknown): DailyWeather | null {
  if (!item || typeof item !== 'object') return null;
  const day = item as Partial<DailyWeather>;
  if (
    !isValidDate(day.date) ||
    typeof day.tempMaxC !== 'number' ||
    !Number.isFinite(day.tempMaxC) ||
    typeof day.tempMinC !== 'number' ||
    !Number.isFinite(day.tempMinC) ||
    typeof day.precipitationMm !== 'number' ||
    !Number.isFinite(day.precipitationMm) ||
    day.tempMaxC < -100 ||
    day.tempMaxC > 70 ||
    day.tempMinC < -100 ||
    day.tempMinC > 70 ||
    day.tempMinC > day.tempMaxC ||
    day.precipitationMm < 0 ||
    day.precipitationMm > 2000
  ) {
    return null;
  }
  return {
    date: day.date,
    tempMaxC: day.tempMaxC,
    tempMinC: day.tempMinC,
    precipitationMm: day.precipitationMm,
    weatherCode: integerInRange(day.weatherCode, 0, 99),
    precipitationProbabilityPct: numberInRange(day.precipitationProbabilityPct, 0, 100),
    windSpeedMaxKph: numberInRange(day.windSpeedMaxKph, 0),
  };
}

/**
 * The normalized view of each cached object, so reading a cached forecast twice
 * hands back the same instance. Normalizing builds a new object every time, and
 * the Today brief keys its plot cards off forecast identity: before this, every
 * focus re-read the same fresh forecast as a new object and rebuilt, and
 * re-rendered, every plot card. Each result also maps to itself, so a
 * normalized forecast stored back in the cache (as `dedup` does with whatever
 * the fetch returned) keeps its identity too. A `WeakMap`, so a forecast the
 * cache has dropped is not kept alive here.
 */
const normalizedForecasts = new WeakMap<object, WeatherForecast | null>();

/** Validate and upgrade cached data written by older app versions. */
export function normalizeCachedForecast(value: unknown): WeatherForecast | null {
  if (!value || typeof value !== 'object') return null;
  const known = normalizedForecasts.get(value);
  if (known !== undefined) return known;

  const normalized = normalizeForecastObject(value);
  normalizedForecasts.set(value, normalized);
  if (normalized) normalizedForecasts.set(normalized, normalized);
  return normalized;
}

/** True when the forecast was fetched within `WEATHER_FRESH_MS` of `now`. */
export function isForecastFresh(
  forecast: WeatherForecast | null,
  now: number = Date.now()
): forecast is WeatherForecast {
  return forecast !== null && now - new Date(forecast.fetched_at).getTime() < WEATHER_FRESH_MS;
}

function normalizeForecastObject(value: object): WeatherForecast | null {
  const raw = value as RawCachedForecast;
  if (!isValidCachedHeader(raw)) return null;

  const daily: DailyWeather[] = [];
  for (const item of raw.daily) {
    const day = normalizeCachedDay(item);
    if (!day) return null;
    daily.push(day);
  }

  if (new Set(daily.map((day) => day.date)).size !== daily.length) return null;
  daily.sort((a, b) => a.date.localeCompare(b.date));
  return {
    latitude: raw.latitude,
    longitude: raw.longitude,
    timezone:
      typeof raw.timezone === 'string' && raw.timezone.trim() ? raw.timezone : FARM_TIMEZONE,
    daily,
    hourly: normalizeHourly(raw.hourly),
    fetched_at: raw.fetched_at,
  };
}

function cacheKey(lat: number, lng: number): string {
  // Four decimals (~11m latitude) avoid unrelated nearby plots sharing a key.
  return `${CACHE_KEYS.WEATHER}:${lat.toFixed(4)},${lng.toFixed(4)}`;
}

const STORAGE_PREFIX = `${KEYS.WEATHER}:${CACHE_KEYS.WEATHER}:`;
/** The shape `cacheKey` writes today — anything else under the prefix is stale. */
const CURRENT_STORAGE_KEY = new RegExp(String.raw`^${STORAGE_PREFIX}-?\d+\.\d{4},-?\d+\.\d{4}$`);

/**
 * The cache key used two decimals before this version, so every forecast a
 * previous install wrote is now unreadable and would never be overwritten or
 * removed. Sweeps them once; a failure costs nothing worth reporting, since the
 * only consequence is that a few stale keys survive.
 */
export async function pruneLegacyWeatherStorage(): Promise<void> {
  try {
    const keys = await safeGetAllKeys();
    const stale = keys.filter(
      (key) => key.startsWith(STORAGE_PREFIX) && !CURRENT_STORAGE_KEY.test(key)
    );
    await safeMultiRemove(stale);
  } catch (error) {
    logger.warn('pruneLegacyWeatherStorage: sweep failed', error as Error);
  }
}

let prunedLegacyKeys = false;

export function getCachedForecast(
  lat: number = DEFAULT_COORDINATES.lat,
  lng: number = DEFAULT_COORDINATES.lng
): WeatherForecast | null {
  if (!isValidWeatherCoordinates(lat, lng)) return null;
  return normalizeCachedForecast(peekCached<unknown>(cacheKey(lat, lng)));
}

/**
 * Coordinates of the most recent forecast the app resolved. Watering schedules
 * are computed synchronously deep in the task layer, which has no route to the
 * async location config — so rather than resolve coordinates a second way,
 * remember the ones the UI already asked for.
 *
 * Today and the Care Plan both fetch on mount, so this ends up holding exactly
 * the coordinates behind the rain badge: the scheduler and the badge cannot
 * disagree about whether rain is coming.
 */
let primaryCoords: { lat: number; lng: number } | null = null;

/**
 * The farm's current forecast, or null when none is cached yet.
 *
 * One farm-level forecast, not one per plot — the same simplification the Care
 * Plan already makes for its rain markers, and rain is a district-scale signal.
 * Null is a normal answer: offline, or before anything has fetched. Callers must
 * carry on without it rather than treat it as "no rain".
 *
 * Not called yet: it is the forecast source for the forecast-damped watering in
 * `utils/wateringForecast.ts`, which is built but not wired — see
 * docs/IMPLEMENTATION_ROADMAP.md §9 → Built, not wired.
 */
export function getPrimaryForecast(): WeatherForecast | null {
  if (!primaryCoords) return null;
  return getCachedForecast(primaryCoords.lat, primaryCoords.lng);
}

/**
 * A weak signal is everyday life on a farm and the saved forecast covers it, so
 * it only warns. An answer the app could not use, refused or in a shape it does
 * not know, is reported: `logger.warn` is silent in production, and the app
 * would go on quietly without weather. Neither says where the farm is.
 */
function reportFetchFailure(error: unknown): void {
  // `fetch` rejects with a TypeError when the link drops.
  if (error instanceof TypeError || isConnectivityError(error)) {
    logger.warn('getWeatherForecast: no connection, using the saved forecast', error as Error);
  } else {
    logError('network', 'getWeatherForecast: no usable answer from Open-Meteo', error);
  }
}

export async function getWeatherForecast(
  lat: number = DEFAULT_COORDINATES.lat,
  lng: number = DEFAULT_COORDINATES.lng,
  options: WeatherFetchOptions = {}
): Promise<WeatherForecast | null> {
  if (!isValidWeatherCoordinates(lat, lng)) {
    throw new RangeError('Weather coordinates are outside valid latitude/longitude bounds');
  }
  primaryCoords = { lat, lng };
  const key = cacheKey(lat, lng);
  const cached = normalizeCachedForecast(peekCached<unknown>(key));
  if (!options.force && isForecastFresh(cached)) {
    return cached;
  }

  // A cold start has nothing in memory, but the forecast persisted by the last
  // fetch is often still fresh. Serve it rather than leave the weather pill
  // blank until Open-Meteo answers, and spend a request on every launch. Not
  // inside `dedup`: a forced call joining it must still reach the network.
  if (!options.force && !cached) {
    const stored = await readStoredForecast(key);
    if (isForecastFresh(stored)) return remember(key, stored);
  }

  // Housekeeping, once per session and off the fetch path.
  if (!prunedLegacyKeys) {
    prunedLegacyKeys = true;
    void pruneLegacyWeatherStorage();
  }

  // `force` deliberately stays out of the dedup key. Past the freshness check
  // above, a forced and an unforced call issue the identical network request —
  // so joining one already in flight gives the caller equally fresh data for
  // one round trip instead of two. `force` buys a bypass of the cache, not a
  // guarantee of a private request.
  return dedup(key, async () => {
    try {
      // One short try: on a stalled link the saved forecast is a better answer
      // than a second wait for the network.
      const json = await withTimeoutAndRetry(async () => {
        const res = await fetch(buildUrl(lat, lng));
        if (!res.ok) throw new OpenMeteoHttpError(res.status);
        return (await res.json()) as OpenMeteoResponse;
      }, CACHED_READ_OPTIONS);
      const forecast = remember(key, parseOpenMeteoForecast(json));
      await safeSetItem(`${KEYS.WEATHER}:${key}`, JSON.stringify(forecast));
      return forecast;
    } catch (error) {
      reportFetchFailure(error);
      const fallback = await readStoredForecast(key);
      return fallback ? remember(key, fallback) : cached;
    }
  });
}

/** The persisted forecast for a cache key, normalized, or null if absent or unreadable. */
async function readStoredForecast(key: string): Promise<WeatherForecast | null> {
  const stored = await safeGetItem(`${KEYS.WEATHER}:${key}`);
  if (!stored) return null;
  try {
    return normalizeCachedForecast(JSON.parse(stored));
  } catch {
    return null;
  }
}

/**
 * Cache a forecast and return the instance every later read of the key sees,
 * so the caller's copy and the cache's never differ in identity.
 */
function remember(key: string, forecast: WeatherForecast): WeatherForecast {
  setCached(key, forecast);
  return normalizeCachedForecast(forecast) ?? forecast;
}
