/* The repository's Jest preset is Node-only, so this test stubs the native
 * boundaries and drives the provider through a probe component. */
/* eslint-disable import/first */
const mockScheme = { current: 'light' as 'light' | 'dark' };
jest.mock('react-native', () => ({
  useColorScheme: () => mockScheme.current,
}));

const mockStore = new Map<string, string>();
jest.mock('@/utils/safeStorage', () => ({
  safeGetItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  safeSetItem: jest.fn(async (key: string, value: string) => {
    mockStore.set(key, value);
  }),
}));
jest.mock('@/utils/errorLogging', () => ({ logStorageError: jest.fn() }));

import React from 'react';
import { THEME_STORAGE_KEY, ThemeProvider, useTheme, useThemeMode } from '@/theme';
import { darkTheme, lightTheme } from '@/theme/colors';
import type { Theme } from '@/theme/colors';
import { safeSetItem } from '@/utils/safeStorage';

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => { unmount: () => void };
  act: (callback: () => void | Promise<void>) => Promise<void>;
};

interface Snapshot {
  theme: Theme;
  mode: 'light' | 'dark' | 'system';
  setMode: (mode: 'light' | 'dark' | 'system') => void;
}

let latest: Snapshot;

function Probe(): null {
  const theme = useTheme();
  const { mode, setMode } = useThemeMode();
  React.useEffect(() => {
    latest = { theme, mode, setMode };
  });
  return null;
}

async function mount(): Promise<{ unmount: () => void }> {
  let tree!: { unmount: () => void };
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
  });
  return tree;
}

describe('ThemeProvider mode', () => {
  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockStore.clear();
    mockScheme.current = 'light';
  });

  it('follows the light system scheme when nothing is stored', async () => {
    const tree = await mount();
    expect(latest.mode).toBe('system');
    expect(latest.theme).toBe(lightTheme);
    tree.unmount();
  });

  it('follows the dark system scheme', async () => {
    mockScheme.current = 'dark';
    const tree = await mount();
    expect(latest.theme).toBe(darkTheme);
    tree.unmount();
  });

  it('restores a stored mode over the system scheme', async () => {
    mockStore.set(THEME_STORAGE_KEY, 'dark');
    const tree = await mount();
    expect(latest.mode).toBe('dark');
    expect(latest.theme).toBe(darkTheme);
    tree.unmount();
  });

  it('ignores an unknown stored mode', async () => {
    mockStore.set(THEME_STORAGE_KEY, 'sepia');
    const tree = await mount();
    expect(latest.mode).toBe('system');
    expect(latest.theme).toBe(lightTheme);
    tree.unmount();
  });

  it('applies and persists a new mode at once', async () => {
    const tree = await mount();
    await TestRenderer.act(async () => {
      latest.setMode('dark');
    });
    expect(latest.theme).toBe(darkTheme);
    expect(mockStore.get(THEME_STORAGE_KEY)).toBe('dark');
    tree.unmount();
  });

  it('does not overwrite a stored mode with the default before it loads', async () => {
    mockStore.set(THEME_STORAGE_KEY, 'light');
    mockScheme.current = 'dark';
    const tree = await mount();
    expect(safeSetItem).not.toHaveBeenCalledWith(THEME_STORAGE_KEY, 'system');
    expect(mockStore.get(THEME_STORAGE_KEY)).toBe('light');
    expect(latest.theme).toBe(lightTheme);
    tree.unmount();
  });
});
