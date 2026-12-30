import { getSmartNextCrops } from '@/config/beds/bedPlantCatalog';
import { cropFamilyFromName } from '@/utils/cropFamilyFromName';
import type { Bed, BedType, CropFamily, Plant } from '@/types/database.types';
import { makePlant } from '../../fixtures/plant.fixtures';

const JULY = new Date(2026, 6, 15);
const JANUARY = new Date(2027, 0, 15);

function makeBed(overrides: Partial<Bed> = {}): Bed {
  return {
    id: 'b1',
    user_id: 'u1',
    name: 'Test',
    type: 'root_legume' as BedType,
    dimensions: { width_m: 1.2, length_m: 3.0, area_sqm: 3.6 },
    sunlight: 'full_sun',
    soil_type: 'garden_soil',
    slope: 'flat',
    wind: 'moderate',
    pest_history: [],
    is_raised_bed: true,
    is_permanent: false,
    is_deleted: false,
    created_at: '2025-01-01',
    updated_at: '2025-01-01',
    ...overrides,
  };
}

/** Every suggestion, whichever group it is in. */
const suggest = (bed: Bed, plants: Plant[] = [], date = JULY): string[] => {
  const { plantNow, alsoSuits } = getSmartNextCrops(bed, plants, { zoneId: 'southern', date });
  return [...plantNow, ...alsoSuits];
};

describe('getSmartNextCrops', () => {
  it('excludes crops already planted in the bed, by crop and not by nickname', () => {
    const radish = makePlant({ name: 'Radish #2', plant_variety: 'Radish' });
    expect(suggest(makeBed())).toContain('Radish');
    expect(suggest(makeBed(), [radish])).not.toContain('Radish');
  });

  it('excludes crops whose family repeats the previous crop family', () => {
    const bed = makeBed({ prev_crop_family: 'legume' as CropFamily });
    // No suggested crop should be a legume (same family as last season).
    for (const name of suggest(bed)) {
      expect(cropFamilyFromName(name)).not.toBe('legume');
    }
  });

  it('excludes antagonists of current plants', () => {
    // Onion is an antagonist of Cowpea and Beans (companionRules).
    const onion = makePlant({ name: 'Onion', plant_variety: 'Onion', crop_family: 'allium' });
    expect(suggest(makeBed(), [], JANUARY)).toContain('Cowpea');
    expect(suggest(makeBed(), [onion], JANUARY)).not.toContain('Cowpea');
  });

  it('surfaces a legume first when the bed expects legumes and coverage is low', () => {
    // root_legume, no plants → 0% legume coverage
    const { plantNow } = getSmartNextCrops(makeBed(), [], { zoneId: 'southern', date: JULY });
    expect(cropFamilyFromName(plantNow[0]!)).toBe('legume');
  });

  it('caps each group at five', () => {
    const { plantNow, alsoSuits } = getSmartNextCrops(makeBed(), [], {
      zoneId: 'southern',
      date: JULY,
    });
    expect(plantNow.length).toBeLessThanOrEqual(5);
    expect(alsoSuits).toHaveLength(5);
  });

  it('splits crops by the planting calendar and leaves out those out of season', () => {
    const inJuly = getSmartNextCrops(makeBed(), [], { zoneId: 'southern', date: JULY });
    // Cluster beans are sown July-August, radish all year; cowpea in January-February.
    expect(inJuly.plantNow).toEqual(['Cluster Beans', 'Radish']);
    expect(inJuly.alsoSuits).toContain('Groundnut');
    expect([...inJuly.plantNow, ...inJuly.alsoSuits]).not.toContain('Cowpea');

    const inJanuary = getSmartNextCrops(makeBed(), [], { zoneId: 'southern', date: JANUARY });
    expect(inJanuary.plantNow).toEqual(['Cowpea', 'Radish']);
  });

  it('knows the planting months of long crops, and where they grow', () => {
    const spice = makeBed({ type: 'spice' });
    const may = new Date(2026, 4, 15);
    expect(getSmartNextCrops(spice, [], { zoneId: 'southern', date: may }).plantNow).toEqual([
      'Ginger',
      'Turmeric',
    ]);
    // Cardamom is planted from June, on the hills only.
    const all = (zoneId: 'southern' | 'hilly'): string[] =>
      Object.values(getSmartNextCrops(spice, [], { zoneId, date: JULY })).flat();
    expect(all('hilly')).toContain('Cardamom');
    expect(all('southern')).not.toContain('Cardamom');
  });

  it('judges no month without a district, or once the sources are due a review', () => {
    const noZone = getSmartNextCrops(makeBed(), [], { zoneId: null, date: JULY });
    expect(noZone.plantNow).toEqual([]);
    expect(noZone.alsoSuits).toHaveLength(5);
    const expired = getSmartNextCrops(makeBed(), [], {
      zoneId: 'southern',
      date: new Date(2029, 6, 15),
    });
    expect(expired.plantNow).toEqual([]);
  });
});
