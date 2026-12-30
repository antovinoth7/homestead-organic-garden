import { firstLeafCutKey, leafHarvestInterval } from '@/utils/leafHarvest';
import type { Plant, PlantType } from '@/types/database.types';
import { farmDateTimeFromKey } from '@/utils/farmDate';
import { makePlant } from '../fixtures/plant.fixtures';

const NOW = farmDateTimeFromKey('2026-12-30', 9)!;

const perennial = (type: PlantType, variety: string, overrides: Partial<Plant> = {}): Plant =>
  makePlant({
    name: variety,
    plant_variety: variety,
    plant_type: type,
    lifecycle_type: 'perennial',
    planting_date: '2026-11-01',
    ...overrides,
  });

describe('leafHarvestInterval', () => {
  it.each([
    ['herb', 'Mint'],
    ['herb', 'Tulsi'],
    ['herb', 'Betel Leaf'],
    ['spinach', 'Water Spinach'],
  ] as const)('gives a %s (%s) the default cadence', (type, variety) => {
    expect(leafHarvestInterval(perennial(type, variety), NOW)).toBe(14);
  });

  it('cuts curry leaf every four months, then every three from the fourth year', () => {
    const curryLeaf = (planting_date: string): number | null =>
      leafHarvestInterval(perennial('herb', 'Curry Leaf', { planting_date }), NOW);
    expect(curryLeaf('2025-01-01')).toBe(120);
    expect(curryLeaf('2023-12-31')).toBe(120);
    expect(curryLeaf('2023-12-30')).toBe(90);
  });

  it.each([
    ['fruit_tree', 'Banana'],
    ['fruit_tree', 'Cashew'],
    ['herb', 'Black Pepper'],
    ['herb', 'Ginger'],
    ['flower', 'Jasmine'],
    ['vegetable', 'Drumstick'],
  ] as const)('gives a %s (%s) none', (type, variety) => {
    expect(leafHarvestInterval(perennial(type, variety), NOW)).toBeNull();
  });

  it('keeps the task of a herb the grower added, but not of any other plant', () => {
    expect(leafHarvestInterval(perennial('herb', 'My Village Herb'), NOW)).toBe(14);
    expect(leafHarvestInterval(perennial('shrub', 'My Hedge'), NOW)).toBeNull();
  });

  it('gives a one-season crop none', () => {
    expect(
      leafHarvestInterval(perennial('herb', 'Mint', { lifecycle_type: 'annual' }), NOW)
    ).toBeNull();
  });
});

describe('firstLeafCutKey', () => {
  it.each([
    ['herb', 'Curry Leaf', '2027-09-01'],
    ['herb', 'Mint', '2026-12-01'],
  ] as const)('dates the first cut of a %s (%s)', (type, variety, expected) => {
    expect(firstLeafCutKey(perennial(type, variety))).toBe(expected);
  });

  it('is unknown without a planting date', () => {
    expect(firstLeafCutKey(perennial('herb', 'Mint', { planting_date: null }))).toBeNull();
  });
});
