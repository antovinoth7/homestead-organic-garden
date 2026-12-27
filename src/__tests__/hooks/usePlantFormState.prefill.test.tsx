/* The repository's Jest preset is Node-only, so this test stubs the native and
 * service boundaries (never Firestore itself) and drives the plant form's hook
 * through a probe component: open it with a prefill, save, see what was written
 * and where it went. */
/* eslint-disable import/first */
jest.mock('react-native', () => ({
  Alert: { alert: jest.fn() },
  BackHandler: { addEventListener: () => ({ remove: () => undefined }) },
  Platform: { OS: 'android' },
}));
jest.mock('expo-image-picker', () => ({}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
let mockRouteNames: string[] = [];
let mockParams: Record<string, unknown> | undefined;
const mockDispatch = jest.fn();
jest.mock('@react-navigation/native', () => {
  const navigation = {
    dispatch: (action: unknown) => mockDispatch(action),
    goBack: () => undefined,
    addListener: () => () => undefined,
    getState: () => ({ routeNames: mockRouteNames }),
  };
  return {
    useNavigation: () => navigation,
    useRoute: () => ({ params: mockParams }),
    StackActions: {
      popTo: (name: string, params?: object) => ({ type: 'POP_TO', name, params }),
      replace: (name: string, params?: object) => ({ type: 'REPLACE', name, params }),
      pop: () => ({ type: 'POP' }),
    },
  };
});
jest.mock('@/services/plants', () => ({
  getPlant: jest.fn(),
  getAllPlants: jest.fn(async () => []),
  createPlant: jest.fn(async (plant: object) => ({ ...plant, id: 'new' })),
  updatePlant: jest.fn(async (id: string, plant: object) => ({ ...plant, id })),
  savePlantImage: jest.fn(),
  pinGrowthStage: jest.fn(),
  unpinGrowthStage: jest.fn(),
}));
jest.mock('@/services/beds', () => ({ endBedRestForNewCrop: jest.fn(async () => undefined) }));
jest.mock('@/services/tasks', () => ({ syncCareTasksForPlant: jest.fn(async () => undefined) }));
jest.mock('@/services/locations', () => ({ getLocationConfig: jest.fn(async () => ({})) }));
jest.mock('@/lib/imageStorage', () => ({ getFilenameFromUri: () => null }));
jest.mock('@/theme', () => ({ useTheme: () => ({}) }));
jest.mock('@/utils/logger', () => ({
  logger: { warn: jest.fn(), error: jest.fn(), debug: jest.fn(), info: jest.fn() },
}));
jest.mock('@/utils/errorLogging', () => ({ getErrorMessage: (error: unknown) => String(error) }));
jest.mock('@/hooks/usePlantFormData', () => {
  const data = {
    existingPlants: [],
    setExistingPlants: () => undefined,
    plantCareProfiles: {},
    // Loaded, so the form fills in the care intervals it validates on save.
    careProfilesLoaded: true,
    locationShortNames: {},
    locationProfiles: {},
    parentLocationOptions: [],
    childLocationOptions: [],
    plantPickerItems: [],
    varietySuggestions: [],
    harvestSeasonOptions: [],
  };
  return { usePlantFormData: () => data };
});

import React from 'react';
import { usePlantFormState } from '@/hooks/usePlantFormState';
import type { PlantFormStateReturn } from '@/hooks/usePlantFormState';
import { endBedRestForNewCrop } from '@/services/beds';
import { createPlant, getPlant } from '@/services/plants';
import { plantAgainPrefill } from '@/utils/plantFormPrefill';
import { makePlant } from '../fixtures/plant.fixtures';

const TestRenderer = jest.requireActual('react-test-renderer') as {
  create: (element: React.ReactElement) => { unmount: () => void };
  act: (callback: () => void | Promise<void>) => Promise<void>;
};

const mockCreate = createPlant as jest.Mock;
const mockEndRest = endBedRestForNewCrop as jest.Mock;

const PLANTS_TAB = ['PlantsList', 'PastCrops', 'ArchivedPlants', 'PlantDetail', 'PlantForm'];
const BEDS_TAB = ['BedList', 'BedDetail', 'BedCreationWizard', 'PlantDetail', 'PlantForm'];

const pastTomato = makePlant({
  id: 'old',
  name: 'Tomato #2',
  plant_variety: 'Tomato',
  variety: 'PKM 1',
  space_type: 'bed',
  bed_id: 'b1',
  bed_layer: 'understory',
  spacing_cm: 60,
  location: 'North plot - East',
  notes: 'Leaf curl in July',
  photo_filename: 'old.jpg',
  archived_at: '2026-10-01T06:00:00.000Z',
});
const PLANT_AGAIN = { prefill: plantAgainPrefill(pastTomato, [{ id: 'b1', name: 'Bed 1' }]) };
const FROM_WIZARD = {
  prefill: {
    name: 'Amaranthus',
    variety: null,
    bedId: 'b2',
    bedName: 'Bed 2',
    bedLayer: 'ground_cover',
    spacingCm: 15,
    parentLocation: 'North plot',
    childLocation: 'East',
  },
  returnTo: { wizardEntryId: 'entry-1' },
};

let form: PlantFormStateReturn;
let tree: { unmount: () => void } | undefined;

function Probe(): null {
  const value = usePlantFormState();
  // Captured in an effect rather than during render (react-hooks/globals).
  React.useEffect(() => {
    form = value;
  });
  return null;
}

async function open(params: Record<string, unknown>, routeNames = PLANTS_TAB): Promise<void> {
  mockParams = params;
  mockRouteNames = routeNames;
  await TestRenderer.act(async () => {
    tree = TestRenderer.create(<Probe />);
  });
}

const save = (): Promise<void> => TestRenderer.act(async () => form.handleSave());

describe('usePlantFormState with a prefill', () => {
  let consoleErrorSpy: jest.SpyInstance;
  beforeAll(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterAll(() => consoleErrorSpy.mockRestore());
  beforeEach(() => jest.clearAllMocks());
  afterEach(async () => {
    await TestRenderer.act(async () => tree?.unmount());
    tree = undefined;
  });

  it('saves a past crop as a new record in its bed, and ends the rest', async () => {
    await open(PLANT_AGAIN);
    await save();
    const saved = mockCreate.mock.calls[0]?.[0];
    expect(saved).toMatchObject({
      plant_variety: 'Tomato',
      variety: 'PKM 1',
      space_type: 'bed',
      bed_id: 'b1',
      bed_layer: 'understory',
      spacing_cm: 60,
      location: 'North plot - East',
      notes: null,
      photo_filename: null,
      pest_disease_history: null,
    });
    expect(saved.planting_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(saved).not.toHaveProperty('archived_at');
    expect(Object.values(saved)).not.toContain(undefined);
    expect(mockEndRest).toHaveBeenCalledWith('b1');
    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'POP_TO', name: 'PlantsList' })
    );
  });

  it('still saves and leaves when the bed cannot be reopened', async () => {
    mockEndRest.mockRejectedValueOnce(new Error('offline'));
    await open(PLANT_AGAIN);
    await save();
    expect(mockDispatch).toHaveBeenCalledTimes(1);
  });

  it('returns to the bed wizard with the plant it asked for', async () => {
    await open(FROM_WIZARD, BEDS_TAB);
    await save();
    expect(mockCreate.mock.calls[0]?.[0]).toMatchObject({
      plant_type: 'spinach',
      space_type: 'bed',
      bed_id: 'b2',
      bed_name: 'Bed 2',
      bed_layer: 'ground_cover',
      spacing_cm: 15,
      planting_date: null,
    });
    expect(mockEndRest).not.toHaveBeenCalled();
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'POP_TO',
      name: 'BedCreationWizard',
      params: { resolvedEntry: { wizardEntryId: 'entry-1', plantId: 'new' } },
    });
  });

  // The Beds tab has the form but no plant list. Going to the list from there did
  // nothing, so the form stayed open after a save.
  it('opens the new plant when planted again from the Beds tab', async () => {
    await open(PLANT_AGAIN, BEDS_TAB);
    await save();
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'REPLACE',
      name: 'PlantDetail',
      params: { plantId: 'new' },
    });
  });

  it('goes back to the plant after an edit from the Beds tab', async () => {
    (getPlant as jest.Mock).mockResolvedValue({ ...pastTomato, archived_at: null });
    await open({ plantId: 'old' }, BEDS_TAB);
    await save();
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'POP' });
    expect(mockEndRest).not.toHaveBeenCalled();
  });
});
