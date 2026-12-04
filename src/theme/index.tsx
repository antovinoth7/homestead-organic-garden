import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { darkTheme, lightTheme, Theme } from '@/theme/colors';
import { safeGetItem, safeSetItem } from '@/utils/safeStorage';
import { logStorageError } from '@/utils/errorLogging';

type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextValue {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  resolvedMode: 'light' | 'dark';
  theme: Theme;
}

export const THEME_STORAGE_KEY = '@garden_theme_mode';

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'system',
  setMode: () => undefined,
  resolvedMode: 'light',
  theme: lightTheme,
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<ThemeMode>('system');
  // Writes wait until the stored mode is read, so the default never
  // overwrites a saved choice during the first render.
  const [hydrated, setHydrated] = useState(false);
  const systemScheme = useColorScheme();
  const resolvedMode: 'light' | 'dark' =
    mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;

  useEffect(() => {
    let isMounted = true;
    const loadTheme = async (): Promise<void> => {
      try {
        const storedMode = await safeGetItem(THEME_STORAGE_KEY);
        if (!isMounted) return;
        if (storedMode === 'light' || storedMode === 'dark' || storedMode === 'system') {
          setMode(storedMode);
        }
      } catch (error) {
        logStorageError('Error loading theme preference', error as Error);
      } finally {
        if (isMounted) setHydrated(true);
      }
    };
    loadTheme();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const saveTheme = async (): Promise<void> => {
      try {
        await safeSetItem(THEME_STORAGE_KEY, mode);
      } catch (error) {
        logStorageError('Error saving theme preference', error as Error);
      }
    };
    saveTheme();
  }, [hydrated, mode]);

  const theme = resolvedMode === 'dark' ? darkTheme : lightTheme;

  const value = useMemo(
    () => ({
      mode,
      setMode,
      resolvedMode,
      theme,
    }),
    [mode, resolvedMode, theme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): Theme => {
  return useContext(ThemeContext).theme;
};

export const useThemeMode = (): {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  resolvedMode: 'light' | 'dark';
} => {
  const { mode, setMode, resolvedMode } = useContext(ThemeContext);
  return { mode, setMode, resolvedMode };
};
