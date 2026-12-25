/* Jest must install native-boundary mocks before importing the weather service. */
/* eslint-disable import/first, @typescript-eslint/explicit-function-return-type */
jest.mock('@/utils/networkState', () => ({ isNetworkAvailable: () => true }));
jest.mock('@/utils/safeStorage', () => ({
  safeGetItem: jest.fn(async () => null),
  safeSetItem: jest.fn(async () => undefined),
  safeGetAllKeys: jest.fn(async () => []),
  safeMultiRemove: jest.fn(async () => true),
}));

import {
  getCachedForecast,
  getWeatherForecast,
  normalizeCachedForecast,
  parseOpenMeteoForecast,
  pruneLegacyWeatherStorage,
} from '@/services/weather';
import { safeGetAllKeys, safeGetItem, safeMultiRemove } from '@/utils/safeStorage';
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

describe('parseOpenMeteoForecast', () => {
  it('parses aligned validated daily data', () => {
    const forecast = parseOpenMeteoForecast(validResponse());
    expect(forecast.timezone).toBe('Asia/Kolkata');
    expect(forecast.daily[0]).toMatchObject({
      date: '2026-08-09',
      weatherCode: 51,
      precipitationProbabilityPct: 60,
      windSpeedMaxKph: 18,
      precipitationMm: 0.9,
    });
  });

  it.each([
    ['missing daily data', { ...validResponse(), daily: undefined }],
    [
      'misaligned arrays',
      {
        ...validResponse(),
        daily: { ...validResponse().daily, weather_code: [51] },
      },
    ],
    [
      'non-finite values',
      {
        ...validResponse(),
        daily: { ...validResponse().daily, precipitation_sum: [Number.NaN, 0] },
      },
    ],
    [
      'out-of-range temperatures',
      {
        ...validResponse(),
        daily: { ...validResponse().daily, temperature_2m_max: [80, 31] },
      },
    ],
  ])('rejects %s', (_label, response) => {
    expect(() => parseOpenMeteoForecast(response)).toThrow();
  });

  // Open-Meteo omits values it has no model data for rather than shortening the
  // array. Dropping the whole forecast over one of them would strand the user on
  // a stale cache for a day that is otherwise complete.
  it.each([
    ['a null probability', 'precipitation_probability_max', [null, 20]],
    ['an out-of-range probability', 'precipitation_probability_max', [101, 20]],
    ['a null weather code', 'weather_code', [null, 3]],
    ['an out-of-range weather code', 'weather_code', [512, 3]],
  ])('keeps the day and nulls the field for %s', (_label, field, values) => {
    const forecast = parseOpenMeteoForecast({
      ...validResponse(),
      daily: { ...validResponse().daily, [field]: values },
    });
    expect(forecast.daily).toHaveLength(2);
    const nulled =
      field === 'weather_code'
        ? forecast.daily[0]!.weatherCode
        : forecast.daily[0]!.precipitationProbabilityPct;
    expect(nulled).toBeNull();
    // The rest of the day survives intact, and the second day is untouched.
    expect(forecast.daily[0]).toMatchObject({ date: '2026-08-09', precipitationMm: 0.9 });
    expect(forecast.daily[1]).toMatchObject({ weatherCode: 3, precipitationProbabilityPct: 20 });
  });

  /** 05:00 to 07:00 in India. Open-Meteo names the hours in farm time, without an offset. */
  const withHours = (overrides: Record<string, unknown> = {}) => ({
    ...validResponse(),
    utc_offset_seconds: 19_800,
    hourly: {
      time: ['2026-08-09T05:00', '2026-08-09T06:00', '2026-08-09T07:00'],
      temperature_2m: [25.6, 25.4, 26.8],
    },
    ...overrides,
  });
  const hours = (time: unknown, temperature_2m: unknown) => ({ hourly: { time, temperature_2m } });

  it('reads the hourly temperatures and turns their start into an instant', () => {
    expect(parseOpenMeteoForecast(withHours()).hourly).toEqual({
      startsAt: '2026-08-08T23:30:00.000Z',
      temperaturesC: [25.6, 25.4, 26.8],
    });
  });

  // They only feed "Now". The days are complete without them.
  it.each([
    ['no hours', { hourly: undefined }],
    ['no UTC offset', { utc_offset_seconds: undefined }],
    ['an empty list', hours([], [])],
    ['hours without a temperature each', hours(['2026-08-09T05:00'], [25.6, 25.4])],
    ['a missing temperature', hours(['2026-08-09T05:00', '2026-08-09T06:00'], [25.6, null])],
    ['an impossible temperature', hours(['2026-08-09T05:00'], [99])],
    ['an unreadable start', hours(['05:00'], [25.6])],
  ])('keeps the days and leaves the hours out for %s', (_label, overrides) => {
    const forecast = parseOpenMeteoForecast(withHours(overrides));
    expect(forecast.hourly).toBeUndefined();
    expect(forecast.daily).toHaveLength(2);
  });
});

describe('normalizeCachedForecast', () => {
  it('upgrades a valid legacy cache entry with nullable new fields and a timezone', () => {
    const normalized = normalizeCachedForecast({
      latitude: 8.08,
      longitude: 77.55,
      fetched_at: '2026-08-09T00:00:00.000Z',
      daily: [
        {
          date: '2026-08-09',
          tempMaxC: 31,
          tempMinC: 24,
          precipitationMm: 3,
        },
      ],
    });
    expect(normalized).toMatchObject({ timezone: 'Asia/Kolkata' });
    expect(normalized?.daily[0]).toMatchObject({
      weatherCode: null,
      precipitationProbabilityPct: null,
    });
  });

  it('rejects corrupt cached data', () => {
    expect(
      normalizeCachedForecast({
        latitude: 8,
        longitude: 77,
        fetched_at: 'bad-date',
        daily: [],
      })
    ).toBeNull();
  });

  const cachedDay = (date: string, overrides: Record<string, unknown> = {}) => ({
    date,
    tempMaxC: 31,
    tempMinC: 24,
    precipitationMm: 3,
    weatherCode: 61,
    precipitationProbabilityPct: 70,
    windSpeedMaxKph: 12,
    ...overrides,
  });
  const cached = (daily: unknown[], overrides: Record<string, unknown> = {}) => ({
    latitude: 8.08,
    longitude: 77.55,
    timezone: 'Asia/Kolkata',
    fetched_at: '2026-08-09T00:00:00.000Z',
    daily,
    ...overrides,
  });

  it('keeps a valid entry as stored, with days sorted by date', () => {
    expect(
      normalizeCachedForecast(
        cached([cachedDay('2026-08-10'), cachedDay('2026-08-09', { precipitationMm: 0 })])
      )
    ).toEqual({
      latitude: 8.08,
      longitude: 77.55,
      timezone: 'Asia/Kolkata',
      fetched_at: '2026-08-09T00:00:00.000Z',
      daily: [cachedDay('2026-08-09', { precipitationMm: 0 }), cachedDay('2026-08-10')],
    });
  });

  it.each([
    ['a weather code above 99', { weatherCode: 100 }, 'weatherCode'],
    ['a fractional weather code', { weatherCode: 1.5 }, 'weatherCode'],
    ['a negative weather code', { weatherCode: -1 }, 'weatherCode'],
    [
      'a rain chance above 100%',
      { precipitationProbabilityPct: 101 },
      'precipitationProbabilityPct',
    ],
    [
      'a non-finite rain chance',
      { precipitationProbabilityPct: Infinity },
      'precipitationProbabilityPct',
    ],
    ['a negative wind speed', { windSpeedMaxKph: -1 }, 'windSpeedMaxKph'],
    ['a non-numeric wind speed', { windSpeedMaxKph: '12' }, 'windSpeedMaxKph'],
  ])('clears %s to null', (_label, override, field) => {
    const normalized = normalizeCachedForecast(cached([cachedDay('2026-08-09', override)]));
    expect(normalized?.daily[0]).toHaveProperty(field, null);
  });

  it('keeps optional fields on their boundaries', () => {
    const normalized = normalizeCachedForecast(
      cached([
        cachedDay('2026-08-09', {
          weatherCode: 99,
          precipitationProbabilityPct: 100,
          windSpeedMaxKph: 0,
        }),
      ])
    );
    expect(normalized?.daily[0]).toMatchObject({
      weatherCode: 99,
      precipitationProbabilityPct: 100,
      windSpeedMaxKph: 0,
    });
  });

  it.each([
    ['a bad date', { date: '2026-13-40' }],
    ['a missing max temperature', { tempMaxC: undefined }],
    ['a non-finite min temperature', { tempMinC: Number.NaN }],
    ['a string rainfall', { precipitationMm: '3' }],
    ['a max temperature above 70', { tempMaxC: 71 }],
    ['a min temperature below -100', { tempMinC: -101 }],
    ['a min above the max', { tempMinC: 32 }],
    ['negative rainfall', { precipitationMm: -1 }],
    ['rainfall above 2000mm', { precipitationMm: 2001 }],
  ])('rejects the whole forecast for %s', (_label, override) => {
    expect(
      normalizeCachedForecast(cached([cachedDay('2026-08-09'), cachedDay('2026-08-10', override)]))
    ).toBeNull();
  });

  it.each([
    ['a non-object day', cached([cachedDay('2026-08-09'), null])],
    ['duplicate dates', cached([cachedDay('2026-08-09'), cachedDay('2026-08-09')])],
    ['no days', cached([])],
    [
      'more than seven days',
      cached(
        Array.from({ length: 8 }, (_, i) => cachedDay(`2026-08-${String(i + 1).padStart(2, '0')}`))
      ),
    ],
    ['a missing latitude', cached([cachedDay('2026-08-09')], { latitude: undefined })],
    ['out-of-range coordinates', cached([cachedDay('2026-08-09')], { latitude: 91 })],
    ['a non-string fetch time', cached([cachedDay('2026-08-09')], { fetched_at: 0 })],
    ['a non-array daily list', cached([], { daily: {} })],
  ])('rejects %s', (_label, value) => {
    expect(normalizeCachedForecast(value)).toBeNull();
  });

  it.each([null, undefined, 'forecast', 42])('rejects a non-object value (%p)', (value) => {
    expect(normalizeCachedForecast(value)).toBeNull();
  });

  it('falls back to the farm timezone when the stored one is blank', () => {
    expect(
      normalizeCachedForecast(cached([cachedDay('2026-08-09')], { timezone: '  ' }))?.timezone
    ).toBe('Asia/Kolkata');
  });

  const startsAt = '2026-08-08T23:30:00.000Z';

  it('keeps the saved hourly temperatures', () => {
    const hourly = { startsAt, temperaturesC: [25.6, 25.4] };
    expect(
      normalizeCachedForecast(cached([cachedDay('2026-08-09')], { hourly }))?.hourly
    ).toEqual(hourly);
  });

  it.each([
    ['no hours, as an older version saved it', undefined],
    ['an unreadable start', { startsAt: 'soon', temperaturesC: [25] }],
    ['a temperature that is not a number', { startsAt, temperaturesC: [25, null] }],
    ['no temperatures', { startsAt, temperaturesC: [] }],
    ['a list that is not one', { startsAt, temperaturesC: '25' }],
  ])('still opens a saved forecast with %s', (_label, hourly) => {
    const forecast = normalizeCachedForecast(cached([cachedDay('2026-08-09')], { hourly }));
    expect(forecast?.daily).toHaveLength(1);
    expect(forecast?.hourly).toBeUndefined();
  });
});

describe('getWeatherForecast cache policy', () => {
  beforeEach(() => {
    invalidateAll();
    jest.restoreAllMocks();
  });

  function mockFetch(): jest.Mock {
    const mocked = jest.fn(async () => ({
      ok: true,
      json: async () => validResponse(),
    }));
    globalThis.fetch = mocked as unknown as typeof fetch;
    return mocked;
  }

  it('serves a fresh coordinate cache unless a manual refresh forces the network', async () => {
    const fetchMock = mockFetch();
    await getWeatherForecast(8.1234, 77.5678);
    await getWeatherForecast(8.1234, 77.5678);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await getWeatherForecast(8.1234, 77.5678, { force: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const requested = new URL(fetchMock.mock.calls[0]![0] as string);
    expect(requested.searchParams.get('forecast_days')).toBe('7');
    expect(requested.searchParams.get('timezone')).toBe('Asia/Kolkata');
    expect(requested.searchParams.get('daily')).toBe(
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max'
    );
  });

  it('deduplicates concurrent requests for the same coordinates', async () => {
    const fetchMock = mockFetch();
    await Promise.all([getWeatherForecast(8.2234, 77.6678), getWeatherForecast(8.2234, 77.6678)]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not collide plots that differ at four coordinate decimals', async () => {
    const fetchMock = mockFetch();
    await getWeatherForecast(8.30001, 77.7);
    await getWeatherForecast(8.30009, 77.7);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects invalid input coordinates before making a request', async () => {
    const fetchMock = mockFetch();
    await expect(getWeatherForecast(91, 77)).rejects.toThrow(RangeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  /** A forecast as the last successful fetch persisted it, `ageMs` ago. */
  const persisted = (ageMs: number) =>
    JSON.stringify({
      ...parseOpenMeteoForecast(validResponse()),
      fetched_at: new Date(Date.now() - ageMs).toISOString(),
    });

  // A cold start has nothing in memory; the persisted copy used to be read only
  // after a failed fetch, so every launch waited on Open-Meteo.
  it('serves a fresh persisted forecast on a cold start without fetching', async () => {
    const fetchMock = mockFetch();
    (safeGetItem as jest.Mock).mockResolvedValueOnce(persisted(60 * 60 * 1000));

    const forecast = await getWeatherForecast(8.5234, 77.1678);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(forecast?.daily.map((d) => d.date)).toEqual(['2026-08-09', '2026-08-10']);
    // Now in memory: the next read neither fetches nor touches storage again.
    await getWeatherForecast(8.5234, 77.1678);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fetches when the persisted forecast is stale', async () => {
    const fetchMock = mockFetch();
    (safeGetItem as jest.Mock).mockResolvedValueOnce(persisted(4 * 60 * 60 * 1000));

    await getWeatherForecast(8.6234, 77.2678);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('still reaches the network on a forced refresh with a fresh persisted copy', async () => {
    const fetchMock = mockFetch();
    (safeGetItem as jest.Mock).mockResolvedValue(persisted(60 * 1000));
    try {
      await getWeatherForecast(8.7234, 77.3678, { force: true });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      (safeGetItem as jest.Mock).mockResolvedValue(null);
    }
  });

  // The Today brief keys its plot cards off forecast identity, so re-reading an
  // unchanged forecast must not hand back a new object.
  it('hands back one instance for a cached forecast, however often it is read', async () => {
    mockFetch();
    const fetched = await getWeatherForecast(8.8234, 77.4678);
    const again = await getWeatherForecast(8.8234, 77.4678);

    expect(again).toBe(fetched);
    expect(getCachedForecast(8.8234, 77.4678)).toBe(fetched);
  });
});

describe('normalizeCachedForecast identity', () => {
  it('returns the same instance for the same cached object, and is stable on its result', () => {
    const raw = parseOpenMeteoForecast(validResponse());
    const first = normalizeCachedForecast(raw);

    expect(normalizeCachedForecast(raw)).toBe(first);
    expect(normalizeCachedForecast(first)).toBe(first);
  });

  it('still builds a fresh result for a different object with equal content', () => {
    // One parse, copied: two parses stamp `fetched_at` a few milliseconds apart.
    const parsed = parseOpenMeteoForecast(validResponse());
    const a = normalizeCachedForecast(parsed);
    const b = normalizeCachedForecast({ ...parsed });

    expect(b).not.toBe(a);
    expect(b).toEqual(a);
  });
});

// The key gained two decimals of precision, orphaning every entry a previous
// install wrote — they are never read and would never be overwritten.
describe('pruneLegacyWeatherStorage', () => {
  it('removes only coarse-key forecast entries, leaving current and unrelated keys', async () => {
    (safeGetAllKeys as jest.Mock).mockResolvedValueOnce([
      '@garden_weather:weather:8.09,77.54',
      '@garden_weather:weather:-8.1,-77.5',
      '@garden_weather:weather:8.4000,77.7000',
      '@garden_weather:weather:-8.4000,-77.7000',
      '@garden_plants',
    ]);

    await pruneLegacyWeatherStorage();

    expect(safeMultiRemove).toHaveBeenCalledWith([
      '@garden_weather:weather:8.09,77.54',
      '@garden_weather:weather:-8.1,-77.5',
    ]);
  });
});
