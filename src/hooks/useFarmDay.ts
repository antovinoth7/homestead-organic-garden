import { useCallback, useState } from 'react';
import { useOnReturn } from '@/hooks/useOnReturn';
import { farmDateKey } from '@/utils/farmDate';

/**
 * `prev` until the farm's calendar day has changed, then `now`. The farm's day
 * rather than the phone's, so a phone set to another time zone still moves on
 * when the farm does.
 */
export function advanceFarmDay(prev: Date, now: Date): Date {
  return farmDateKey(prev) === farmDateKey(now) ? prev : now;
}

/**
 * A moment in the farm's current day: the same `Date` object until that day is
 * over, checked each time the screen comes back.
 *
 * For anything derived from "today" in a memo. A memo that calls `new Date()`
 * itself only runs again when its data changes, so on a tab left open overnight
 * it goes on answering for yesterday. Taking the day as an input fixes that, and
 * within one day nothing is derived twice.
 */
export function useFarmDay(): Date {
  const [day, setDay] = useState(() => new Date());
  const checkDay = useCallback(() => setDay((prev) => advanceFarmDay(prev, new Date())), []);
  useOnReturn(checkDay);
  return day;
}
