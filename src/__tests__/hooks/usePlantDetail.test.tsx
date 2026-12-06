/* The repository's Jest preset is Node-only, so this test stubs the native and
 * service boundaries (never Firestore itself) and drives the hook through a
 * probe component, firing focus by hand. */
/* eslint-disable import/first */
jest.mock('react-native', () => ({
  Alert: { alert: jest.fn() },
}));
/** The latest focus callback the hook registered; tests call it to "focus". */
let mockFocus: (() => void) | undefined;
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: () => void) => {
    mockFocus = callback;
  },
}));
jest.mock('@/services/plants', () => ({
  getPlant: jest.fn(),
  peekCachedPlant: jest.fn(),
  updatePlant: jest.fn(),
}));
jest.mock('@/services/tasks', () => ({
  getTaskTemplates: jest.fn(),
}));
jest.mock('@/services/journal', () => ({
  getJournalMetadata: jest.fn(),
}));
jest.mock('@/utils/plantHelpers', () => ({
  checkAndAdvanceStage: jest.fn(),
  isPlantArchived: jest.fn(() => false),
}));
jest.mock('@/utils/plantCareDefaults', () => ({
  getPlantCareProfile: jest.fn(() => null),
}));
jest.mock('@/utils/errorLogging', () => ({
  getErrorMessage: (error: unknown) => (error instanceof Error ? error.message : String(error)),
}));

import React from 'react';
import { Alert } from 'react-native';
import { usePlantDetail } from '@/hooks/usePlantDetail';
import { getPlant, peekCachedPlant, updatePlant } from '@/services/plants';
import { getTaskTemplates } from '@/services/tasks';
import { getJournalMetadata } from '@/services/journal';
import { checkAndAdvanceStage } from '@/utils/plantHelpers';
import { JournalEntryType, type Plant } from '@/types/database.types';
import { makePlant } from '../fixtures/plant.fixtures';
import { makeTaskTemplate } from '../fixtures/task.fixtures';
import { makeJournalEntry } from '../fixtures/journal.fixtures';

interface TestTree {
  unmount: () => void;
  update: (element: React.ReactElement) => void;
}

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => TestTree;
  act: (callback: () => void | Promise<void>) => Promise<void>;
};

const mockGetPlant = getPlant as jest.Mock;
const mockPeek = peekCachedPlant as jest.Mock;
const mockUpdatePlant = updatePlant as jest.Mock;
const mockTemplates = getTaskTemplates as jest.Mock;
const mockJournal = getJournalMetadata as jest.Mock;
const mockAdvance = checkAndAdvanceStage as jest.Mock;
const mockAlert = Alert.alert as unknown as jest.Mock;

type Result = ReturnType<typeof usePlantDetail>;
let latest: Result;

function Probe({ plantId }: { plantId: string }): null {
  const value = usePlantDetail(plantId);
  // Captured in an effect rather than during render (react-hooks/globals).
  React.useEffect(() => {
    latest = value;
  });
  return null;
}

async function mount(plantId: string): Promise<TestTree> {
  let tree!: TestTree;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(<Probe plantId={plantId} />);
  });
  return tree;
}

async function focus(): Promise<void> {
  await TestRenderer.act(async () => {
    mockFocus?.();
  });
}

/** A promise that never settles — a read still in flight on a stalled link. */
const pending = <T,>(): Promise<T> => new Promise<T>(() => undefined);

const TOMATO = makePlant({ id: 'a', name: 'Tomato' });
const OKRA = makePlant({ id: 'b', name: 'Okra' });

describe('usePlantDetail', () => {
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
    mockFocus = undefined;
    mockPeek.mockImplementation((id: string): Plant | null => (id === 'a' ? TOMATO : null));
    mockGetPlant.mockImplementation(async (id: string) => (id === 'a' ? TOMATO : OKRA));
    mockTemplates.mockResolvedValue([]);
    mockJournal.mockResolvedValue([]);
    mockAdvance.mockReturnValue(null);
    mockUpdatePlant.mockResolvedValue(undefined);
  });

  it('paints the plant from memory before the network read answers', async () => {
    mockGetPlant.mockReturnValue(pending());

    const tree = await mount('a');
    await focus();

    expect(latest.plant).toBe(TOMATO);
    expect(latest.loading).toBe(false);
    tree.unmount();
  });

  it('shows the skeleton only for a plant memory does not hold', async () => {
    mockPeek.mockReturnValue(null);
    let resolvePlant!: (plant: Plant) => void;
    mockGetPlant.mockReturnValue(new Promise<Plant>((resolve) => (resolvePlant = resolve)));

    const tree = await mount('a');
    await focus();
    expect(latest.loading).toBe(true);
    expect(latest.plant).toBeNull();

    await TestRenderer.act(async () => resolvePlant(TOMATO));
    expect(latest.loading).toBe(false);
    expect(latest.plant).toBe(TOMATO);
    tree.unmount();
  });

  it('reads the plant once on open, and once per later focus', async () => {
    const tree = await mount('a');
    // Mounting alone must not read: the open is the first focus.
    expect(mockGetPlant).not.toHaveBeenCalled();

    await focus();
    expect(mockGetPlant).toHaveBeenCalledTimes(1);

    await focus();
    expect(mockGetPlant).toHaveBeenCalledTimes(2);
    tree.unmount();
  });

  it('writes an auto-advanced growth stage at most once on open', async () => {
    mockAdvance.mockReturnValue('flowering');

    const tree = await mount('a');
    await focus();

    expect(mockUpdatePlant).toHaveBeenCalledTimes(1);
    expect(mockUpdatePlant).toHaveBeenCalledWith('a', { growth_stage: 'flowering' });
    expect(latest.plant?.growth_stage).toBe('flowering');
    tree.unmount();
  });

  it('lands tasks and journal entries without waiting on the plant read', async () => {
    mockGetPlant.mockReturnValue(pending());
    const mine = makeTaskTemplate({ id: 't1', plant_id: 'a' });
    const theirs = makeTaskTemplate({ id: 't2', plant_id: 'b' });
    const harvest = makeJournalEntry({
      id: 'j1',
      plant_id: 'a',
      entry_type: JournalEntryType.Harvest,
    });
    mockTemplates.mockResolvedValue([mine, theirs]);
    mockJournal.mockResolvedValue([harvest, makeJournalEntry({ id: 'j2', plant_id: 'b' })]);

    const tree = await mount('a');
    await focus();

    expect(latest.tasks).toEqual([mine]);
    expect(latest.journalEntries).toEqual([harvest]);
    expect(latest.harvestEntries).toEqual([harvest]);
    tree.unmount();
  });

  it('never shows the previous plant when the screen is re-targeted', async () => {
    mockTemplates.mockResolvedValue([makeTaskTemplate({ id: 't1', plant_id: 'a' })]);
    const tree = await mount('a');
    await focus();
    expect(latest.plant).toBe(TOMATO);
    expect(latest.tasks).toHaveLength(1);

    // Navigating to the focused route name reuses the screen with new params.
    mockGetPlant.mockReturnValue(pending());
    mockTemplates.mockReturnValue(pending());
    await TestRenderer.act(async () => tree.update(<Probe plantId="b" />));
    await focus();

    expect(latest.plant).toBeNull();
    expect(latest.loading).toBe(true);
    expect(latest.tasks).toEqual([]);
    tree.unmount();
  });

  it('alerts when an open with nothing painted fails, and stays quiet on a refocus', async () => {
    mockPeek.mockReturnValue(null);
    mockGetPlant.mockRejectedValue(new Error('offline'));

    const tree = await mount('a');
    await focus();
    expect(mockAlert).toHaveBeenCalledWith('Error', 'offline');
    expect(latest.loading).toBe(false);

    mockAlert.mockClear();
    await focus();
    expect(mockAlert).not.toHaveBeenCalled();
    tree.unmount();
  });
});
