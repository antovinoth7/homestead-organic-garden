/**
 * useWeatherLocations — resolves the set of plots the Today screen and the Care
 * Plan show a forecast for. Each plot gets coordinates via `resolveWeatherCoords` (plot GPS
 * → farm district → Kanyakumari default). With no plots configured it emits a
 * single fallback plot named after the district.
 *
 * The plots are built from the locally stored location config first, then
 * rebuilt from the server's copy. `getLocationConfig` goes to Firestore whenever
 * its in-memory copy has lapsed — always, on a cold start — and every forecast
 * request waited on that round trip before it could even begin.
 *
 * Both tabs stay mounted while the plots are edited in My Farm, so the stored
 * copy is read again each time the screen comes back.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { FarmConfig, LocationConfig } from '@/types/database.types';
import { getLocationConfig, getStoredLocationConfig } from '@/services/locations';
import { getFarmConfig } from '@/services/farmCapacity';
import { resolveWeatherCoords } from '@/services/weather';
import { useOnReturn } from '@/hooks/useOnReturn';
import { logger } from '@/utils/logger';

export interface WeatherPlot {
  name: string;
  lat: number;
  lng: number;
  source: 'plot' | 'district' | 'default';
}

export interface UseWeatherLocationsResult {
  plots: WeatherPlot[];
  loading: boolean;
}

function buildWeatherPlots(locationConfig: LocationConfig, farmConfig: FarmConfig): WeatherPlot[] {
  const district = farmConfig.district;
  const profiles = locationConfig.parentLocationProfiles ?? {};
  const parents = locationConfig.parentLocations ?? [];

  return parents.length > 0
    ? parents.map((name) => ({ name, ...resolveWeatherCoords(profiles[name], district) }))
    : [{ name: district ?? 'My Farm', ...resolveWeatherCoords(undefined, district) }];
}

const samePlot = (a: WeatherPlot, b: WeatherPlot): boolean =>
  a.name === b.name && a.lat === b.lat && a.lng === b.lng && a.source === b.source;

/** `next`, or `prev` itself when it holds the same plots — consumers memo on it. */
function keepIfSame(prev: WeatherPlot[], next: WeatherPlot[]): WeatherPlot[] {
  return prev.length === next.length && prev.every((plot, i) => samePlot(plot, next[i]!))
    ? prev
    : next;
}

export function useWeatherLocations(): UseWeatherLocationsResult {
  const [plots, setPlots] = useState<WeatherPlot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const [storedLocations, farmConfig] = await Promise.all([
          getStoredLocationConfig(),
          getFarmConfig(),
        ]);
        if (!mounted) return;
        setPlots((prev) => keepIfSame(prev, buildWeatherPlots(storedLocations, farmConfig)));
        setLoading(false);

        const locationConfig = await getLocationConfig();
        if (!mounted) return;
        setPlots((prev) => keepIfSame(prev, buildWeatherPlots(locationConfig, farmConfig)));
      } catch {
        if (mounted) {
          setPlots((prev) =>
            prev.length > 0
              ? prev
              : [{ name: 'My Farm', ...resolveWeatherCoords(undefined, undefined) }]
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // The device copy only: an edit is there the moment it is saved, so this needs
  // no network. The first focus is the mount, which the effect above loads for.
  const hasFocusedRef = useRef(false);
  const rereadPlots = useCallback(() => {
    if (!hasFocusedRef.current) {
      hasFocusedRef.current = true;
      return;
    }
    Promise.all([getStoredLocationConfig(), getFarmConfig()])
      .then(([storedLocations, farmConfig]) =>
        setPlots((prev) => keepIfSame(prev, buildWeatherPlots(storedLocations, farmConfig)))
      )
      .catch((error: unknown) =>
        logger.warn('useWeatherLocations: could not re-read the plots', error as Error)
      );
  }, []);
  useOnReturn(rereadPlots);

  return { plots, loading };
}
