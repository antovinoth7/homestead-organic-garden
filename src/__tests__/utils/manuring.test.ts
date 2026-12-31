import { LONG_CROP_RULES, getLongCropRule } from '@/config/longCropCalendar';
import type { Plant, TaskTemplate } from '@/types/database.types';
import { farmDateKey } from '@/utils/farmDate';
import {
  manuringFor,
  manuringIntervalDays,
  manuringNote,
  manuringOpenUntilKey,
  nextManuringKey,
} from '@/utils/manuring';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';
import {
  calendarDaysOverdue,
  computeNextDueAt,
  computeScheduleAfterCompletion,
  feedingOpenUntilKey,
  isFutureTask,
  withOpenFeedings,
} from '@/services/taskSchedulingLogic';
import { summarizeTodayTasks } from '@/utils/taskSummary';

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

describe('manuringOpenUntilKey', () => {
  it.each([
    ['Mango', '2026-09-01', '2026-10-31'],
    ['Mango', '2026-10-12', '2026-10-31'],
    ['Guava', '2026-03-01', '2026-03-31'],
    ['Guava', '2026-10-01', '2026-10-31'],
    ['Indian Jujube', '2028-02-01', '2028-03-31'],
    ['Arecanut', '2028-01-01', '2028-02-29'],
  ])('%s due %s is on time until %s', (name, due, until) => {
    expect(manuringOpenUntilKey(manuringOf(name), due)).toBe(until);
  });

  it('is null for a round put off past its months, or placed by stage', () => {
    expect(manuringOpenUntilKey(manuringOf('Mango'), '2026-11-05')).toBeNull();
    expect(manuringOpenUntilKey(manuringOf('Tamarind'), '2026-10-01')).toBeNull();
  });

  it('follows months that run across the new year', () => {
    const rule = { rounds: 1, spans: [[12, 1]] } as const;
    expect(manuringOpenUntilKey(rule, '2026-12-01')).toBe('2027-01-31');
    expect(manuringOpenUntilKey(rule, '2027-01-10')).toBe('2027-01-31');
  });
});

describe('a feeding while its months are open', () => {
  const plants = new Map([
    ['p1', tree('Mango')],
    ['p2', tree('Tamarind', { id: 'p2' })],
  ]);
  const task = (over: Partial<TaskTemplate> = {}): TaskTemplate =>
    ({
      id: 't1',
      plant_id: 'p1',
      task_type: 'fertilise',
      frequency_days: 365,
      preferred_time: null,
      enabled: true,
      next_due_at: '2026-09-01T12:30:00.000Z',
      ...over,
    }) as TaskTemplate;
  const noonOn = (key: string): Date => new Date(`${key}T06:30:00Z`);
  const shownOn = (key: string, over: Partial<TaskTemplate> = {}): TaskTemplate =>
    withOpenFeedings([task(over)], plants, noonOn(key))[0]!;

  it.each(['2026-09-01', '2026-09-02', '2026-10-15', '2026-10-31'])(
    'is due, not late, on %s',
    (day) => {
      const shown = shownOn(day);
      expect(farmDateKey(shown.next_due_at)).toBe(day);
      expect(calendarDaysOverdue(shown, noonOn(day))).toBeNull();
      expect(isFutureTask(shown, noonOn(day))).toBe(false);
    }
  );

  it('is late only from the day after its months end', () => {
    expect(calendarDaysOverdue(shownOn('2026-11-01'), noonOn('2026-11-01'))).toBe(1);
    expect(calendarDaysOverdue(shownOn('2026-11-10'), noonOn('2026-11-10'))).toBe(10);
  });

  it('stays ahead of its months, and on the day the farmer put it off to', () => {
    expect(farmDateKey(shownOn('2026-08-20').next_due_at)).toBe('2026-09-01');
    const putOff = { next_due_at: '2026-10-20T12:30:00.000Z' };
    expect(farmDateKey(shownOn('2026-10-10', putOff).next_due_at)).toBe('2026-10-20');
    const past = { next_due_at: '2026-11-05T12:30:00.000Z' };
    expect(calendarDaysOverdue(shownOn('2026-11-07', past), noonOn('2026-11-07'))).toBe(2);
  });

  it('counts as due today in the Today totals', () => {
    const now = noonOn('2026-10-15');
    const before = summarizeTodayTasks([task()], [], now.getTime());
    expect([before.todayTasks.length, before.overdueCount]).toEqual([0, 1]);
    const after = summarizeTodayTasks([shownOn('2026-10-15')], [], now.getTime());
    expect([after.todayTasks.length, after.overdueCount]).toEqual([1, 0]);
  });

  it('leaves every other task late as before, and the same list when none moves', () => {
    const others = [
      task({ source: 'manual' }),
      task({ frequency_days: 45 }),
      task({ task_type: 'prune' }),
      task({ plant_id: 'p2', frequency_days: 180 }),
      task({ plant_id: 'gone' }),
      task({ plant_id: null }),
    ];
    expect(withOpenFeedings(others, plants, noonOn('2026-10-15'))).toBe(others);
    expect(
      others.map((other) => feedingOpenUntilKey(other, plants.get(other.plant_id ?? '')))
    ).toEqual(others.map(() => null));
  });
});

describe('feeding dates', () => {
  const NOW = new Date('2026-04-10T06:00:00Z');
  const feed = (over: Partial<TaskTemplate> = {}): TaskTemplate =>
    ({
      task_type: 'fertilise',
      frequency_days: 365,
      preferred_time: null,
      ...over,
    }) as TaskTemplate;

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
