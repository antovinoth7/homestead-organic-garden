/* The repository's Jest preset is Node-only, so this test stands in for the
 * navigator and for AppState, and drives the hook through a probe component. */
/* eslint-disable import/first */
type AppStateHandler = (state: string) => void;
const mockHandlers = new Set<AppStateHandler>();
jest.mock('react-native', () => ({
  AppState: {
    addEventListener: (_event: string, handler: AppStateHandler) => {
      mockHandlers.add(handler);
      return { remove: () => mockHandlers.delete(handler) };
    },
  },
}));
/** The latest focus effect. Calling it focuses the screen; its result blurs it. */
let mockFocus: () => (() => void) | undefined;
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => (() => void) | undefined) => {
    mockFocus = effect;
  },
}));

import React from 'react';
import { useOnReturn } from '@/hooks/useOnReturn';

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => { unmount: () => void };
  act: (callback: () => void | Promise<void>) => Promise<void>;
};

function Probe({ callback }: { callback: () => void }): null {
  useOnReturn(callback);
  return null;
}

const appBecomes = (state: string): void => mockHandlers.forEach((handler) => handler(state));

describe('useOnReturn', () => {
  let consoleErrorSpy: jest.SpyInstance;
  let callback: jest.Mock;

  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterAll(() => consoleErrorSpy.mockRestore());

  beforeEach(async () => {
    mockHandlers.clear();
    callback = jest.fn();
    await TestRenderer.act(async () => {
      TestRenderer.create(<Probe callback={callback} />);
    });
  });

  it('runs when the screen gains focus', () => {
    mockFocus();
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('runs when the app comes back while the screen is showing, not when it leaves', () => {
    mockFocus();
    callback.mockClear();

    appBecomes('background');
    expect(callback).not.toHaveBeenCalled();

    appBecomes('active');
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('does not run for a screen the user has left', () => {
    const blur = mockFocus();
    callback.mockClear();
    blur?.();

    appBecomes('active');
    expect(callback).not.toHaveBeenCalled();
  });
});
