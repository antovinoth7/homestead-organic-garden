/* What happens when Open-Meteo cannot be reached or will not answer. Jest must
 * install the native-boundary mocks before importing the weather service. */
/* eslint-disable import/first */
jest.mock('@/utils/networkState', () => ({ isNetworkAvailable: () => true }));
jest.mock('@/utils/safeStorage', () => ({
  safeGetItem: jest.fn(),
  safeSetItem: jest.fn(async () => undefined),
  safeGetAllKeys: jest.fn(async () => []),
  safeMultiRemove: jest.fn(async () => true),
}));
jest.mock('@/utils/logger', () => ({
  logger: { warn: jest.fn(), error: jest.fn(), debug: jest.fn(), info: jest.fn() },
}));
jest.mock('@/utils/errorLogging', () => ({
  ...jest.requireActual<typeof import('@/utils/errorLogging')>('@/utils/errorLogging'),
  logError: jest.fn(),
}));

import { getWeatherForecast } from '@/services/weather';
import { invalidateAll } from '@/lib/dataCache';
import { logError } from '@/utils/errorLogging';
import { safeGetItem } from '@/utils/safeStorage';
import type { WeatherForecast } from '@/types/database.types';

const NOW = new Date('2026-08-19T06:30:00.000Z');
/** Nagercoil town, to the precision a plot's pin is saved with. */
const PIN = { lat: 8.17899, lng: 77.43227 };

/** The copy saved by the last good fetch, five hours ago: too old to be served as fresh. */
const SAVED: WeatherForecast = {
  latitude: 8.19,
  longitude: 77.44,
  timezone: 'Asia/Kolkata',
  fetched_at: '2026-08-19T01:30:00.000Z',
  daily: [
    {
      date: '2026-08-19',
      tempMaxC: 31,
      tempMinC: 24,
      precipitationMm: 4,
      weatherCode: 61,
      precipitationProbabilityPct: 70,
      windSpeedMaxKph: 14,
    },
  ],
};

const answer = {
  latitude: 8.19,
  longitude: 77.44,
  timezone: 'Asia/Kolkata',
  daily: {
    time: ['2026-08-19'],
    weather_code: [3],
    temperature_2m_max: [32],
    temperature_2m_min: [25],
    precipitation_sum: [0],
    precipitation_probability_max: [10],
    wind_speed_10m_max: [12],
  },
};

const mockFetch = jest.fn();
const mockReport = logError as jest.Mock;

/** Asks for the forecast and lets a minute pass, noting when the answer came. */
async function ask(): Promise<{ forecast: WeatherForecast | null; seconds: number }> {
  let answeredAt = Number.NaN;
  const pending = getWeatherForecast(PIN.lat, PIN.lng).then((forecast) => {
    answeredAt = Date.now();
    return forecast;
  });
  await jest.advanceTimersByTimeAsync(60_000);
  const forecast = await pending;
  return { forecast, seconds: (answeredAt - NOW.getTime()) / 1000 };
}

describe('getWeatherForecast when Open-Meteo does not deliver', () => {
  const realFetch = globalThis.fetch;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
    jest.clearAllMocks();
    mockFetch.mockReset();
    invalidateAll();
    (safeGetItem as jest.Mock).mockResolvedValue(JSON.stringify(SAVED));
    globalThis.fetch = mockFetch as unknown as typeof fetch;
  });

  afterEach(() => {
    jest.useRealTimers();
    globalThis.fetch = realFetch;
  });

  // Three 15-second tries and the waits between them kept the forecast blank
  // for 48 seconds while a usable copy sat on the phone.
  it('uses the saved forecast after one 10-second try on a stalled link', async () => {
    mockFetch.mockReturnValue(new Promise(() => undefined));

    const { forecast, seconds } = await ask();

    expect(forecast).toEqual(SAVED);
    expect(seconds).toBe(10);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockReport).not.toHaveBeenCalled(); // a weak signal is not a fault
  });

  it.each([
    [429, 'over the free limit'],
    [400, 'a request it does not accept'],
  ])('does not repeat a request refused with HTTP %i (%s)', async (status) => {
    mockFetch.mockResolvedValue({ ok: false, status });

    const { forecast, seconds } = await ask();

    expect(forecast).toEqual(SAVED);
    expect(seconds).toBe(0);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('tries once more after a server error', async () => {
    mockFetch
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => answer });

    const { forecast } = await ask();

    expect(forecast?.daily[0]?.tempMaxC).toBe(32);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockReport).not.toHaveBeenCalled();
  });

  // `logger.warn` is silent in production, so a provider that started refusing
  // the app, or changed its format, would have gone unnoticed.
  it.each([
    ['a refusal', { ok: false, status: 429 }],
    ['a server that stays down', { ok: false, status: 500 }],
    ['an answer in a shape it does not know', { ok: true, status: 200, json: async () => ({}) }],
  ])('reports %s, without saying where the farm is', async (_name, response) => {
    mockFetch.mockResolvedValue(response);

    await ask();

    expect(mockReport).toHaveBeenCalledTimes(1);
    const [type, message, error] = mockReport.mock.calls[0] as [string, string, Error];
    expect(type).toBe('network');
    expect(`${message} ${error.message}`).not.toMatch(/8\.1|77\.4/);
  });

  it('does not report a link that drops', async () => {
    mockFetch.mockRejectedValue(new TypeError('Network request failed'));

    const { forecast } = await ask();

    expect(forecast).toEqual(SAVED);
    expect(mockReport).not.toHaveBeenCalled();
  });

  // The forecast grid is several kilometres wide, so the exact position buys
  // nothing and need not leave the phone.
  it('sends the position to about a kilometre, not the exact pin', async () => {
    mockFetch.mockResolvedValue({ ok: true, status: 200, json: async () => answer });

    await ask();

    const url = new URL(String(mockFetch.mock.calls[0]?.[0]));
    expect(url.searchParams.get('latitude')).toBe('8.18');
    expect(url.searchParams.get('longitude')).toBe('77.43');
  });

  it('asks for the next 48 hours in the same request as the days', async () => {
    mockFetch.mockResolvedValue({ ok: true, status: 200, json: async () => answer });

    await ask();

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const url = new URL(String(mockFetch.mock.calls[0]?.[0]));
    expect(url.searchParams.get('hourly')).toBe('temperature_2m');
    expect(url.searchParams.get('forecast_hours')).toBe('48');
    expect(url.searchParams.get('forecast_days')).toBe('7');
  });
});
