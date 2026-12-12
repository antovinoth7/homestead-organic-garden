/**
 * Season helpers parameterized by agro-climatic zone.
 *
 * All functions accept an optional `zone` argument. When omitted they
 * default to the Kanyakumari / High Rainfall zone so every existing
 * call site continues to work without changes.
 */

import { SpaceType } from '@/types/database.types';
import { AgroClimaticZone, DEFAULT_ZONE, getActiveZone } from '@/config/zones';
import { farmToday } from '@/utils/farmDate';

export function getCurrentSeason(date?: Date, zone?: AgroClimaticZone): string {
  const z = zone ?? DEFAULT_ZONE;
  const month = (date ?? new Date()).getMonth() + 1;

  for (const season of z.seasons) {
    if (season.startMonth <= season.endMonth) {
      if (month >= season.startMonth && month <= season.endMonth) {
        return season.id;
      }
    } else {
      if (month >= season.startMonth || month <= season.endMonth) {
        return season.id;
      }
    }
  }

  return z.seasons[0]?.id ?? 'unknown';
}

export function getSeasonLabel(date?: Date, zone?: AgroClimaticZone): string {
  const z = zone ?? DEFAULT_ZONE;
  const seasonId = getCurrentSeason(date, z);
  const season = z.seasons.find((s) => s.id === seasonId);
  return season?.label ?? seasonId;
}

/**
 * Drops the month-range parenthetical from a season label
 * ("SW Monsoon (Jun–Sep)" → "SW Monsoon"). Used where the month name is
 * already on screen next to it, so the range would just be noise.
 */
export function shortenSeasonLabel(label: string): string {
  return label.replace(/\s*\([^)]*\)\s*$/, '');
}

/**
 * Watering interval scaling for the plant's space type in the current season.
 *
 * Unlike the season functions above — TN zones all share the IMD season
 * boundaries, so their answers don't depend on the zone — the multipliers are
 * genuinely zone-specific: semi-arid Coimbatore must not be watered on
 * high-rainfall Kanyakumari's cadence. So when no zone is passed this falls back
 * to the farm's resolved zone before the legacy default, which now only applies
 * to a farm whose district was never set.
 *
 * `date` selects the season to read. Callers that ask about a plant's existing
 * schedule must pass the date that schedule was set on, not today — evaluating
 * "now" is what made every plant flip overdue at a season boundary.
 *
 * `date` is an instant (a completion time, a stored ISO stamp), so its season
 * is read on the farm's calendar, not the device's. Due dates are farm date
 * keys; a phone set to another timezone used to pick the neighbouring season
 * for a watering done in the hours either side of midnight on a boundary day,
 * and then stretch the next due date by the wrong multiplier.
 */
export function getWateringFrequencyMultiplier(
  spaceType: SpaceType,
  zone?: AgroClimaticZone,
  date?: Date
): number {
  const z = zone ?? getActiveZone() ?? DEFAULT_ZONE;
  const seasonId = getCurrentSeason(farmToday(date ?? new Date()), z);
  const multipliers = z.wateringMultipliers[seasonId];
  if (!multipliers) return 1.0;
  return multipliers[spaceType] ?? 1.0;
}
