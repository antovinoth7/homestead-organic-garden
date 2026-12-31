import type { MonthSpan } from '@/config/longCropCalendar';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** The name of a calendar month, 1 to 12. */
export const monthName = (month: number): string => MONTHS[month - 1] ?? '';

/** "June–July and September–October": how a crop's page writes its season. */
export function monthSpansText(spans: readonly MonthSpan[]): string {
  return spans
    .map(([start, end]) =>
      start === end ? monthName(start) : `${monthName(start)}–${monthName(end)}`
    )
    .join(' and ');
}
