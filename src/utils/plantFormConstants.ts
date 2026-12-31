/**
 * Constants and pure helpers shared between PlantAddForm, PlantEditForm,
 * and usePlantFormState.
 *
 * Category, health and growth-stage labels live in plantLabels.ts
 * (CATEGORY_OPTIONS / HEALTH_STATUS_LABELS / GROWTH_STAGE_LABELS).
 */

export const NOTES_MAX_LENGTH = 500;

export const sanitizeNumberText = (value: string): string => value.replace(/[^0-9]/g, '');

export type FormSectionKey =
  | 'basic'
  | 'location'
  | 'care'
  | 'health'
  | 'harvest'
  | 'coconut'
  | 'notesHistory'
  | 'pestDisease';

/** Intervals a grower thinks of by the year rather than in days. */
export const YEARLY_FREQUENCY_LABELS: Readonly<Record<number, string>> = {
  365: 'Once a year',
  180: 'Twice a year',
};

export const getFrequencyLabel = (days: string): string => {
  const n = parseInt(days, 10);
  if (isNaN(n) || n < 1) return '';
  if (n === 1) return 'Daily';
  if (n === 7) return 'Weekly';
  if (n === 14) return 'Fortnightly';
  if (n === 30) return 'Monthly';
  return YEARLY_FREQUENCY_LABELS[n] ?? `Every ${n} days`;
};

export const adjustFrequency = (
  current: string,
  delta: number,
  setter: (value: string) => void
): void => {
  const n = parseInt(current, 10);
  const next = Math.max(1, (isNaN(n) ? 0 : n) + delta);
  setter(next.toString());
};
