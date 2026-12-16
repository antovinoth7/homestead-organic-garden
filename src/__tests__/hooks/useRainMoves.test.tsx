/* The repository's Jest preset is Node-only, so this test stubs the service
 * boundary and drives the hook through a probe component. */
/* eslint-disable import/first */
jest.mock('react-native', () => ({ Alert: { alert: jest.fn() } }));
// The focus reset is exercised by calling the captured callback directly.
const mockFocusCallbacks: (() => void)[] = [];
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: () => void) => {
    mockFocusCallbacks.push(callback);
  },
}));
jest.mock('@/services/tasks', () => ({ rescheduleTaskTemplates: jest.fn() }));
jest.mock('@/utils/errorLogging', () => ({
  getErrorMessage: (error: unknown) => (error instanceof Error ? error.message : String(error)),
}));

import React from 'react';
import { Alert } from 'react-native';
import { useRainMoves } from '@/hooks/useRainMoves';
import type { UseRainMovesInput, UseRainMovesResult } from '@/hooks/useRainMoves';
import { rescheduleTaskTemplates } from '@/services/tasks';
import type { DailyWeather, TaskTemplate, WeatherForecast } from '@/types/database.types';
import { makeTaskTemplate } from '../fixtures/task.fixtures';

interface TestTree {
  unmount: () => void;
}

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => TestTree;
  act: (callback: () => void | Promise<void>) => Promise<void>;
};

const mockReschedule = rescheduleTaskTemplates as jest.Mock;
const mockAlert = Alert.alert as jest.Mock;

let latest: UseRainMovesResult;

function Probe(props: UseRainMovesInput): null {
  const value = useRainMoves(props);
  React.useEffect(() => {
    latest = value;
  });
  return null;
}

/** Today in IST, and a due time on the given day offset at 6 PM IST. */
const todayKey = (): string =>
  new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
const dayKey = (offset: number): string => {
  const base = new Date(`${todayKey()}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + offset);
  return base.toISOString().slice(0, 10);
};
const dueOn = (offset: number): string => new Date(`${dayKey(offset)}T12:30:00.000Z`).toISOString();

const day = (offset: number, precipitationMm: number): DailyWeather => ({
  date: dayKey(offset),
  tempMaxC: 31,
  tempMinC: 24,
  precipitationMm,
  weatherCode: precipitationMm > 0 ? 61 : 0,
  precipitationProbabilityPct: 80,
});

/** Heavy rain tomorrow on the Home plot, fetched just now. */
const heavyTomorrow: WeatherForecast = {
  latitude: 8.1,
  longitude: 77.5,
  timezone: 'Asia/Kolkata',
  fetched_at: new Date().toISOString(),
  daily: [day(0, 0), day(1, 25), day(2, 0)],
};

const w1 = makeTaskTemplate({ id: 'w1', task_type: 'water', next_due_at: dueOn(1) });
const w2 = makeTaskTemplate({ id: 'w2', task_type: 'water', next_due_at: dueOn(1) });
const tasks: TaskTemplate[] = [w1, w2];
const forecasts = new Map<string, WeatherForecast | null>([['Home', heavyTomorrow]]);
const isOpen = (): boolean => true;
const taskPlotName = (): string => 'Home';

async function mount(reload: () => Promise<void>): Promise<TestTree> {
  let tree!: TestTree;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(
      <Probe
        forecastsByPlot={forecasts}
        tasks={tasks}
        visibleTasks={tasks}
        isOpen={isOpen}
        taskPlotName={taskPlotName}
        reload={reload}
      />
    );
  });
  return tree;
}

describe('useRainMoves', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    // react-test-renderer's deprecation notice, as in the other hook tests.
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterAll(() => consoleErrorSpy.mockRestore());

  beforeEach(() => {
    jest.clearAllMocks();
    mockFocusCallbacks.length = 0;
  });

  it('offers to move the plot’s waterings due on the rain day', async () => {
    const tree = await mount(jest.fn(async () => undefined));
    expect(latest.rainPlots).toEqual(['Home']);
    expect(latest.bannerByPlot.get('home')?.kind).toBe('move');
    expect(latest.bannerByPlot.get('home')?.taskIds).toEqual(['w1', 'w2']);
    await TestRenderer.act(async () => tree.unmount());
  });

  it('moves them in one batched call, then reloads and offers Undo', async () => {
    const reload = jest.fn(async () => undefined);
    mockReschedule.mockResolvedValue({ movedIds: ['w1', 'w2'], failedIds: [] });
    const tree = await mount(reload);

    await TestRenderer.act(async () => latest.moveWatering('Home', ['w1', 'w2']));

    expect(mockReschedule).toHaveBeenCalledTimes(1);
    const changes = mockReschedule.mock.calls[0]![0] as {
      template: TaskTemplate;
      nextDueAt: string;
    }[];
    expect(changes.map((change) => change.template.id)).toEqual(['w1', 'w2']);
    // Rain day plus RAIN_MOVE_DAYS (2), on the task's own due hour.
    expect(changes[0]!.nextDueAt).toBe(dueOn(3));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(latest.bannerByPlot.get('home')?.kind).toBe('moved');
    expect(latest.busyPlot).toBeNull();
    await TestRenderer.act(async () => tree.unmount());
  });

  it('keeps Undo for the tasks that moved when some did not', async () => {
    mockReschedule.mockResolvedValue({ movedIds: ['w1'], failedIds: ['w2'] });
    const tree = await mount(jest.fn(async () => undefined));

    await TestRenderer.act(async () => latest.moveWatering('Home', ['w1', 'w2']));

    expect(mockAlert).toHaveBeenCalledWith('Watering not moved', expect.stringContaining('1 of 2'));
    expect(latest.bannerByPlot.get('home')?.kind).toBe('moved');

    // Undo puts back only what moved, at its old date.
    mockReschedule.mockResolvedValue({ movedIds: ['w1'], failedIds: [] });
    await TestRenderer.act(async () => latest.undoMove('Home'));
    const undone = mockReschedule.mock.calls[1]![0] as {
      template: TaskTemplate;
      nextDueAt: string;
    }[];
    expect(undone).toEqual([{ template: w1, nextDueAt: w1.next_due_at }]);
    expect(latest.bannerByPlot.get('home')?.kind).toBe('move');
    await TestRenderer.act(async () => tree.unmount());
  });

  it('records nothing and says why when the write fails outright', async () => {
    const reload = jest.fn(async () => undefined);
    mockReschedule.mockRejectedValue(new Error('Not authenticated'));
    const tree = await mount(reload);

    await TestRenderer.act(async () => latest.moveWatering('Home', ['w1']));

    expect(mockAlert).toHaveBeenCalledWith('Watering not moved', 'Not authenticated');
    expect(latest.bannerByPlot.get('home')?.kind).toBe('move');
    expect(reload).toHaveBeenCalled();
    await TestRenderer.act(async () => tree.unmount());
  });

  it('forgets moves when the screen is focused again', async () => {
    mockReschedule.mockResolvedValue({ movedIds: ['w1', 'w2'], failedIds: [] });
    const tree = await mount(jest.fn(async () => undefined));
    await TestRenderer.act(async () => latest.moveWatering('Home', ['w1', 'w2']));
    expect(latest.bannerByPlot.get('home')?.kind).toBe('moved');

    await TestRenderer.act(async () => mockFocusCallbacks[mockFocusCallbacks.length - 1]!());

    expect(latest.bannerByPlot.get('home')?.kind).toBe('move');
    await TestRenderer.act(async () => tree.unmount());
  });
});
