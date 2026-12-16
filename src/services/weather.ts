/**
 * Open-Meteo seven-day forecast with validated cache-first/offline behavior.
 *
 * The free Open-Meteo API is for non-commercial use, which is what this app is.
 * If it ever earns money, it must move to Open-Meteo's paid plan, and that
 * plan's key must stay off the device — see docs/SERVICES.md → Weather.
 */

import { WeatherForecast, DailyWeather } from '@/types/database.types';
import { safeGetAllKeys, safeGetItem, safeMultiRemove, safeSetItem } from '@/utils/safeStorage';
import { KEYS } from '@/lib/storage';
import { NoNetworkError } from '@/utils/firestoreTimeout';
import { isNetworkAvailable } from '@/utils/networkState';
import { peekCached, setCached, dedup, CACHE_KEYS } from '@/lib/dataCache';
import { logError } from '@/utils/errorLogging';
import { logger } from '@/utils/logger';
import { FARM_TIMEZONE } from '@/utils/weatherWords';
import { WEATHER_FRESH_MS } from '@/config/weatherThresholds';
import { isValidWeatherCoordinates } from '@/services/weatherLogic';

export { resolveWeatherCoords } from '@/services/weatherLogic';

export const KANYAKUMARI_LAT = 8.0883;
export const KANYAKUMARI_LNG = 77.5385;
export const OPEN_METEO_ATTRIBUTION_URL = 'https://open-meteo.com/';

const WEATHER_TIMEOUT_MS = 15000;
/**
 * One retry at most. A read with a copy on disk is better served by that copy
 * than by more waiting: a stalled link reaches it in one timeout, not three.
 */
const WEATHER_MAX_ATTEMPTS = 2;
const WEATHER_RETRY_DELAY_MS = 1000;
/** The longest `Retry-After` worth waiting out in the foreground. */
const MAX_RETRY_AFTER_WAIT_MS = 5000;
/**
 * After the provider fails, reads that are not a manual refresh serve the saved
 * copy for this long instead of asking again on every screen focus. A longer
 * `Retry-After` from a 429 extends it.
 */
export const WEATHER_FAILURE_COOLDOWN_MS = 5 * 60 * 1000;
/**
 * Two decimals is about 1.1 km. The forecast models' grids are several km
 * wide, so the request loses no rain or wind detail, and the provider is not
 * sent a plot's exact pin. Temperature is corrected for elevation at the point
 * asked for, so on a steep slope it can shift slightly. Cache keys keep four
 * decimals (see `cacheKey`).
 */
const REQUEST_COORDINATE_DECIMALS = 2;
const DEFAULT_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The provider's forecast address: `EXPO_PUBLIC_WEATHER_FORECAST_URL` when it
 * is set to an https URL, so a later move (Open-Meteo's paid endpoint, or
 * another host) needs no code change; the free endpoint otherwise.
 */
export function resolveForecastUrl(configured: string | undefined): string {
  const value = configured?.trim();
  if (!value) return DEFAULT_FORECAST_URL;
  try {
    return new URL(value).protocol === 'https:' ? value : DEFAULT_FORECAST_URL;
  } catch {
    return DEFAULT_FORECAST_URL;
  }
}

const OPEN_METEO_FORECAST_URL = resolveForecastUrl(process.env.EXPO_PUBLIC_WEATHER_FORECAST_URL);

/**
 * A failed forecast request. `code` follows the Firestore names that
 * `isConnectivityError` knows, so a timeout or a dropped link is reported as
 * the weak-link warning it is rather than as an error.
 */
export class WeatherFetchError extends Error {
  /** HTTP status, or null when no response arrived. */
  readonly status: number | null;
  /** Whether another attempt could succeed. */
  readonly retryable: boolean;
  /** The server's `Retry-After`, in ms, when it sent one. */
  readonly retryAfterMs: number | null;
  readonly code: 'deadline-exceeded' | 'unavailable' | undefined;

  constructor(
    message: string,
    details: {
      status?: number | null;
      retryable: boolean;
      retryAfterMs?: number | null;
      code?: 'deadline-exceeded' | 'unavailable';
      cause?: unknown;
    }
  ) {
    super(message, { cause: details.cause });
    this.name = 'WeatherFetchError';
    this.status = details.status ?? null;
    this.retryable = details.retryable;
    this.retryAfterMs = details.retryAfterMs ?? null;
    this.code = details.code;
  }
}

interface OpenMeteoResponse {
  latitude?: unknown;
  longitude?: unknown;
  timezone?: unknown;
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

const roundForRequest = (value: number): string =>
  String(Math.round(value * 10 ** REQUEST_COORDINATE_DECIMALS) / 10 ** REQUEST_COORDINATE_DECIMALS);

function buildUrl(lat: number, lng: number): string {
  const params = new URLSearchParams({
    latitude: roundForRequest(lat),
    longitude: roundForRequest(lng),
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',
    timezone: FARM_TIMEZONE,
    forecast_days: '7',
  });
  return `${OPEN_METEO_FORECAST_URL}?${params.toString()}`;
}

/**
 * `Retry-After` in ms: delay-seconds or an HTTP date. Null when absent or
 * unreadable.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
  const at = Date.parse(trimmed);
  return Number.isNaN(at) ? null : Math.max(0, at - now);
}

/** Server errors, rate limits and 408 may pass on a retry; other 4xx never will. */
const isRetryableStatus = (status: number): boolean =>
  status >= 500 || status === 429 || status === 408;

/** One request, cancelled — not just abandoned — when it runs past the timeout. */
async function fetchOnce(url: string): Promise<unknown> {
  if (!isNetworkAvailable()) throw new NoNetworkError();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WEATHER_TIMEOUT_MS);
  try {
    let res: Response;
    try {
      res = await fetch(url, { signal: controller.signal });
    } catch (error) {
      throw controller.signal.aborted
        ? new WeatherFetchError(`Open-Meteo timed out after ${WEATHER_TIMEOUT_MS}ms`, {
            retryable: false,
            code: 'deadline-exceeded',
            cause: error,
          })
        : new WeatherFetchError('Open-Meteo request failed', {
            retryable: true,
            code: 'unavailable',
            cause: error,
          });
    }
    if (!res.ok) {
      throw new WeatherFetchError(`Open-Meteo HTTP ${res.status}`, {
        status: res.status,
        retryable: isRetryableStatus(res.status),
        retryAfterMs: parseRetryAfter(res.headers.get('Retry-After')),
      });
    }
    try {
      return await res.json();
    } catch (error) {
      throw new WeatherFetchError('Open-Meteo returned unreadable JSON', {
        status: res.status,
        retryable: false,
        cause: error,
      });
    }
  } finally {
    clearTimeout(timer);
  }
}

/** How long to wait before the next attempt, or null when it must not retry. */
function retryDelay(error: unknown): number | null {
  if (!(error instanceof WeatherFetchError) || !error.retryable) return null;
  if (error.retryAfterMs === null) return WEATHER_RETRY_DELAY_MS;
  return error.retryAfterMs <= MAX_RETRY_AFTER_WAIT_MS ? error.retryAfterMs : null;
}

type RequestOutcome =
  | { ok: true; json: unknown; attempts: number }
  | { ok: false; error: unknown; attempts: number };

async function requestForecast(url: string): Promise<RequestOutcome> {
  for (let attempts = 1; ; attempts += 1) {
    try {
      return { ok: true, json: await fetchOnce(url), attempts };
    } catch (error) {
      const delay = retryDelay(error);
      if (attempts >= WEATHER_MAX_ATTEMPTS || delay === null || !isNetworkAvailable()) {
        return { ok: false, error, attempts };
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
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
  lat: number = KANYAKUMARI_LAT,
  lng: number = KANYAKUMARI_LNG
): WeatherForecast | null {
  if (!isValidWeatherCoordinates(lat, lng)) return null;
  return normalizeCachedForecast(peekCached<unknown>(cacheKey(lat, lng)));
}

/**
 * Coordinates of the most recent `getWeatherForecast` call — whichever plot
 * that was. Watering schedules are computed synchronously deep in the task
 * layer, which has no route to the async location config, so this remembers
 * coordinates the UI already asked for instead.
 *
 * It is not "the farm's" coordinates. Today and the Care Plan fetch one
 * forecast per plot, so on a farm with several plots this holds the last plot
 * in the list, or the district fallback, and a single plot's Retry moves it.
 */
let primaryCoords: { lat: number; lng: number } | null = null;

/**
 * The forecast at the last coordinates asked for, or null when none is cached.
 *
 * Null is a normal answer: offline, or before anything has fetched. Callers must
 * carry on without it rather than treat it as "no rain".
 *
 * Not called yet: it is meant as the forecast source for the forecast-damped
 * watering in `utils/wateringForecast.ts`, which is built but not wired. Before
 * that is wired it must take the plant's own plot coordinates (or the farm's
 * explicitly) — see docs/IMPLEMENTATION_ROADMAP.md §9 → Built, not wired.
 */
export function getPrimaryForecast(): WeatherForecast | null {
  if (!primaryCoords) return null;
  return getCachedForecast(primaryCoords.lat, primaryCoords.lng);
}

/**
 * Per cache key: until when a failed provider is left alone. Reads that are not
 * a manual refresh serve the saved copy meanwhile. Module state, like the
 * in-memory cache it sits beside, so it lasts for the session.
 */
const failureCooldownUntil = new Map<string, number>();

/** Start (or extend) the cooldown after a provider failure. */
function noteProviderFailure(key: string, error: unknown): void {
  // Offline is the device, not the provider: ask again as soon as it is back.
  if (error instanceof NoNetworkError) return;
  const retryAfterMs = error instanceof WeatherFetchError ? (error.retryAfterMs ?? 0) : 0;
  failureCooldownUntil.set(key, Date.now() + Math.max(WEATHER_FAILURE_COOLDOWN_MS, retryAfterMs));
}

/**
 * Send a provider failure to the error tracker. Never the coordinates or the
 * URL: those are where the farm is. A device that is simply offline is not a
 * failure worth reporting.
 */
function reportProviderFailure(error: unknown, attempts: number, latencyMs: number): void {
  if (error instanceof NoNetworkError) {
    logger.warn('getWeatherForecast: offline, serving the saved forecast');
    return;
  }
  logError('network', 'getWeatherForecast: Open-Meteo request failed', error, {
    status: error instanceof WeatherFetchError ? error.status : null,
    retryAfterMs: error instanceof WeatherFetchError ? error.retryAfterMs : null,
    attempts,
    latencyMs,
  });
}

export async function getWeatherForecast(
  lat: number = KANYAKUMARI_LAT,
  lng: number = KANYAKUMARI_LNG,
  options: WeatherFetchOptions = {}
): Promise<WeatherForecast | null> {
  if (!isValidWeatherCoordinates(lat, lng)) {
    throw new RangeError('Weather coordinates are outside valid latitude/longitude bounds');
  }
  primaryCoords = { lat, lng };
  const key = cacheKey(lat, lng);
  let cached = normalizeCachedForecast(peekCached<unknown>(key));
  if (!options.force && isForecastFresh(cached)) {
    return cached;
  }

  // A cold start has nothing in memory, but the forecast persisted by the last
  // fetch is often still fresh. Serve it rather than leave the weather pill
  // blank until Open-Meteo answers, and spend a request on every launch. A
  // stale copy is kept in memory too, so screens can paint it while the
  // network is asked (see `getStoredForecast`). Not inside `dedup`: a forced
  // call joining it must still reach the network.
  if (!options.force && !cached) {
    const stored = await readStoredForecast(key);
    if (stored) {
      cached = remember(key, stored);
      if (isForecastFresh(cached)) return cached;
    }
  }

  if (!options.force && (failureCooldownUntil.get(key) ?? 0) > Date.now()) {
    return cached;
  }

  // Housekeeping, once per session and off the fetch path.
  if (!prunedLegacyKeys) {
    prunedLegacyKeys = true;
    void pruneLegacyWeatherStorage();
  }

  const fallback = cached;
  // `force` deliberately stays out of the dedup key. Past the freshness check
  // above, a forced and an unforced call issue the identical network request —
  // so joining one already in flight gives the caller equally fresh data for
  // one round trip instead of two. `force` buys a bypass of the cache, not a
  // guarantee of a private request.
  return dedup(key, async () => {
    const startedAt = Date.now();
    const outcome = await requestForecast(buildUrl(lat, lng));
    let failure: unknown = outcome.ok ? null : outcome.error;
    if (outcome.ok) {
      try {
        const forecast = remember(key, parseOpenMeteoForecast(outcome.json));
        failureCooldownUntil.delete(key);
        await safeSetItem(`${KEYS.WEATHER}:${key}`, JSON.stringify(forecast));
        return forecast;
      } catch (error) {
        failure = error;
      }
    }

    noteProviderFailure(key, failure);
    reportProviderFailure(failure, outcome.attempts, Date.now() - startedAt);
    if (fallback) return fallback;
    const stored = await readStoredForecast(key);
    return stored ? remember(key, stored) : null;
  });
}

/**
 * The forecast saved on the device for these coordinates, whatever its age, or
 * null. Also puts it in memory, so a screen can paint it at once on a cold
 * start while `getWeatherForecast` asks the network for a fresh one.
 */
export async function getStoredForecast(
  lat: number = KANYAKUMARI_LAT,
  lng: number = KANYAKUMARI_LNG
): Promise<WeatherForecast | null> {
  if (!isValidWeatherCoordinates(lat, lng)) return null;
  const key = cacheKey(lat, lng);
  const cached = normalizeCachedForecast(peekCached<unknown>(key));
  if (cached) return cached;
  const stored = await readStoredForecast(key);
  return stored ? remember(key, stored) : null;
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
