import { LONG_CROP_RULES, getLongCropRule } from '@/config/longCropCalendar';
import type { Plant, TaskTemplate } from '@/types/database.types';
import { farmDateKey } from '@/utils/farmDate';
import {
  manuringFor,
  manuringIntervalDays,
  manuringNote,
  nextManuringKey,
} from '@/utils/manuring';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';
import { computeNextDueAt, computeScheduleAfterCompletion } from '@/services/taskSchedulingLogic';

const tree = (plant_variety: string, over: Partial<Plant> = {}): Plant =>
  ({
    id: 'p1',
    name: plant_variety,
    plant_type: 'fruit_tree',
    plant_variety,
    planting_date: '2015-07-01',
    space_type: 'ground',
    ...over,
  }) as Plant;

const manuringOf = (name: string): NonNullable<ReturnType<typeof manuringFor>> =>
  getLongCropRule({ plant_type: 'fruit_tree', plant_variety: name })!.manuring!;

describe('manuring rules', () => {
  const rows = LONG_CROP_RULES.filter((rule) => rule.manuring).map(
    (rule) => [rule.plantName, rule] as const
  );

  it.each(rows)('%s feeds on the same interval as its catalog page', (name, rule) => {
    const manuring = rule.manuring!;
    expect(getPlantCareProfile(name, rule.plantType)?.fertilisingFrequencyDays).toBe(
      manuringIntervalDays(manuring)
    );
    // Months or a stage: a round with neither could not be placed in the year.
    expect(Boolean(manuring.spans) || Boolean(manuring.stages)).toBe(true);
    if (manuring.spans) expect(manuring.spans).toHaveLength(manuring.rounds);
  });
});

describe('nextManuringKey', () => {
  const mango = manuringOf('Mango'); // September-October
  const guava = manuringOf('Guava'); // March and October

  it.each([
    ['fed in its months waits for next year', '2026-09-20', '2026-09-20', '2027-09-01'],
    ['fed in the last days of its months too', '2026-10-31', '2026-10-31', '2027-09-01'],
    ['fed shortly before counts as this round', '2026-08-10', '2026-08-10', '2027-09-01'],
    ['fed long before is due this round', '2026-05-10', '2026-05-10', '2026-09-01'],
    ['missed, but the months are still open', '2024-09-10', '2026-10-05', '2026-10-05'],
    ['missed, and the months are over', '2024-09-10', '2026-12-05', '2027-09-01'],
  ])('%s', (_case, lastFed, today, due) => {
    expect(nextManuringKey(mango, lastFed, today)).toBe(due);
  });

  it('alternates between two rounds a year', () => {
    expect(nextManuringKey(guava, '2026-03-12', '2026-03-12')).toBe('2026-10-01');
    expect(nextManuringKey(guava, '2026-10-12', '2026-10-12')).toBe('2027-03-01');
  });

  it('keeps rounds a month apart separate', () => {
    // Nutmeg: June-July, then September-October.
    expect(nextManuringKey(manuringOf('Nutmeg'), '2026-07-31', '2026-07-31')).toBe('2026-09-01');
  });

  it('is null where the source names a stage, not months', () => {
    expect(nextManuringKey(manuringOf('Tamarind'), '2026-07-01', '2026-07-01')).toBeNull();
  });
});

describe('feeding dates', () => {
  const NOW = new Date('2026-04-10T06:00:00Z');
  const feed = (over: Partial<TaskTemplate> = {}): TaskTemplate =>
    ({ task_type: 'fertilise', frequency_days: 365, preferred_time: null, ...over }) as TaskTemplate;

  it('dates a mango’s next round to September', () => {
    const plant = tree('Mango', { last_fertilised_date: '2025-10-02T06:00:00Z' });
    expect(farmDateKey(computeNextDueAt(plant, 'fertilise', 365, NOW))).toBe('2026-09-01');
  });

  it('moves a completed round to next year’s months', () => {
    const doneAt = new Date('2026-09-25T06:00:00Z');
    const { nextDueAt, effectiveDays } = computeScheduleAfterCompletion(
      feed(),
      tree('Mango'),
      doneAt
    );
    expect(farmDateKey(nextDueAt!)).toBe('2027-09-01');
    expect(effectiveDays).toBe(341);
  });

  it('keeps an interval of the farmer’s own', () => {
    const plant = tree('Mango', { last_fertilised_date: '2026-04-01T06:00:00Z' });
    expect(farmDateKey(computeNextDueAt(plant, 'fertilise', 45, NOW))).toBe('2026-05-16');
    const { nextDueAt } = computeScheduleAfterCompletion(feed({ frequency_days: 45 }), plant, NOW);
    expect(farmDateKey(nextDueAt!)).toBe('2026-05-25');
  });

  it('leaves a task the farmer made on its own interval', () => {
    const { nextDueAt } = computeScheduleAfterCompletion(
      feed({ source: 'manual' }),
      tree('Mango'),
      NOW
    );
    expect(farmDateKey(nextDueAt!)).toBe('2027-04-10');
  });

  it('counts half a year for a tree manured by stage', () => {
    const { nextDueAt } = computeScheduleAfterCompletion(
      feed({ frequency_days: 180 }),
      tree('Tamarind'),
      NOW
    );
    expect(farmDateKey(nextDueAt!)).toBe('2026-10-07');
  });

  it('does not touch other care', () => {
    expect(farmDateKey(computeNextDueAt(tree('Mango'), 'prune', 365, NOW))).toBe('2026-04-10');
  });
});

describe('manuringNote', () => {
  const note = (name: string, days: number): string | undefined =>
    manuringNote({ plant_type: 'fruit_tree', plant_variety: name }, days);

  it('names the months and the amount', () => {
    expect(note('Mango', 365)).toBe(
      'Manure in September–October: 50 kg of farmyard manure for a grown tree.'
    );
    expect(note('Guava', 180)).toBe(
      'Manure in March and October: 50 kg of farmyard manure a year for a grown tree, half each time.'
    );
    expect(note('Cocoa', 180)).toBe('Manure in April–May and August–September.');
    expect(note('Tamarind', 180)).toBe(
      'Manure twice a year, first with the monsoon, then at flowering: 25 kg of farmyard manure and 2 kg of neem cake a year for a grown tree, half each time.'
    );
  });

  it('says nothing when the farmer feeds on another interval, or no source gives months', () => {
    expect(note('Mango', 60)).toBeUndefined();
    expect(note('Lemon', 365)).toBeUndefined();
  });
});
