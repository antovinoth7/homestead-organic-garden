import { useCallback } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

/**
 * Runs `callback` when the screen gains focus, and again each time the app
 * comes back to the foreground while that screen is showing.
 *
 * Tab screens stay mounted for the life of the process, so a mount effect runs
 * once and never again, and returning to the app is not a focus event. Anything
 * that goes out of date with the clock needs both.
 *
 * `callback` must be stable, or it runs again on every render.
 */
export function useOnReturn(callback: () => void): void {
  useFocusEffect(
    useCallback(() => {
      callback();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') callback();
      });
      return () => subscription.remove();
    }, [callback])
  );
}
