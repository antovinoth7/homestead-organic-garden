import { harvestLines, monthOfDateKey, monthSpansLabel } from '@/utils/harvestLabels';
import type { Plant, PlantType } from '@/types/database.types';
import { farmDateTimeFromKey } from '@/utils/farmDate';
import { makePlant } from '../fixtures/plant.fixtures';

const NOW = farmDateTimeFromKey('2026-12-30', 9)!;

const plantOf = (type: PlantType, variety: string, overrides: Partial<Plant> = {}): Plant =>
  makePlant({
    name: variety,
    plant_variety: variety,
    plant_type: type,
    lifecycle_type: type === 'fruit_tree' ? 'permanent' : 'annual',
    ...overrides,
  });

describe('month wording', () => {
  it('spells out ranges, single months and more than one season', () => {
    expect(monthSpansLabel([[3, 6]])).toBe('March to June');
    expect(
      monthSpansLabel([
        [5, 5],
        [11, 3],
      ])
    ).toBe('May, November to March');
    expect(monthOfDateKey('2026-06-30')).toBe('June');
  });
});

describe('harvestLines', () => {
  it('gives an old tree its months, not a first-harvest date years past', () => {
    const mango = plantOf('fruit_tree', 'Mango', {
      planting_date: '2010-07-01',
      expected_harvest_date: '2014-06-30',
    });
    expect(harvestLines(mango, NOW)).toEqual(['Harvest months: March to June']);
  });

  it('adds the first harvest of a young tree', () => {
    const cashew = plantOf('fruit_tree', 'Cashew', { planting_date: '2026-07-15' });
    expect(harvestLines(cashew, NOW)).toEqual([
      'Harvest months: March to May',
      'First harvest: around 15 Jul 2029',
    ]);
  });

  it('gives a crop lifted once its range, and nothing once it is harvested', () => {
    const ginger = plantOf('herb', 'Ginger', {
      lifecycle_type: 'perennial',
      planting_date: '2026-05-10',
    });
    expect(harvestLines(ginger, NOW)).toEqual(['Expected: 10 Jan 2027 to 10 Feb 2027']);
    expect(harvestLines({ ...ginger, last_harvest_date: '2027-01-12' }, NOW)).toEqual([]);
  });

  it('says nothing for a tree with no source and no known age', () => {
    expect(harvestLines(plantOf('fruit_tree', 'Rambutan', { planting_date: null }), NOW)).toEqual(
      []
    );
  });
});
