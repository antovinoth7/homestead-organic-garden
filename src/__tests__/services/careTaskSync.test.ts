/**
 * The decisions behind `syncCareTasksForPlant` and `buildTaskDoneOps`, which
 * live in `taskSchedulingLogic` so they can be tested without Firestore. The
 * service functions only turn these results into template writes.
 */

import {
  careNextDueAt,
  careTemplateUpdates,
  computeNextDueAt,
  desiredCareTasks,
  oneShotArchivePlantId,
  plantCareStampAfterCompletion,
  templateChangeAfterCompletion,
} from '@/services/taskSchedulingLogic';
import { addDaysToDateKey, farmDateKey, farmDateTimeFromKey } from '@/utils/farmDate';
import { getEffectiveWateringIntervalDays } from '@/utils/plantWatering';
import type { Plant, PlantType, TaskType } from '@/types/database.types';
import { makePlant } from '../fixtures/plant.fixtures';
import { makeTaskTemplate } from '../fixtures/task.fixtures';

/** The desired care set as [type, interval, enabled] rows, for compact assertions. */
const careSet = (plant: Plant): [TaskType, number | null, boolean][] =>
  desiredCareTasks(plant).map(({ taskType, frequency, enabled }) => [taskType, frequency, enabled]);

/** A farm date key `days` before today. */
const keyDaysAgo = (days: number): string =>
  addDaysToDateKey(farmDateKey(new Date()) ?? '', -days) ?? '';

describe('desiredCareTasks', () => {
  it('lists water, fertilise and prune with the plant’s own intervals', () => {
    const plant = makePlant({
      watering_frequency_days: 3,
      fertilising_frequency_days: 30,
      pruning_frequency_days: 60,
    });
    expect(careSet(plant)).toEqual([
      ['water', 3, true],
      ['fertilise', 30, true],
      ['prune', 60, true],
    ]);
  });

  it('keeps a switched-off care type, marked disabled, so its template can be turned off', () => {
    const plant = makePlant({
      watering_frequency_days: 3,
      fertilising_frequency_days: 30,
      pruning_frequency_days: 60,
      watering_enabled: false,
      pruning_enabled: false,
    });
    expect(careSet(plant)).toEqual([
      ['water', 3, false],
      ['fertilise', 30, true],
      ['prune', 60, false],
    ]);
  });

  it('reports an interval it cannot resolve as null, not as switched off', () => {
    const plant = makePlant({
      plant_type: 'not_a_plant_type' as PlantType,
      watering_frequency_days: null,
      fertilising_frequency_days: null,
      pruning_frequency_days: null,
    });
    expect(careSet(plant)).toEqual([
      ['water', null, true],
      ['fertilise', null, true],
      ['prune', null, true],
    ]);
  });

  const palmHarvest = (
    overrides: Partial<Plant>
  ): ReturnType<typeof desiredCareTasks>[number] | undefined =>
    desiredCareTasks(makePlant({ plant_type: 'coconut_tree', ...overrides })).find(
      (t) => t.taskType === 'harvest'
    );

  it('adds a harvest task for a bearing coconut tree', () => {
    expect(palmHarvest({ planting_date: '2010-06-01' })).toEqual({
      taskType: 'harvest',
      frequency: 45,
      enabled: true,
    });
  });

  // Nothing re-syncs a plant on its birthday, so the task has to exist early.
  it('adds the harvest task for a palm that is not bearing yet', () => {
    expect(palmHarvest({ planting_date: keyDaysAgo(30) })?.frequency).toBe(45);
  });

  it('uses the grower’s own harvest interval', () => {
    const planting_date = '2010-06-01';
    expect(palmHarvest({ planting_date, harvest_frequency_days: 30 })?.frequency).toBe(30);
  });

  it('adds a harvest task for an undated palm that has been climbed', () => {
    expect(
      palmHarvest({ planting_date: null, last_climbing_date: keyDaysAgo(10) })?.frequency
    ).toBe(45);
  });

  it('adds no harvest task for a palm to be planted later', () => {
    expect(palmHarvest({ planting_date: keyDaysAgo(-30) })).toBeUndefined();
  });

  it('adds no harvest task for a coconut tree with no planting date', () => {
    const tasks = desiredCareTasks(makePlant({ plant_type: 'coconut_tree', planting_date: null }));
    expect(tasks.map((t) => t.taskType)).not.toContain('harvest');
  });

  const perennial = (type: PlantType, variety: string): Plant =>
    makePlant({
      name: variety,
      plant_variety: variety,
      plant_type: type,
      lifecycle_type: 'perennial',
    });

  it('adds a 14-day leaf-harvest task for a leaf crop, after the care types', () => {
    const tasks = desiredCareTasks(perennial('herb', 'Mint'));
    expect(tasks.map((t) => t.taskType)).toEqual(['water', 'fertilise', 'prune', 'harvest_leaves']);
    expect(tasks[3]).toEqual({ taskType: 'harvest_leaves', frequency: 14, enabled: true });
  });

  it.each([
    ['fruit_tree', 'Banana'],
    ['fruit_tree', 'Cashew'],
    ['fruit_tree', 'Tamarind'],
    ['herb', 'Black Pepper'],
    ['flower', 'Jasmine'],
  ] as const)('lists the leaf-harvest task of a %s (%s) switched off', (type, variety) => {
    // Left out instead, the one an older build made would never be turned off.
    const task = desiredCareTasks(perennial(type, variety)).find(
      (item) => item.taskType === 'harvest_leaves'
    );
    expect(task?.enabled).toBe(false);
  });
});

describe('careNextDueAt', () => {
  it('schedules a non-water task straight from its interval', () => {
    const plant = makePlant({ last_fertilised_date: '2026-03-01T06:30:00.000Z' });
    expect(careNextDueAt(plant, 'fertilise', 30)).toBe(computeNextDueAt(plant, 'fertilise', 30));
  });

  it('season-adjusts a water task through the shared watering interval', () => {
    const plant = makePlant({
      watering_frequency_days: 4,
      last_watered_date: '2026-03-01T06:30:00.000Z',
    });
    const effective = getEffectiveWateringIntervalDays(plant) ?? 4;
    expect(careNextDueAt(plant, 'water', 4)).toBe(computeNextDueAt(plant, 'water', effective));
  });

  // A fixed clock the day after the last care date, so the due dates below are
  // in the future and not flattened by the cap-at-today rule.
  const NOW = new Date('2026-03-02T06:30:00.000Z');

  it('season-adjusts a water interval that came from the plant-type default', () => {
    // No interval on the plant itself, so the caller resolved 3 days from the
    // care profile. The multiplier must still apply to it.
    const plant = makePlant({
      watering_frequency_days: null,
      last_watered_date: '2026-03-01T06:30:00.000Z',
      last_watering_multiplier: 2,
    });
    expect(careNextDueAt(plant, 'water', 3, undefined, NOW)).toBe(
      computeNextDueAt(plant, 'water', 6, NOW)
    );
  });

  it('stamps the due date at the hour it is given', () => {
    const plant = makePlant({ last_fertilised_date: '2026-03-01T06:30:00.000Z' });
    expect(careNextDueAt(plant, 'fertilise', 30, 8, NOW)).toBe(
      farmDateTimeFromKey('2026-03-31', 8)?.toISOString()
    );
  });
});

describe('coconut harvest dates', () => {
  const NOW = new Date('2026-12-25T06:30:00.000Z');
  const palm = (overrides: Partial<Plant>): Plant =>
    makePlant({
      plant_type: 'coconut_tree',
      created_at: '2020-01-01T00:00:00.000Z',
      ...overrides,
    });
  const dueKey = (plant: Plant): string | null =>
    farmDateKey(careNextDueAt(plant, 'harvest', 45, undefined, NOW));

  it.each([
    ['West Coast Tall', '2028-12-25'], // 7 years
    ['Chowghat Orange Dwarf', '2025-12-25'], // 4 years, so already bearing
    ['VHC 1', '2026-12-25'], // 5 years to the day
  ])('dates the first check of a %s to its first ripe nuts', (variety, firstHarvest) => {
    const plant = palm({ variety, planting_date: '2021-12-25' });
    expect(dueKey(plant)).toBe(firstHarvest < '2026-12-25' ? '2026-12-25' : firstHarvest);
  });

  it('counts the cycle from the later of the last harvest and the last climb', () => {
    const plant = palm({
      planting_date: '2005-06-01',
      last_harvest_date: '2026-11-20T06:30:00.000Z',
      last_climbing_date: '2026-12-10',
    });
    expect(dueKey(plant)).toBe('2027-01-24');
  });

  /** What saving the plant does to its harvest task, or null when nothing changes. */
  const movedTo = (plant: Plant, currentDueKey: string): string | null => {
    const existing = makeTaskTemplate({
      task_type: 'harvest',
      frequency_days: 45,
      next_due_at: farmDateTimeFromKey(currentDueKey, 18)?.toISOString(),
    });
    const next = careNextDueAt(plant, 'harvest', 45, undefined, NOW);
    const updates = careTemplateUpdates(existing, plant, 'harvest', 45, next, NOW);
    return updates.next_due_at ? farmDateKey(updates.next_due_at) : null;
  };

  it('moves a task an older build made due years early', () => {
    const plant = palm({ variety: 'West Coast Tall', planting_date: '2021-12-25' });
    expect(movedTo(plant, '2025-01-01')).toBe('2028-12-25');
    expect(movedTo(plant, '2028-12-25')).toBeNull();
  });

  it('starts the cycle when the first harvest comes early', () => {
    const plant = palm({
      variety: 'West Coast Tall',
      planting_date: '2021-12-25',
      last_harvest_date: '2026-12-25T06:30:00.000Z',
    });
    expect(movedTo(plant, '2028-12-25')).toBe('2027-02-08');
  });

  it('moves the next round when a climb is recorded', () => {
    const plant = palm({ planting_date: '2005-06-01', last_climbing_date: '2026-12-20' });
    expect(movedTo(plant, '2026-12-28')).toBe('2027-02-03');
  });

  it('leaves an overdue round, and one the farmer postponed, where they are', () => {
    const plant = palm({
      planting_date: '2005-06-01',
      last_harvest_date: '2026-10-01T06:30:00.000Z',
    });
    expect(movedTo(plant, '2026-11-15')).toBeNull();
    expect(movedTo(plant, '2027-01-08')).toBeNull();
    // Never harvested, bearing by age, and put off for two weeks.
    expect(movedTo(palm({ planting_date: '2005-06-01' }), '2027-01-08')).toBeNull();
  });
});

describe('careTemplateUpdates', () => {
  const NEXT_DUE = '2026-03-13T12:30:00.000Z';
  // Created before the stored due date, and already watered once — so none of
  // the due-date re-base rules apply unless a test sets one up.
  const plant = makePlant({
    created_at: '2026-01-01T00:00:00.000Z',
    last_watered_date: '2026-03-10T06:30:00.000Z',
  });
  const inStep = makeTaskTemplate({ frequency_days: 3, enabled: true, next_due_at: NEXT_DUE });

  it('changes nothing when the template already matches', () => {
    expect(careTemplateUpdates(inStep, plant, 'water', 3, NEXT_DUE)).toEqual({});
  });

  it('takes a new interval and re-dates the task', () => {
    const existing = makeTaskTemplate({ ...inStep, frequency_days: 5 });
    expect(careTemplateUpdates(existing, plant, 'water', 3, NEXT_DUE)).toEqual({
      frequency_days: 3,
      next_due_at: NEXT_DUE,
    });
  });

  it('re-enables a paused template and re-bases its due date', () => {
    const existing = makeTaskTemplate({
      ...inStep,
      enabled: false,
      next_due_at: '2026-02-01T12:30:00.000Z',
    });
    expect(careTemplateUpdates(existing, plant, 'water', 3, NEXT_DUE)).toEqual({
      enabled: true,
      next_due_at: NEXT_DUE,
    });
  });

  it('re-dates a template with no usable due date', () => {
    const existing = makeTaskTemplate({ ...inStep, next_due_at: 'not-a-date' });
    expect(careTemplateUpdates(existing, plant, 'water', 3, NEXT_DUE)).toEqual({
      next_due_at: NEXT_DUE,
    });
  });

  it('re-dates a due date that predates the plant itself', () => {
    const existing = makeTaskTemplate({ ...inStep, next_due_at: '2025-12-01T12:30:00.000Z' });
    expect(careTemplateUpdates(existing, plant, 'water', 3, NEXT_DUE)).toEqual({
      next_due_at: NEXT_DUE,
    });
  });

  describe('a never-completed task due later than its computed date', () => {
    const neverCared = makePlant({ created_at: '2026-01-01T00:00:00.000Z' });
    const late = makeTaskTemplate({
      ...inStep,
      task_type: 'water',
      next_due_at: '2026-04-01T12:30:00.000Z',
    });

    it('is pulled back for a task type with a plant last-care field', () => {
      expect(careTemplateUpdates(late, neverCared, 'water', 3, NEXT_DUE)).toEqual({
        next_due_at: NEXT_DUE,
      });
    });

    it('is left alone for a type the plant doc cannot record (leaf harvest)', () => {
      const leaves = makeTaskTemplate({ ...late, task_type: 'harvest_leaves', frequency_days: 14 });
      expect(careTemplateUpdates(leaves, neverCared, 'harvest_leaves', 14, NEXT_DUE)).toEqual({});
    });

    it('keeps a leaf cut made just now when only the interval changes', () => {
      // The completion moved the task on but left no date on the plant.
      const leaves = makeTaskTemplate({ ...late, task_type: 'harvest_leaves', frequency_days: 14 });
      expect(careTemplateUpdates(leaves, neverCared, 'harvest_leaves', 120, NEXT_DUE)).toEqual({
        frequency_days: 120,
      });
    });

    it('is left alone once the plant has a last-care date', () => {
      expect(careTemplateUpdates(late, plant, 'water', 3, NEXT_DUE)).toEqual({});
    });
  });
});

describe('templateChangeAfterCompletion', () => {
  const DONE_AT = new Date('2026-03-15T06:30:00.000Z');
  const NEXT = new Date('2026-03-18T12:30:00.000Z');

  it.each([0, -1])('switches a one-off (frequency %p) off, stamped at completion', (freq) => {
    expect(templateChangeAfterCompletion(freq, NEXT, DONE_AT)).toEqual({
      enabled: false,
      nextDueAt: DONE_AT,
    });
  });

  it('moves a recurring task to its next due date', () => {
    expect(templateChangeAfterCompletion(3, NEXT, DONE_AT)).toEqual({ nextDueAt: NEXT });
  });

  it.each([null, new Date(Number.NaN)])('leaves the template alone when the date is %p', (next) => {
    expect(templateChangeAfterCompletion(3, next, DONE_AT)).toEqual({});
  });
});

describe('plantCareStampAfterCompletion', () => {
  const DONE = '2026-03-15T06:30:00.000Z';

  it('stamps a watering with the multiplier it applied', () => {
    expect(plantCareStampAfterCompletion('water', DONE, 0.75)).toEqual({
      last_watered_date: DONE,
      last_watering_multiplier: 0.75,
      last_watering_adjustment: null,
    });
  });

  it('stamps only the last-care date when no multiplier applied', () => {
    expect(plantCareStampAfterCompletion('fertilise', DONE, null)).toEqual({
      last_fertilised_date: DONE,
    });
  });

  it('stamps nothing for a task type the plant doc does not record', () => {
    expect(plantCareStampAfterCompletion('spray', DONE, null)).toBeNull();
  });
});

describe('oneShotArchivePlantId', () => {
  const harvest = makeTaskTemplate({ task_type: 'harvest', plant_id: 'p1' });
  const oneShot = makePlant({ id: 'p1', harvest_mode: 'one_shot' });

  it('archives a one-shot plant when its harvest is completed', () => {
    expect(oneShotArchivePlantId(harvest, oneShot)).toBe('p1');
  });

  it('leaves an already archived plant alone', () => {
    const archived = makePlant({ ...oneShot, archived_at: '2026-03-01T00:00:00.000Z' });
    expect(oneShotArchivePlantId(harvest, archived)).toBeNull();
  });

  it('leaves a cut-and-come-again plant alone', () => {
    const repeat = makePlant({ ...oneShot, harvest_mode: 'cut_and_come_again' });
    expect(oneShotArchivePlantId(harvest, repeat)).toBeNull();
  });

  it('ignores task types other than harvest', () => {
    const water = makeTaskTemplate({ task_type: 'water', plant_id: 'p1' });
    expect(oneShotArchivePlantId(water, oneShot)).toBeNull();
  });

  it('ignores a harvest task with no plant, or a plant that is not loaded', () => {
    expect(oneShotArchivePlantId({ ...harvest, plant_id: null }, oneShot)).toBeNull();
    expect(oneShotArchivePlantId(harvest, null)).toBeNull();
  });
});
