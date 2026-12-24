import { useCallback, useMemo } from 'react';
import { useMinuteValue } from '@/hooks/useMinuteValue';
import type { WeatherForecast } from '@/types/database.types';
import { isForecastTooOldToMove } from '@/utils/plotRainMove';

/**
 * The plots whose forecast has grown too old to move a watering on.
 *
 * Read off the clock while `active`, not off `useFarmDay`: that stands still
 * until the day ends, so on a phone offline since yesterday it would still call
 * a forecast 22 hours old in the evening, when it is 36.
 */
export function useOldForecasts(
  byPlotName: ReadonlyMap<string, WeatherForecast | null>,
  active: boolean
): ReadonlySet<string> {
  // One string, so the clock re-renders the screen only when the answer changes.
  const findOld = useCallback(
    (now: Date): string =>
      [...byPlotName]
        .filter(([, forecast]) => forecast !== null && isForecastTooOldToMove(forecast, now))
        .map(([plotName]) => plotName)
        .join('\n'),
    [byPlotName]
  );
  const oldNames = useMinuteValue(active, findOld);
  return useMemo(() => new Set(oldNames === '' ? [] : oldNames.split('\n')), [oldNames]);
}
