/* The repository's Jest preset is Node-only, so this test stubs the service
 * boundary and drives the hook through a probe component. */
/* eslint-disable import/first */
const WEATHER_FRESH_MS = 3 * 60 * 60 * 1000;
jest.mock('@/services/weather', () => ({
  getCachedForecast: jest.fn(),
  getStoredForecast: jest.fn(async () => null),
  getWeatherForecast: jest.fn(),
  isForecastFresh: (forecast: { fetched_at: string } | null, now: number = Date.now()) =>
    forecast !== null && now - new Date(forecast.fetched_at).getTime() < WEATHER_FRESH_MS,
}));
jest.mock('@/utils/errorLogging', () => ({
  logError: jest.fn(),
}));

import React from 'react';
import { useWeatherByPlot } from '@/hooks/useWeatherByPlot';
import type { UseWeatherByPlotResult } from '@/hooks/useWeatherByPlot';
import type { WeatherPlot } from '@/hooks/useWeatherLocations';
import { getCachedForecast, getStoredForecast, getWeatherForecast } from '@/services/weather';
import type { WeatherForecast } from '@/types/database.types';

interface TestTree {
  unmount: () => void;
  update: (element: React.ReactElement) => void;
}

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => TestTree;
  act: (callback: () => void | Promise<void>) => Promise<void>;
};

const mockCached = getCachedForecast as jest.Mock;
const mockFetch = getWeatherForecast as jest.Mock;
const mockStored = getStoredForecast as jest.Mock;

let latest: UseWeatherByPlotResult;
let renders = 0;

function Probe({ plots }: { plots: WeatherPlot[] }): null {
  const value = useWeatherByPlot(plots);
  // Captured in an effect rather than during render (react-hooks/globals).
  React.useEffect(() => {
    latest = value;
    renders += 1;
  });
  return null;
}

async function mount(plots: WeatherPlot[]): Promise<TestTree> {
  let tree!: TestTree;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(<Probe plots={plots} />);
  });
  return tree;
}

function forecast(ageMs: number): WeatherForecast {
  return {
    latitude: 8.08,
    longitude: 77.53,
    timezone: 'Asia/Kolkata',
    daily: [],
    fetched_at: new Date(Date.now() - ageMs).toISOString(),
  };
}

const HOME: WeatherPlot = { name: 'Home', lat: 8.08, lng: 77.53, source: 'plot' };
const RIVER: WeatherPlot = { name: 'River', lat: 8.2, lng: 77.4, source: 'plot' };

describe('useWeatherByPlot', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterAll(() => consoleErrorSpy.mockRestore());

  beforeEach(() => {
    jest.clearAllMocks();
    renders = 0;
  });

  it('keeps one refresh identity when the plot list changes', async () => {
    const fresh = forecast(60_000);
    mockCached.mockReturnValue(fresh);
    mockFetch.mockResolvedValue(fresh);

    const tree = await mount([]);
    const first = latest.refresh;
    await TestRenderer.act(async () => tree.update(<Probe plots={[HOME]} />));

    expect(latest.refresh).toBe(first);
    tree.unmount();
  });

  it('refetches when the plots change, for the new plots', async () => {
    const fresh = forecast(60_000);
    mockCached.mockReturnValue(null);
    mockFetch.mockResolvedValue(fresh);

    const tree = await mount([HOME]);
    expect(mockFetch).toHaveBeenLastCalledWith(HOME.lat, HOME.lng, { force: undefined });

    await TestRenderer.act(async () => tree.update(<Probe plots={[HOME, RIVER]} />));
    expect(mockFetch).toHaveBeenCalledWith(RIVER.lat, RIVER.lng, { force: undefined });
    expect(latest.byPlotName.get('River')).toBe(fresh);
    tree.unmount();
  });

  // Every Today focus calls refresh. With the forecasts fresh in memory it used
  // to flip loading and build a new map anyway, rebuilding every plot card.
  it('changes no state on a refresh that finds every forecast fresh', async () => {
    const fresh = forecast(60_000);
    mockCached.mockReturnValue(fresh);
    mockFetch.mockResolvedValue(fresh);

    const tree = await mount([HOME]);
    const settled = renders;
    const map = latest.byPlotName;

    await TestRenderer.act(async () => {
      await latest.refresh();
    });

    expect(renders).toBe(settled);
    expect(latest.byPlotName).toBe(map);
    expect(latest.loading).toBe(false);
    tree.unmount();
  });

  it('shows loading while a stale forecast is fetched, then clears it', async () => {
    const stale = forecast(4 * 60 * 60 * 1000);
    const fresh = forecast(0);
    mockCached.mockReturnValue(stale);
    let resolveFetch!: (value: WeatherForecast) => void;
    mockFetch.mockReturnValue(new Promise<WeatherForecast>((resolve) => (resolveFetch = resolve)));

    const tree = await mount([HOME]);
    expect(latest.loading).toBe(true);

    await TestRenderer.act(async () => resolveFetch(fresh));
    expect(latest.loading).toBe(false);
    expect(latest.byPlotName.get('Home')).toBe(fresh);
    tree.unmount();
  });

  // A cold start used to show nothing until the network answered — on a
  // stalled link, a whole timeout — although a saved copy was on the device.
  it('paints the saved copy on a cold start while the network is asked', async () => {
    const stale = forecast(30 * 60 * 60 * 1000);
    const fresh = forecast(0);
    mockCached.mockReturnValue(null);
    mockStored.mockResolvedValue(stale);
    let resolveFetch!: (value: WeatherForecast) => void;
    mockFetch.mockReturnValue(new Promise<WeatherForecast>((resolve) => (resolveFetch = resolve)));

    const tree = await mount([HOME]);
    expect(mockStored).toHaveBeenCalledWith(HOME.lat, HOME.lng);
    expect(latest.byPlotName.get('Home')).toBe(stale);
    expect(latest.loading).toBe(true);

    await TestRenderer.act(async () => resolveFetch(fresh));
    expect(latest.byPlotName.get('Home')).toBe(fresh);
    expect(latest.loading).toBe(false);
    tree.unmount();
    mockStored.mockResolvedValue(null);
  });

  it('does not read the device copy when memory already holds one', async () => {
    const fresh = forecast(60_000);
    mockCached.mockReturnValue(fresh);
    mockFetch.mockResolvedValue(fresh);

    const tree = await mount([HOME]);
    expect(mockStored).not.toHaveBeenCalled();
    tree.unmount();
  });

  it('flips loading for a forced refresh even when the cache is fresh', async () => {
    const fresh = forecast(60_000);
    mockCached.mockReturnValue(fresh);
    mockFetch.mockResolvedValue(fresh);
    const tree = await mount([HOME]);

    mockFetch.mockReturnValue(new Promise<WeatherForecast>(() => undefined));
    await TestRenderer.act(async () => {
      void latest.refresh({ force: true });
    });

    expect(latest.loading).toBe(true);
    expect(mockFetch).toHaveBeenLastCalledWith(HOME.lat, HOME.lng, { force: true });
    tree.unmount();
  });
});
