/* Node-only Jest preset: focus and foreground are stood in for by calling the
 * callback the hook hands to `useOnReturn`. */
/* eslint-disable import/first */
let mockReturn: () => void;
jest.mock('@/hooks/useOnReturn', () => ({
  useOnReturn: (callback: () => void) => {
    mockReturn = callback;
  },
}));

import React from 'react';
import { advanceFarmDay, useFarmDay } from '@/hooks/useFarmDay';

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => { unmount: () => void };
  act: (callback: () => void | Promise<void>) => Promise<void>;
};

let latest: Date;

function Probe(): null {
  const value = useFarmDay();
  // Captured in an effect rather than during render (react-hooks/globals).
  React.useEffect(() => {
    latest = value;
  });
  return null;
}

const comeBackAt = async (iso: string): Promise<void> => {
  jest.setSystemTime(new Date(iso));
  await TestRenderer.act(async () => mockReturn());
};

describe('advanceFarmDay', () => {
  // The farm's day, not the phone's. The two pairs below straddle midnight in
  // one place and not the other, so a device-local comparison fails one of them
  // whichever time zone the tests run in.
  it('moves on when the day changes in India, though it has not in Singapore', () => {
    const lateEvening = new Date('2026-08-19T16:30:00.000Z'); // 22:00 IST, 00:30 SGT on the 20th
    const morning = new Date('2026-08-20T00:30:00.000Z'); // 06:00 IST, 08:30 SGT on the 20th
    expect(advanceFarmDay(lateEvening, morning)).toBe(morning);
  });

  it('stays when the day changes in London, though it has not in India', () => {
    const earlier = new Date('2026-08-19T23:00:00.000Z'); // 04:30 IST on the 20th
    const later = new Date('2026-08-20T01:00:00.000Z'); // 06:30 IST on the 20th
    expect(advanceFarmDay(earlier, later)).toBe(earlier);
  });
});

describe('useFarmDay', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterAll(() => consoleErrorSpy.mockRestore());

  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-08-19T03:00:00.000Z')); // 8:30 AM IST
    await TestRenderer.act(async () => {
      TestRenderer.create(<Probe />);
    });
  });

  afterEach(() => jest.useRealTimers());

  it('is the same object for the rest of the day', async () => {
    const morning = latest;
    await comeBackAt('2026-08-19T15:00:00.000Z'); // 8:30 PM IST
    expect(latest).toBe(morning);
  });

  it('is the new day when the screen comes back the next morning', async () => {
    await comeBackAt('2026-08-20T01:00:00.000Z'); // 6:30 AM IST
    expect(latest.toISOString()).toBe('2026-08-20T01:00:00.000Z');
  });
});
