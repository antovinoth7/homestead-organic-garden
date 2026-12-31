import { PLANT_CATALOG_ENTRIES } from '@/config/plantCatalog';
import {
  plannedFeedingTaskFix,
  plannedReferencePlantFix,
  planReferenceEntryFixes,
  withFeedingTasksCorrected,
  withReferencePlantsCorrected,
} from '@/migrations/correctedReferenceDataLogic';
import { OLD_REFERENCE_FIGURES, type OldFigures } from '@/migrations/oldReferenceFiguresV21';
import type {
  Plant,
  PlantProfile,
  PlantProfiles,
  PlantType,
  TaskTemplate,
} from '@/types/database.types';
import { farmDateKey, farmDateTimeFromKey } from '@/utils/farmDate';
import { manuringFor } from '@/utils/manuring';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';
import { makePlant } from '../fixtures/plant.fixtures';
import { makeTaskTemplate } from '../fixtures/task.fixtures';

const NOW = farmDateTimeFromKey('2026-12-31', 9)!;

const oldRows = (Object.keys(OLD_REFERENCE_FIGURES) as PlantType[]).flatMap((type) =>
  Object.entries(OLD_REFERENCE_FIGURES[type] ?? {}).map(
    ([name, old]) => [`${type}:${name}`, type, name, old] as const
  )
);
const treesFed = oldRows.filter(([, , , old]) => old.fertilisingFrequencyDays !== undefined);

describe('old reference figures', () => {
  // A figure equal to today's would be dropped and re-saved for ever.
  it.each(oldRows)('%s holds only figures the app no longer uses', (_key, type, name, old) => {
    expect(PLANT_CATALOG_ENTRIES.some((e) => e.plantType === type && e.name === name)).toBe(true);
    const entry = PLANT_CATALOG_ENTRIES.find((e) => e.plantType === type && e.name === name);
    const now = { ...getPlantCareProfile(name, type), varieties: entry?.varieties };
    for (const key of Object.keys(old) as (keyof OldFigures)[]) {
      expect(now[key]).toBeDefined();
      expect(now[key]).not.toEqual(old[key]);
    }
  });
});

describe('planReferenceEntryFixes', () => {
  const stored = (type: PlantType, name: string, entry: Partial<PlantProfile>): PlantProfiles =>
    ({
      vegetable: { Okra: { name: 'Okra', plantType: 'vegetable', spacingCm: 45 } },
      [type]: { [name]: { name, plantType: type, ...entry } },
    }) as unknown as PlantProfiles;

  it('drops the app’s old figures and keeps the grower’s own', () => {
    const next = planReferenceEntryFixes(
      stored('fruit_tree', 'Mango', {
        growingSeason: 'Mar–Jul',
        fertilisingFrequencyDays: 60,
        wateringFrequencyDays: 11,
        description: 'By the well',
      })
    );
    expect(next?.fruit_tree.Mango).toEqual({
      name: 'Mango',
      plantType: 'fruit_tree',
      wateringFrequencyDays: 11,
      description: 'By the well',
    });
  });

  it('keeps a figure the grower changed', () => {
    const before = stored('vegetable', 'Snake Gourd', {
      spacingCm: 120,
      growingSeason: 'Summer (Mar–May)',
    });
    expect(planReferenceEntryFixes(before)).toBeNull();
  });

  it('stops a saved entry calling a toxic plant safe for pets', () => {
    const next = planReferenceEntryFixes(stored('herb', 'Mint', { petToxicity: false }));
    expect(next?.herb.Mint).not.toHaveProperty('petToxicity');
    expect(getPlantCareProfile('Mint', 'herb')?.petToxicity).toBe(true);
  });

  it('matches stage lengths whatever order they were stored in', () => {
    const next = planReferenceEntryFixes(
      stored('vegetable', 'Radish', {
        growthStageDurations: { mature: 8, vegetative: 15, seedling: 7 },
      })
    );
    expect(next?.vegetable.Radish).not.toHaveProperty('growthStageDurations');
  });

  it('corrects the Tamil name and variety list of Elephant Yam', () => {
    const next = planReferenceEntryFixes(
      stored('vegetable', 'Elephant Yam', {
        tamilName: 'கருணைக்கிழங்கு',
        varieties: ['Karunai Kizhangu', 'White Yam', 'Local'],
      })
    );
    expect(next?.vegetable['Elephant Yam']?.tamilName).toBe('சேனைக்கிழங்கு');
    expect(next?.vegetable['Elephant Yam']).not.toHaveProperty('varieties');
  });

  it('leaves a hidden entry, and changes nothing on a second run', () => {
    expect(
      planReferenceEntryFixes(
        stored('fruit_tree', 'Mango', { isDeleted: true, growingSeason: 'Mar–Jul' })
      )
    ).toBeNull();

    const everyOld = {} as PlantProfiles;
    for (const [, type, name, old] of oldRows) {
      everyOld[type] = { ...everyOld[type], [name]: { name, plantType: type, ...old } };
    }
    const once = planReferenceEntryFixes(everyOld);
    expect(once?.fruit_tree.Mango).toEqual({ name: 'Mango', plantType: 'fruit_tree' });
    expect(planReferenceEntryFixes(once ?? everyOld)).toBeNull();
  });
});

describe('plannedReferencePlantFix', () => {
  it.each(treesFed)(
    'moves %s from its old feeding interval to the guide’s',
    (_key, type, name, old) => {
      const plant = {
        plant_type: type,
        plant_variety: name,
        fertilising_frequency_days: old.fertilisingFrequencyDays ?? null,
      };
      const fixed = { ...plant, ...plannedReferencePlantFix(plant) };
      expect(manuringFor(fixed, fixed.fertilising_frequency_days)).not.toBeNull();
      expect(plannedReferencePlantFix(fixed)).toBeNull();
    }
  );

  it('leaves an interval the grower set, and a tree the guide does not cover', () => {
    const tree = { plant_type: 'fruit_tree', plant_variety: 'Mango' } as const;
    expect(plannedReferencePlantFix({ ...tree, fertilising_frequency_days: 45 })).toBeNull();
    expect(plannedReferencePlantFix({ ...tree, fertilising_frequency_days: null })).toBeNull();
    expect(
      plannedReferencePlantFix({ ...tree, plant_variety: 'Papaya', fertilising_frequency_days: 60 })
    ).toBeNull();
  });

  it('replaces a planting season stored as the harvest season', () => {
    const season = (type: PlantType, name: string, harvest_season: string): unknown =>
      plannedReferencePlantFix({ plant_type: type, plant_variety: name, harvest_season });

    expect(season('herb', 'Ginger', 'Year Round')).toEqual({ harvest_season: 'January–March' });
    // Dated from their planting day, so no season is stored.
    expect(season('vegetable', 'Carrot', 'Winter (Jan–Feb)')).toEqual({ harvest_season: null });
    expect(season('vegetable', 'Tomato', 'December–January and June–July')).toEqual({
      harvest_season: null,
    });
    // The grower's own choice.
    expect(season('herb', 'Ginger', 'Summer (Mar–May)')).toBeNull();
  });
});

describe('plannedFeedingTaskFix', () => {
  const mango = (overrides: Partial<Plant> = {}): Plant =>
    makePlant({
      id: 'p1',
      name: 'Mango',
      plant_variety: 'Mango',
      plant_type: 'fruit_tree',
      lifecycle_type: 'perennial',
      planting_date: '2018-07-01',
      created_at: '2026-01-05T06:00:00.000Z',
      fertilising_frequency_days: 60,
      last_fertilised_date: '2026-12-01',
      ...overrides,
    });
  const feeding = (overrides: Partial<TaskTemplate> = {}): TaskTemplate =>
    makeTaskTemplate({
      plant_id: 'p1',
      task_type: 'fertilise',
      frequency_days: 60,
      enabled: true,
      next_due_at: '2027-01-30T12:30:00.000Z',
      ...overrides,
    });
  const corrected = mango({ fertilising_frequency_days: 365 });

  it('moves the task to the next manuring months', () => {
    const patch = plannedFeedingTaskFix(feeding(), corrected, NOW);
    expect(patch?.frequency_days).toBe(365);
    expect(farmDateKey(patch?.next_due_at ?? '')).toBe('2027-09-01');
    expect(plannedFeedingTaskFix({ ...feeding(), ...patch }, corrected, NOW)).toBeNull();
  });

  it('leaves the grower’s own tasks and intervals, and tasks not running', () => {
    expect(plannedFeedingTaskFix(feeding({ source: 'manual' }), corrected, NOW)).toBeNull();
    expect(plannedFeedingTaskFix(feeding({ frequency_days: 40 }), corrected, NOW)).toBeNull();
    expect(plannedFeedingTaskFix(feeding({ enabled: false }), corrected, NOW)).toBeNull();
    expect(plannedFeedingTaskFix(feeding({ task_type: 'water' }), corrected, NOW)).toBeNull();
    expect(plannedFeedingTaskFix(feeding(), undefined, NOW)).toBeNull();
    expect(plannedFeedingTaskFix(feeding(), mango({ fertilising_enabled: false }), NOW)).toBeNull();
  });

  it('corrects a restored backup the same way', () => {
    const plants = withReferencePlantsCorrected([
      mango(),
      mango({ id: 'p2', fertilising_frequency_days: 45 }),
    ]);
    expect(plants.map((plant) => plant.fertilising_frequency_days)).toEqual([365, 45]);

    const tasks = [feeding(), feeding({ id: 't2', plant_id: 'p2', frequency_days: 45 })];
    const after = withFeedingTasksCorrected(tasks, plants, NOW);
    expect(after.map((task) => task.frequency_days)).toEqual([365, 45]);
    expect(after[1]).toBe(tasks[1]);
  });
});
