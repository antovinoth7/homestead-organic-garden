import type { PlantProfile, PlantProfiles } from '@/types/database.types';
import {
  NEW_COCONUT_VARIETIES_V19,
  planCoconutEntryFix,
  plannedPalmCareFix,
  type CoconutCareFields,
} from '@/migrations/correctedCoconutCareLogic';
import { COCONUT_TREE_ENTRIES } from '@/config/plantCatalog/entries/coconutTrees';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';

const palm = (
  watering: number | null,
  fertilising: number | null,
  pruning: number | null = 180,
  overrides: Partial<CoconutCareFields> = {}
): Partial<CoconutCareFields> => ({
  plant_type: 'coconut_tree',
  watering_frequency_days: watering,
  fertilising_frequency_days: fertilising,
  pruning_frequency_days: pruning,
  ...overrides,
});

const CORRECTED = { watering_frequency_days: 8, fertilising_frequency_days: 90 };

describe('plannedPalmCareFix', () => {
  it.each([
    [2, 30],
    [3, 45],
    [3, 60],
    [4, 60],
    [5, 75],
    [7, 75],
    [7, 90],
    [10, 90],
  ])('corrects the app’s own water %i / manure %i', (watering, fertilising) => {
    expect(plannedPalmCareFix(palm(watering, fertilising))).toEqual(CORRECTED);
  });

  it('writes the figures the Coconut profile now has', () => {
    const profile = getPlantCareProfile('Coconut', 'coconut_tree');
    expect(CORRECTED).toEqual({
      watering_frequency_days: profile?.wateringFrequencyDays,
      fertilising_frequency_days: profile?.fertilisingFrequencyDays,
    });
  });

  it('leaves a palm whose grower changed any one number', () => {
    expect(plannedPalmCareFix(palm(6, 45))).toBeNull();
    expect(plannedPalmCareFix(palm(3, 40))).toBeNull();
    expect(plannedPalmCareFix(palm(3, 45, 120))).toBeNull();
    // Each number is one the app used, but never together.
    expect(plannedPalmCareFix(palm(2, 90))).toBeNull();
    expect(plannedPalmCareFix(palm(null, null, null))).toBeNull();
  });

  it('leaves a palm with a care type switched off', () => {
    for (const off of ['watering_enabled', 'fertilising_enabled', 'pruning_enabled'] as const) {
      expect(plannedPalmCareFix(palm(5, 75, 180, { [off]: false }))).toBeNull();
    }
  });

  it('leaves other plants, and a palm it has already corrected', () => {
    expect(plannedPalmCareFix(palm(5, 75, 180, { plant_type: 'timber_tree' }))).toBeNull();
    expect(plannedPalmCareFix({ ...palm(5, 75), ...CORRECTED })).toBeNull();
  });
});

describe('planCoconutEntryFix', () => {
  const stored = (entry: Partial<PlantProfile> | null): PlantProfiles =>
    ({
      vegetable: { Tomato: { name: 'Tomato', wateringFrequencyDays: 2 } },
      coconut_tree: entry ? { Coconut: { name: 'Coconut', ...entry } } : {},
    }) as unknown as PlantProfiles;

  it('drops the app’s old figures so the corrected ones show', () => {
    const before = stored({
      wateringFrequencyDays: 7,
      fertilisingFrequencyDays: 90,
      pruningFrequencyDays: 180,
      daysToHarvest: { min: 60, max: 90 },
      yearsToFirstHarvest: 6,
      plantingDepthCm: 20,
      soilPhRange: { min: 5.5, max: 7 },
      spacingCm: 800,
    });
    const after = planCoconutEntryFix(before);
    expect(after?.coconut_tree.Coconut).toEqual({
      name: 'Coconut',
      pruningFrequencyDays: 180,
      spacingCm: 800,
    });
    expect(after?.vegetable).toBe(before.vegetable);
    // The input is not touched, and a second run finds nothing to do.
    expect(before.coconut_tree.Coconut?.plantingDepthCm).toBe(20);
    expect(planCoconutEntryFix(after!)).toBeNull();
  });

  it('keeps figures the grower set', () => {
    expect(
      planCoconutEntryFix(
        stored({
          wateringFrequencyDays: 6,
          fertilisingFrequencyDays: 90,
          pruningFrequencyDays: 180,
          daysToHarvest: { min: 60, max: 100 },
          plantingDepthCm: 45,
        })
      )
    ).toBeNull();
  });

  it('adds the new varieties after the grower’s own list, once', () => {
    const after = planCoconutEntryFix(stored({ varieties: ['My palm', 'kalpasree'] }));
    expect(after?.coconut_tree.Coconut?.varieties).toEqual([
      'My palm',
      'kalpasree',
      'Kalpa Haritha',
      'VPM 3',
      'VPM 4',
      'VPM 5',
      'VPM 6',
      'ALR 2',
      'ALR 3',
      'ALR 4',
      'Kalparaksha',
      'Kalpa Sankara',
    ]);
    expect(planCoconutEntryFix(after!)).toBeNull();
  });

  it('leaves an entry with no list of its own to show the bundled one', () => {
    expect(planCoconutEntryFix(stored({ varieties: [] }))).toBeNull();
    expect(planCoconutEntryFix(stored({}))).toBeNull();
  });

  it('leaves a hidden or missing entry alone', () => {
    expect(planCoconutEntryFix(stored({ plantingDepthCm: 20, isDeleted: true }))).toBeNull();
    expect(planCoconutEntryFix(stored(null))).toBeNull();
    expect(planCoconutEntryFix({} as PlantProfiles)).toBeNull();
  });

  it('adds only varieties the catalog really offers', () => {
    const offered = COCONUT_TREE_ENTRIES.flatMap((entry) => entry.varieties ?? []);
    expect(offered).toEqual(expect.arrayContaining([...NEW_COCONUT_VARIETIES_V19]));
  });
});
