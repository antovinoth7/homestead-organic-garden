import React from 'react';
import type { WeatherForecast } from '@/types/database.types';
import { useOldForecasts } from '@/hooks/useOldForecasts';
import { makeWeatherForecast } from '../fixtures/today.fixtures';

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => { update: (element: React.ReactElement) => void };
  act: (callback: () => void | Promise<void>) => Promise<void>;
};

const HOUR_MS = 60 * 60 * 1000;

const forecastsFrom = (fetchedAt: string): ReadonlyMap<string, WeatherForecast | null> =>
  new Map([
    ['North Plot', makeWeatherForecast([], { fetched_at: fetchedAt })],
    ['River Plot', null],
  ]);

// The phone was last online at 8 AM IST yesterday.
const YESTERDAY = forecastsFrom('2026-08-18T02:30:00.000Z');

let latest: ReadonlySet<string>;

interface ProbeProps {
  forecasts: ReadonlyMap<string, WeatherForecast | null>;
  active: boolean;
}

function Probe({ forecasts, active }: ProbeProps): null {
  const value = useOldForecasts(forecasts, active);
  // Captured in an effect rather than during render (react-hooks/globals).
  React.useEffect(() => {
    latest = value;
  });
  return null;
}

describe('useOldForecasts', () => {
  let consoleErrorSpy: jest.SpyInstance;
  let rendered: { update: (element: React.ReactElement) => void };

  const show = (forecasts: ProbeProps['forecasts'], active = true): Promise<void> =>
    TestRenderer.act(async () => rendered.update(<Probe forecasts={forecasts} active={active} />));
  const pass = (hours: number): Promise<void> =>
    TestRenderer.act(async () => jest.advanceTimersByTime(hours * HOUR_MS));

  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterAll(() => consoleErrorSpy.mockRestore());

  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-08-19T00:30:00.000Z')); // 6 AM IST, 22 hours on
    await TestRenderer.act(async () => {
      rendered = TestRenderer.create(<Probe forecasts={YESTERDAY} active />);
    });
  });

  afterEach(() => jest.useRealTimers());

  it('notices a forecast turn a day old while the tab stays open', async () => {
    await pass(1.5);
    expect([...latest]).toEqual([]);
    await pass(1);
    expect([...latest]).toEqual(['North Plot']);
  });

  it('notices on the way back to a tab that was left', async () => {
    await show(YESTERDAY, false);
    await pass(14);
    expect([...latest]).toEqual([]);
    await show(YESTERDAY);
    expect([...latest]).toEqual(['North Plot']);
  });

  it('lets the plot go once a newer forecast is in', async () => {
    await pass(14);
    await show(forecastsFrom('2026-08-19T14:30:00.000Z'));
    expect([...latest]).toEqual([]);
  });

  // The Care Plan rebuilds its list from this, so neither the clock nor a render
  // of its own may hand it a new set.
  it('is the same set while the answer is unchanged', async () => {
    const before = latest;
    await pass(1);
    await show(YESTERDAY);
    expect(latest).toBe(before);
  });
});
