/* The repository's Jest preset is Node-only, so this test stubs the service
 * boundaries (never Firestore itself) and drives the hook through a probe. */
/* eslint-disable import/first */
jest.mock('@/services/tasks', () => ({
  calculateTaskPriority: jest.fn(() => 'medium'),
  getStoredTaskTemplates: jest.fn(),
  getStoredTodayTaskLogs: jest.fn(),
  getTaskTemplates: jest.fn(),
  getTodayTaskLogs: jest.fn(),
}));
jest.mock('@/services/plants', () => ({
  getAllPlants: jest.fn(),
  getStoredPlants: jest.fn(),
}));
jest.mock('@/services/beds', () => ({
  getBeds: jest.fn(),
  getStoredBeds: jest.fn(),
}));
jest.mock('@/services/journal', () => ({
  getHarvestJournalMetadata: jest.fn(),
  getStoredHarvestJournalMetadata: jest.fn(),
}));
jest.mock('@/lib/dataCache', () => ({
  CACHE_KEYS: {},
  invalidate: jest.fn(),
}));
jest.mock('@/utils/networkState', () => ({ isNetworkAvailable: () => true }));
jest.mock('@/utils/logger', () => ({
  logger: { warn: jest.fn(), error: jest.fn(), debug: jest.fn(), info: jest.fn() },
}));

import React from 'react';
import { useCalendarData, type UseCalendarDataReturn } from '@/hooks/useCalendarData';
import {
  getStoredTaskTemplates,
  getStoredTodayTaskLogs,
  getTaskTemplates,
  getTodayTaskLogs,
} from '@/services/tasks';
import { getAllPlants, getStoredPlants } from '@/services/plants';
import { getBeds, getStoredBeds } from '@/services/beds';
import { getHarvestJournalMetadata, getStoredHarvestJournalMetadata } from '@/services/journal';
import { emptyCareTaskFilters } from '@/utils/careTaskFilters';
import type { Bed, Plant, TaskTemplate } from '@/types/database.types';
import { makePlant } from '../fixtures/plant.fixtures';
import { makeTaskTemplate } from '../fixtures/task.fixtures';
import { makeBed } from '../fixtures/bed.fixtures';

interface TestTree {
  unmount: () => void;
  update: (element: React.ReactElement) => void;
}

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => TestTree;
  act: (callback: () => void | Promise<void>) => Promise<void>;
};

let latest: UseCalendarDataReturn;

// Stable across renders, as the screen's own state and memos are.
const FILTERS = emptyCareTaskFilters();
const PARENT_LOCATIONS = ['Home'];
const normalize = (value: string): string => value.toLowerCase();
const WEDNESDAY = new Date('2026-08-19T14:30:00.000Z'); // 8 PM in Kanyakumari
const THURSDAY = new Date('2026-08-20T02:30:00.000Z'); // 8 AM the next morning

function Probe({ beds, farmDay = WEDNESDAY }: { beds: Bed[]; farmDay?: Date }): null {
  const value = useCalendarData({
    normalizedSearchQuery: '',
    normalizeSearchText: normalize,
    farmDay,
    selectedDate: null,
    filters: FILTERS,
    beds,
    parentLocations: PARENT_LOCATIONS,
    fallbackPlotName: 'Home',
  });
  // Captured in an effect rather than during render (react-hooks/globals).
  React.useEffect(() => {
    latest = value;
  });
  return null;
}

/** Fresh objects with identical content — what every reload hands over. */
function snapshot(): { templates: TaskTemplate[]; plants: Plant[] } {
  return {
    templates: [
      makeTaskTemplate({ id: 't1', plant_id: 'p1', next_due_at: '2026-01-04T12:30:00.000Z' }),
      makeTaskTemplate({ id: 't2', plant_id: 'p2', task_type: 'fertilise' }),
      makeTaskTemplate({ id: 't3', plant_id: null, bed_id: 'b1', task_type: 'mulch' }),
    ],
    plants: [
      makePlant({ id: 'p1', name: 'Tomato', location: 'Home' }),
      makePlant({ id: 'p2', name: 'Okra', location: 'Home' }),
    ],
  };
}

function serveSnapshot(): void {
  const { templates, plants } = snapshot();
  (getTaskTemplates as jest.Mock).mockResolvedValue(templates);
  (getAllPlants as jest.Mock).mockResolvedValue(plants);
}

const BEDS = [makeBed({ id: 'b1', name: 'Bed 1' })];

describe('useCalendarData', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterAll(() => consoleErrorSpy.mockRestore());

  beforeEach(() => {
    jest.clearAllMocks();
    (getStoredTaskTemplates as jest.Mock).mockResolvedValue([]);
    (getStoredPlants as jest.Mock).mockResolvedValue([]);
    (getStoredHarvestJournalMetadata as jest.Mock).mockResolvedValue([]);
    (getStoredTodayTaskLogs as jest.Mock).mockResolvedValue([]);
    (getStoredBeds as jest.Mock).mockResolvedValue([]);
    (getHarvestJournalMetadata as jest.Mock).mockResolvedValue([]);
    (getTodayTaskLogs as jest.Mock).mockResolvedValue([]);
    (getBeds as jest.Mock).mockResolvedValue(BEDS);
    serveSnapshot();
  });

  it('keeps every derived list when a reload finds the same data in new objects', async () => {
    let tree!: { unmount: () => void };
    await TestRenderer.act(async () => {
      tree = TestRenderer.create(<Probe beds={BEDS} />);
    });
    await TestRenderer.act(async () => {
      await latest.loadData({ force: true });
    });
    const before = latest;
    expect(before.tasks.map((task) => task.id)).toEqual(['t1', 't2', 't3']);

    // A focus reload: identical content, all-new objects and arrays.
    serveSnapshot();
    await TestRenderer.act(async () => {
      await latest.loadData({ force: true });
    });

    expect(latest.tasks).toBe(before.tasks);
    expect(latest.plants).toBe(before.plants);
    expect(latest.plotResolution).toBe(before.plotResolution);
    expect(latest.filteredTasks).toBe(before.filteredTasks);
    expect(latest.facetCounts).toBe(before.facetCounts);
    expect(latest.overdueTasks).toBe(before.overdueTasks);
    expect(latest.tasksByDateKey).toBe(before.tasksByDateKey);
    tree.unmount();
  });

  it('still takes a changed template, keeping the unchanged ones', async () => {
    let tree!: { unmount: () => void };
    await TestRenderer.act(async () => {
      tree = TestRenderer.create(<Probe beds={BEDS} />);
    });
    await TestRenderer.act(async () => {
      await latest.loadData({ force: true });
    });
    const before = latest.tasks;

    const { templates, plants } = snapshot();
    templates[1] = { ...templates[1]!, next_due_at: '2026-02-01T12:30:00.000Z' };
    (getTaskTemplates as jest.Mock).mockResolvedValue(templates);
    (getAllPlants as jest.Mock).mockResolvedValue(plants);
    await TestRenderer.act(async () => {
      await latest.loadData({ force: true });
    });

    expect(latest.tasks).not.toBe(before);
    expect(latest.tasks[0]).toBe(before[0]);
    expect(latest.tasks[1]?.next_due_at).toBe('2026-02-01T12:30:00.000Z');
    expect(latest.tasks[2]).toBe(before[2]);
    tree.unmount();
  });

  it('hides a bed-level task whose bed is gone, and stays stable on reload', async () => {
    (getBeds as jest.Mock).mockResolvedValue([]);
    let tree!: { unmount: () => void };
    await TestRenderer.act(async () => {
      tree = TestRenderer.create(<Probe beds={[]} />);
    });
    await TestRenderer.act(async () => {
      await latest.loadData({ force: true });
    });
    expect(latest.tasks.map((task) => task.id)).toEqual(['t1', 't2']);
    const before = latest.tasks;

    serveSnapshot();
    await TestRenderer.act(async () => {
      await latest.loadData({ force: true });
    });

    expect(latest.tasks).toBe(before);
    tree.unmount();
  });

  // Needs a plant and a bed: an empty list never counts as unchanged, so a farm
  // without them rebuilt every list on each reload and hid the fault.
  it('moves the lists on to a new day when no task has changed overnight', async () => {
    const overnight = (): TaskTemplate[] => [
      makeTaskTemplate({ id: 'wed', plant_id: 'p1', next_due_at: '2026-08-19T12:30:00.000Z' }),
      makeTaskTemplate({ id: 'thu', plant_id: 'p1', next_due_at: '2026-08-20T12:30:00.000Z' }),
    ];
    const ids = (tasks: TaskTemplate[]): string[] => tasks.map((task) => task.id);
    (getTaskTemplates as jest.Mock).mockResolvedValue(overnight());

    let tree!: TestTree;
    await TestRenderer.act(async () => {
      tree = TestRenderer.create(<Probe beds={BEDS} farmDay={WEDNESDAY} />);
    });
    await TestRenderer.act(async () => {
      await latest.loadData({ force: true });
    });
    expect(ids(latest.todayTasks)).toEqual(['wed']);
    expect(ids(latest.overdueTasks)).toEqual([]);

    serveSnapshot();
    (getTaskTemplates as jest.Mock).mockResolvedValue(overnight());
    await TestRenderer.act(async () => {
      tree.update(<Probe beds={BEDS} farmDay={THURSDAY} />);
      await latest.loadData({ force: true });
    });

    expect(ids(latest.todayTasks)).toEqual(['thu']);
    expect(ids(latest.overdueTasks)).toEqual(['wed']);
    expect(ids(latest.tasksForDisplay)).toEqual(['thu']);
    tree.unmount();
  });

  it('keeps a tree feeding in today, not late, while its months are open', async () => {
    const mango = makePlant({
      id: 'p1',
      name: 'Mango',
      plant_type: 'fruit_tree',
      plant_variety: 'Mango',
      location: 'Home',
    });
    const feeding = makeTaskTemplate({
      id: 'feed',
      plant_id: 'p1',
      task_type: 'fertilise',
      frequency_days: 365,
      next_due_at: '2026-09-01T12:30:00.000Z',
    });
    (getTaskTemplates as jest.Mock).mockResolvedValue([feeding]);
    (getAllPlants as jest.Mock).mockResolvedValue([mango]);
    const ids = (tasks: TaskTemplate[]): string[] => tasks.map((task) => task.id);

    let tree!: TestTree;
    await TestRenderer.act(async () => {
      tree = TestRenderer.create(<Probe beds={BEDS} farmDay={new Date('2026-10-31T02:30:00Z')} />);
    });
    await TestRenderer.act(async () => {
      await latest.loadData({ force: true });
    });
    expect(ids(latest.todayTasks)).toEqual(['feed']);
    expect(ids(latest.overdueTasks)).toEqual([]);
    expect([...latest.tasksByDateKey.keys()]).toEqual(['2026-10-31']);

    await TestRenderer.act(async () => {
      tree.update(<Probe beds={BEDS} farmDay={new Date('2026-11-01T02:30:00Z')} />);
    });
    expect(ids(latest.todayTasks)).toEqual([]);
    expect(ids(latest.overdueTasks)).toEqual(['feed']);
    tree.unmount();
  });
});
