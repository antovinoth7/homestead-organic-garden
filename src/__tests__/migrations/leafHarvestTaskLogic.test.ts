import { plannedLeafTaskFix, withLeafTasksCorrected } from '@/migrations/leafHarvestTaskLogic';
import type { Plant, PlantType, TaskTemplate } from '@/types/database.types';
import { farmDateKey, farmDateTimeFromKey } from '@/utils/farmDate';
import { makePlant } from '../fixtures/plant.fixtures';
import { makeTaskTemplate } from '../fixtures/task.fixtures';

const NOW = farmDateTimeFromKey('2026-12-30', 9)!;

const plantOf = (type: PlantType, variety: string, overrides: Partial<Plant> = {}): Plant =>
  makePlant({
    id: 'p1',
    name: variety,
    plant_variety: variety,
    plant_type: type,
    lifecycle_type: 'perennial',
    planting_date: '2026-11-20',
    created_at: '2026-11-20T06:00:00.000Z',
    ...overrides,
  });

const leafTask = (overrides: Partial<TaskTemplate> = {}): TaskTemplate =>
  makeTaskTemplate({
    plant_id: 'p1',
    task_type: 'harvest_leaves',
    frequency_days: 14,
    enabled: true,
    next_due_at: '2026-12-31T12:30:00.000Z',
    ...overrides,
  });

const fix = (
  plant: Plant | undefined,
  task: TaskTemplate = leafTask()
): Partial<TaskTemplate> | null => plannedLeafTaskFix(task, plant, NOW);

describe('plannedLeafTaskFix', () => {
  it.each([
    ['fruit_tree', 'Banana'],
    ['fruit_tree', 'Cashew'],
    ['herb', 'Black Pepper'],
    ['flower', 'Jasmine'],
  ] as const)('switches off the task of a %s (%s)', (type, variety) => {
    expect(fix(plantOf(type, variety))).toEqual({ enabled: false });
  });

  it('moves a young curry leaf plant to its first cut and its own interval', () => {
    const patch = fix(plantOf('herb', 'Curry Leaf'));
    expect(patch?.frequency_days).toBe(120);
    expect(farmDateKey(patch?.next_due_at ?? '')).toBe('2027-09-20');
  });

  it('counts an old curry leaf plant from its last harvest', () => {
    const patch = fix(
      plantOf('herb', 'Curry Leaf', {
        planting_date: '2020-01-01',
        last_harvest_date: '2026-12-01',
      })
    );
    expect(patch?.frequency_days).toBe(90);
    expect(farmDateKey(patch?.next_due_at ?? '')).toBe('2027-03-01');
  });

  it('leaves a leaf crop that is already right', () => {
    expect(fix(plantOf('herb', 'Mint', { planting_date: '2026-06-01' }))).toBeNull();
  });

  it('has nothing left to do on a second run', () => {
    for (const plant of [plantOf('fruit_tree', 'Banana'), plantOf('herb', 'Curry Leaf')]) {
      const once = { ...leafTask(), ...fix(plant) };
      expect(fix(plant, once)).toBeNull();
    }
  });

  it('never touches a task the grower made, one that is off, or another kind of task', () => {
    const banana = plantOf('fruit_tree', 'Banana');
    expect(fix(banana, leafTask({ source: 'manual' }))).toBeNull();
    expect(fix(banana, leafTask({ enabled: false }))).toBeNull();
    expect(fix(banana, leafTask({ task_type: 'harvest' }))).toBeNull();
  });

  it('leaves the task of a finished or missing plant', () => {
    expect(
      fix(plantOf('fruit_tree', 'Banana', { archived_at: '2026-12-01T00:00:00.000Z' }))
    ).toBeNull();
    expect(fix(undefined)).toBeNull();
  });
});

describe('withLeafTasksCorrected', () => {
  it('corrects the old tasks of a restored backup and returns the rest as they were', () => {
    const banana = plantOf('fruit_tree', 'Banana', { id: 'banana' });
    const mint = plantOf('herb', 'Mint', { id: 'mint', planting_date: '2026-06-01' });
    const onBanana = leafTask({ id: 't1', plant_id: 'banana' });
    const onMint = leafTask({ id: 't2', plant_id: 'mint' });
    const onBed = leafTask({ id: 't3', plant_id: null, task_type: 'weeding' });

    const restored = withLeafTasksCorrected([onBanana, onMint, onBed], [banana, mint], NOW);

    expect(restored[0]).toEqual({ ...onBanana, enabled: false });
    expect(restored[1]).toBe(onMint);
    expect(restored[2]).toBe(onBed);
  });

  it('copes with a backup that has no tasks', () => {
    expect(withLeafTasksCorrected([], [], NOW)).toEqual([]);
  });
});
