/* The failure side of the weather fetch: retries, the cancelled timeout, the
 * provider cooldown, what is reported, and what is sent. Jest must install the
 * native-boundary mocks before importing the weather service. */
/* eslint-disable import/first, @typescript-eslint/explicit-function-return-type */
jest.mock('@/utils/networkState', () => ({ isNetworkAvailable: jest.fn(() => true) }));
jest.mock('@/utils/safeStorage', () => ({
  safeGetItem: jest.fn(async () => null),
  safeSetItem: jest.fn(async () => undefined),
  safeGetAllKeys: jest.fn(async () => []),
  safeMultiRemove: jest.fn(async () => true),
}));
jest.mock('@/utils/errorLogging', () => ({ logError: jest.fn() }));

import {
  getCachedForecast,
  getStoredForecast,
  getWeatherForecast,
  parseOpenMeteoForecast,
  parseRetryAfter,
  resolveForecastUrl,
  WEATHER_FAILURE_COOLDOWN_MS,
} from '@/services/weather';
import { safeGetItem } from '@/utils/safeStorage';
import { isNetworkAvailable } from '@/utils/networkState';
import { logError } from '@/utils/errorLogging';
import { invalidateAll } from '@/lib/dataCache';

const validResponse = () => ({
  latitude: 8.12,
  longitude: 77.53,
  timezone: 'Asia/Kolkata',
  daily: {
    time: ['2026-08-09', '2026-08-10'],
    weather_code: [51, 3],
    temperature_2m_max: [30.8, 31],
    temperature_2m_min: [24.8, 24.9],
    precipitation_sum: [0.9, 0.1],
    precipitation_probability_max: [60, 20],
    wind_speed_10m_max: [18, 24],
  },
});

/** A forecast as the last successful fetch persisted it, `ageMs` ago. */
const persisted = (ageMs: number) =>
  JSON.stringify({
    ...parseOpenMeteoForecast(validResponse()),
    fetched_at: new Date(Date.now() - ageMs).toISOString(),
  });

const ok = () => ({
  ok: true,
  status: 200,
  headers: new Headers(),
  json: async () => validResponse(),
});
const httpError = (status: number, retryAfter?: string) => ({
  ok: false,
  status,
  headers: new Headers(retryAfter === undefined ? {} : { 'Retry-After': retryAfter }),
  json: async () => ({}),
});

function installFetch(...responses: (object | Error)[]): jest.Mock {
  const mocked = jest.fn();
  for (const response of responses) {
    if (response instanceof Error) mocked.mockRejectedValueOnce(response);
    else mocked.mockResolvedValueOnce(response);
  }
  globalThis.fetch = mocked as unknown as typeof fetch;
  return mocked;
}

const mockLogError = logError as jest.Mock;
const mockOnline = isNetworkAvailable as jest.Mock;
const mockStorage = safeGetItem as jest.Mock;

// Each test uses its own coordinates, so the per-key cooldown of one never
// reaches another.
describe('getWeatherForecast failures', () => {
  beforeEach(() => {
    invalidateAll();
    jest.clearAllMocks();
    mockOnline.mockReturnValue(true);
    mockStorage.mockResolvedValue(null);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('retries a dropped connection once, then serves the saved copy', async () => {
    const fetchMock = installFetch(new TypeError('Network request failed'), new TypeError('again'));
    mockStorage.mockResolvedValue(persisted(5 * 60 * 60 * 1000));

    const forecast = await getWeatherForecast(9.0101, 77.0101);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(forecast?.daily.map((d) => d.date)).toEqual(['2026-08-09', '2026-08-10']);
  });

  it('retries a server error once and keeps the second answer', async () => {
    const fetchMock = installFetch(httpError(503), ok());

    const forecast = await getWeatherForecast(9.0202, 77.0202);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(forecast).not.toBeNull();
    expect(mockLogError).not.toHaveBeenCalled();
  });

  it('never retries a client error', async () => {
    const fetchMock = installFetch(httpError(400), ok());

    const forecast = await getWeatherForecast(9.0303, 77.0303);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(forecast).toBeNull();
  });

  it('waits out a short Retry-After on a 429, then retries', async () => {
    jest.useFakeTimers();
    const fetchMock = installFetch(httpError(429, '2'), ok());

    const pending = getWeatherForecast(9.0404, 77.0404);
    await jest.advanceTimersByTimeAsync(1999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);

    await expect(pending).resolves.not.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not wait out a long Retry-After, and stays away for that long', async () => {
    const fetchMock = installFetch(httpError(429, '900'));

    await getWeatherForecast(9.0505, 77.0505);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Past the normal cooldown but inside the provider's Retry-After.
    const now = Date.now();
    const spy = jest.spyOn(Date, 'now').mockReturnValue(now + WEATHER_FAILURE_COOLDOWN_MS + 1000);
    try {
      await getWeatherForecast(9.0505, 77.0505);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });

  it('cancels a stalled request at the timeout and falls back without retrying', async () => {
    jest.useFakeTimers();
    let signal: AbortSignal | undefined;
    const fetchMock = jest.fn(
      (_url: string, init?: { signal?: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal = init?.signal;
          signal?.addEventListener('abort', () => reject(new Error('Aborted')));
        })
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    mockStorage.mockResolvedValue(persisted(5 * 60 * 60 * 1000));

    const pending = getWeatherForecast(9.0606, 77.0606);
    await jest.advanceTimersByTimeAsync(15000);

    const forecast = await pending;
    expect(signal?.aborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(forecast).not.toBeNull();
  });

  it('leaves a failed provider alone for the cooldown, unless the farmer refreshes', async () => {
    const fetchMock = installFetch(httpError(500), httpError(500), ok());

    await getWeatherForecast(9.0707, 77.0707);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await getWeatherForecast(9.0707, 77.0707);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const forced = await getWeatherForecast(9.0707, 77.0707, { force: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(forced).not.toBeNull();
  });

  it('asks again as soon as the device is back online', async () => {
    const fetchMock = installFetch(ok());
    mockOnline.mockReturnValue(false);

    expect(await getWeatherForecast(9.0808, 77.0808)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    // Offline is not a provider failure: nothing reported, no cooldown.
    expect(mockLogError).not.toHaveBeenCalled();

    mockOnline.mockReturnValue(true);
    expect(await getWeatherForecast(9.0808, 77.0808)).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports a provider failure without the coordinates', async () => {
    installFetch(httpError(404));

    await getWeatherForecast(9.0909, 77.0909);

    expect(mockLogError).toHaveBeenCalledTimes(1);
    const [type, message, , context] = mockLogError.mock.calls[0]!;
    expect(type).toBe('network');
    expect(context).toEqual(
      expect.objectContaining({ status: 404, attempts: 1, latencyMs: expect.any(Number) })
    );
    expect(JSON.stringify([message, context])).not.toMatch(/9\.09|77\.09/);
  });

  it('reports a payload that fails validation', async () => {
    installFetch({ ok: true, status: 200, headers: new Headers(), json: async () => ({}) });

    expect(await getWeatherForecast(9.1111, 77.1111)).toBeNull();
    expect(mockLogError).toHaveBeenCalledTimes(1);
  });

  it('sends the provider coordinates rounded to two decimals', async () => {
    const fetchMock = installFetch(ok());

    await getWeatherForecast(8.123456, 77.567891);

    const requested = new URL(fetchMock.mock.calls[0]![0] as string);
    expect(requested.searchParams.get('latitude')).toBe('8.12');
    expect(requested.searchParams.get('longitude')).toBe('77.57');
  });
});

describe('getStoredForecast', () => {
  beforeEach(() => {
    invalidateAll();
    jest.clearAllMocks();
  });

  it('returns a saved copy of any age and keeps it in memory', async () => {
    mockStorage.mockResolvedValueOnce(persisted(30 * 60 * 60 * 1000));

    const stored = await getStoredForecast(9.2222, 77.2222);

    expect(stored).not.toBeNull();
    expect(getCachedForecast(9.2222, 77.2222)).toBe(stored);
    // Memory answers the next read; storage is not touched again.
    expect(await getStoredForecast(9.2222, 77.2222)).toBe(stored);
    expect(mockStorage).toHaveBeenCalledTimes(1);
  });

  it('returns null for invalid coordinates or nothing saved', async () => {
    mockStorage.mockResolvedValue(null);
    expect(await getStoredForecast(95, 77)).toBeNull();
    expect(await getStoredForecast(9.3333, 77.3333)).toBeNull();
  });
});

describe('parseRetryAfter', () => {
  it('reads delay-seconds and HTTP dates, and ignores anything else', () => {
    const now = Date.UTC(2026, 11, 15, 10, 0, 0);
    expect(parseRetryAfter('120', now)).toBe(120_000);
    expect(parseRetryAfter('Tue, 15 Dec 2026 10:00:30 GMT', now)).toBe(30_000);
    expect(parseRetryAfter('Tue, 15 Dec 2026 09:00:00 GMT', now)).toBe(0);
    expect(parseRetryAfter('soon', now)).toBeNull();
    expect(parseRetryAfter(null, now)).toBeNull();
  });
});

describe('resolveForecastUrl', () => {
  it('takes a configured https address and refuses anything else', () => {
    const free = 'https://api.open-meteo.com/v1/forecast';
    expect(resolveForecastUrl(undefined)).toBe(free);
    expect(resolveForecastUrl('  ')).toBe(free);
    expect(resolveForecastUrl('https://customer-api.open-meteo.com/v1/forecast')).toBe(
      'https://customer-api.open-meteo.com/v1/forecast'
    );
    expect(resolveForecastUrl('http://api.open-meteo.com/v1/forecast')).toBe(free);
    expect(resolveForecastUrl('not a url')).toBe(free);
  });
});
