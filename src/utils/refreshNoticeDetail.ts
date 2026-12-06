/**
 * Refresh notice detail — the second line of the Today screen's
 * "Couldn't refresh" notice: how old the data on screen is.
 *
 * Farm time, like every other date the app prints. The time alone while the
 * data is from today; once the day has turned, the date as well, because
 * "9:42 am" read the next morning means the wrong morning.
 *
 * Pure — no React Native — so it is directly unit-testable.
 */

import { FARM_DEFAULT_LOCALE, FARM_TIME_ZONE, farmDateKey } from '@/utils/farmDate';

/**
 * @param lastSyncedAt When Today last loaded from the network, or `null` when it
 *   has not this session — the data on screen is then whatever was saved.
 */
export function refreshNoticeDetail(lastSyncedAt: number | null, now: number): string {
  if (lastSyncedAt === null) return 'Showing saved data';

  const synced = new Date(lastSyncedAt);
  const sameDay = farmDateKey(synced) === farmDateKey(new Date(now));
  const when = sameDay
    ? synced.toLocaleTimeString(FARM_DEFAULT_LOCALE, {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: FARM_TIME_ZONE,
      })
    : synced.toLocaleString(FARM_DEFAULT_LOCALE, {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: FARM_TIME_ZONE,
      });
  return `Showing data from ${when}`;
}
