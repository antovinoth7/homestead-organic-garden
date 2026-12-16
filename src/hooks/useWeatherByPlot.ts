/** Fetch and cache forecasts for multiple named plots in one state commit. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WeatherForecast } from '@/types/database.types';
import {
  getCachedForecast,
  getStoredForecast,
  getWeatherForecast,
  isForecastFresh,
} from '@/services/weather';
import type { WeatherPlot } from '@/hooks/useWeatherLocations';
import { logError } from '@/utils/errorLogging';

export interface WeatherRefreshOptions {
  force?: boolean;
  /** Omit to refresh every plot. */
  plotName?: string;
}

export interface UseWeatherByPlotResult {
  byPlotName: ReadonlyMap<string, WeatherForecast | null>;
  loading: boolean;
  /** Keeps one identity for the life of the hook — safe in effect deps. */
  refresh: (options?: WeatherRefreshOptions) => Promise<void>;
}

function seedFromCache(plots: WeatherPlot[]): Map<string, WeatherForecast | null> {
  const seeded = new Map<string, WeatherForecast | null>();
  for (const plot of plots) seeded.set(plot.name, getCachedForecast(plot.lat, plot.lng));
  return seeded;
}

/** Same plots, each holding the very same forecast object. */
function sameForecasts(
  a: ReadonlyMap<string, WeatherForecast | null>,
  b: ReadonlyMap<string, WeatherForecast | null>
): boolean {
  if (a.size !== b.size) return false;
  for (const [name, forecast] of a) {
    if (!b.has(name) || b.get(name) !== forecast) return false;
  }
  return true;
}

export function useWeatherByPlot(plots: WeatherPlot[]): UseWeatherByPlotResult {
  const plotsKey = useMemo(
    () => plots.map((plot) => `${plot.name}:${plot.lat},${plot.lng}`).join('|'),
    [plots]
  );
  const [byPlotName, setByPlotName] = useState<Map<string, WeatherForecast | null>>(() =>
    seedFromCache(plots)
  );
  const [loading, setLoading] = useState(plots.length > 0);
  const generationRef = useRef(0);

  // Read by `refresh` when it runs instead of captured, so `refresh` keeps one
  // identity. It used to change whenever the plot list resolved, and callers
  // keep it in their own callbacks — the Today brief's reload sits in a focus
  // effect, which re-ran on the new identity: a whole extra load of the brief
  // on every cold start. Synced before the refetch effect below runs.
  const plotsRef = useRef(plots);
  useEffect(() => {
    plotsRef.current = plots;
  }, [plots]);

  const refresh = useCallback(async (options: WeatherRefreshOptions = {}) => {
    const current = plotsRef.current;
    const targets = options.plotName
      ? current.filter((plot) => plot.name === options.plotName)
      : current;
    if (targets.length === 0) {
      if (!options.plotName)
        setByPlotName((previous) => (previous.size === 0 ? previous : new Map()));
      setLoading(false);
      return;
    }

    // Forecasts still fresh in memory answer at once. Flipping `loading` for
    // them anyway made every Today focus rebuild every plot card twice.
    const now = Date.now();
    const fetching =
      options.force === true ||
      targets.some((plot) => !isForecastFresh(getCachedForecast(plot.lat, plot.lng), now));

    const generation = ++generationRef.current;
    if (fetching) setLoading(true);

    // A cold start has nothing in memory. Paint the copies saved on the device
    // first, however old — the overlay marks them stale — rather than leave the
    // cards blank for as long as the network takes, which on a stalled rural
    // link is a whole timeout.
    const missing = targets.filter((plot) => getCachedForecast(plot.lat, plot.lng) === null);
    if (missing.length > 0) {
      const stored = await Promise.all(
        missing.map((plot) => getStoredForecast(plot.lat, plot.lng).catch(() => null))
      );
      if (generation !== generationRef.current) return;
      if (stored.some((forecast) => forecast !== null)) {
        setByPlotName((previous) => {
          const next = new Map(previous);
          missing.forEach((plot, index) => {
            const forecast = stored[index];
            if (forecast && !previous.get(plot.name)) next.set(plot.name, forecast);
          });
          return sameForecasts(previous, next) ? previous : next;
        });
      }
    }

    const results = await Promise.all(
      targets.map((plot) =>
        getWeatherForecast(plot.lat, plot.lng, { force: options.force }).catch((err: unknown) => {
          logError('network', `useWeatherByPlot: ${plot.name} forecast failed`, err as Error);
          return null;
        })
      )
    );
    if (generation !== generationRef.current) return;
    setByPlotName((previous) => {
      const next = options.plotName ? new Map(previous) : new Map<string, WeatherForecast | null>();
      targets.forEach((plot, index) => {
        next.set(plot.name, results[index] ?? previous.get(plot.name) ?? null);
      });
      // Unchanged forecasts keep their identity (see `normalizeCachedForecast`),
      // so an unchanged refresh keeps the map and renders nothing.
      return sameForecasts(previous, next) ? previous : next;
    });
    setLoading(false);
  }, []);

  // Refetch whenever the set of plots, or where they are, changes.
  useEffect(() => {
    void refresh();
    return () => {
      generationRef.current += 1;
    };
  }, [plotsKey, refresh]);

  return { byPlotName, loading, refresh };
}
