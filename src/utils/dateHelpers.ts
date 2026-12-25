/**
 * Date Helper Utilities
 *
 * Provides a minimal, timezone-safe helper used in the UI.
 */

import { calendarDateKey, calendarMonthsBetweenKeys, farmDateKey } from '@/utils/farmDate';
import { logger } from './logger';

/**
 * Convert a Firestore Timestamp (or already-converted string) to an ISO string.
 * Handles both `Timestamp` objects and plain string values safely.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Firestore document field type is untyped
export const convertTimestamp = (value: any): string | undefined => {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  if (typeof value?.toDate === 'function') {
    return value.toDate().toISOString();
  }
  return undefined;
};

/**
 * Format a Date to a local YYYY-MM-DD string without UTC shift.
 */
export const toLocalDateString = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/**
 * Format a YYYY-MM-DD string to a display format like "Mar 21, 2026".
 * Uses noon to avoid timezone shifts when parsing.
 */
export const formatDateDisplay = (dateStr: string): string => {
  const date = new Date(dateStr + 'T12:00:00');
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

/**
 * Format an ISO timestamp or YYYY-MM-DD string to "Mar 27, 2026".
 * Handles full ISO strings (e.g. "2026-03-27T21:33:21.387Z") directly.
 */
export const formatTimestampDisplay = (dateStr: string): string => {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

/**
 * Calculate age in years from a date (for trees)
 * @param dateValue - Planting date
 * @returns Age in years, or null if invalid
 */
export const getYearsOld = (dateValue: string | Date | null): number | null => {
  if (!dateValue) return null;

  try {
    const plantedKey =
      typeof dateValue === 'string' ? farmDateKey(dateValue) : calendarDateKey(dateValue);
    const todayKey = farmDateKey(new Date());
    const months = plantedKey && todayKey ? calendarMonthsBetweenKeys(plantedKey, todayKey) : null;

    return months !== null && months >= 0 ? Math.floor(months / 12) : null;
  } catch (error) {
    logger.warn('Error calculating age', error as Error);
    return null;
  }
};
