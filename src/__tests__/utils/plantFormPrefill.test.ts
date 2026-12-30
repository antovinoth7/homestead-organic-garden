import type { PlantFormPrefill } from '@/types/navigation.types';
import { farmDateTimeFromKey } from '@/utils/farmDate';
import {
  nextCropPrefill,
  plantAgainPrefill,
  plantFormSeeds,
  prefillPlantFields,
} from '@/utils/plantFormPrefill';
import { makePlant } from '../fixtures/plant.fixtures';

/** What `BedCreationWizardScreen` passes: a bed and no space, type or date. */
const FROM_WIZARD: PlantFormPrefill = {
  name: 'Amaranthus',
  variety: null,
  bedId: 'b1',
  bedName: 'Bed 1',
  bedLayer: 'ground_cover',
  spacingCm: 15,
  sunlight: 'partial_sun',
  parentLocation: 'North plot',
  childLocation: 'East',
};

const NOW = farmDateTimeFromKey('2026-12-27', 1)!;
const BEDS = [{ id: 'b1', name: 'Bed 1 (renamed)' }];

const pastTomato = makePlant({
  id: 'old',
  name: 'Tomato #2',
  plant_type: 'vegetable',
  plant_variety: 'Tomato',
  variety: 'PKM 1',
  space_type: 'bed',
  bed_id: 'b1',
  bed_name: 'Bed 1',
  bed_layer: 'understory',
  spacing_cm: 60,
  location: 'North plot - East',
  landmarks: 'By the well',
  sunlight: 'full_sun',
  planting_date: '2026-05-01',
  notes: 'Leaf curl in July',
  photo_url: 'file:///old.jpg',
  photo_filename: 'old.jpg',
  archived_at: '2026-10-01T06:00:00.000Z',
  cleared_date: '2026-10-01',
  finish_reason: 'harvested',
});

describe('plantFormSeeds', () => {
  it('leaves a blank form as it was', () => {
    expect(plantFormSeeds()).toEqual({
      plantType: 'vegetable',
      plantVariety: '',
      variety: '',
      spaceType: 'ground',
      parentLocation: '',
      childLocation: '',
      landmarks: '',
      bedId: '',
      bedName: '',
      potSize: '',
      plantingDate: '',
      sunlight: 'full_sun',
    });
  });

  it('puts a plant from the bed wizard in its bed, typed by name and undated', () => {
    expect(plantFormSeeds(FROM_WIZARD)).toEqual({
      plantType: 'spinach',
      plantVariety: 'Amaranthus',
      variety: '',
      spaceType: 'bed',
      parentLocation: 'North plot',
      childLocation: 'East',
      landmarks: '',
      bedId: 'b1',
      bedName: 'Bed 1',
      potSize: '',
      plantingDate: '',
      sunlight: 'partial_sun',
    });
  });
});

describe('plantAgainPrefill', () => {
  it('is the same crop in the same place, planted today', () => {
    // 1 AM in Tamil Nadu is still the day before in UTC.
    expect(plantFormSeeds(plantAgainPrefill(pastTomato, BEDS, NOW))).toEqual({
      plantType: 'vegetable',
      plantVariety: 'Tomato',
      variety: 'PKM 1',
      spaceType: 'bed',
      parentLocation: 'North plot',
      childLocation: 'East',
      landmarks: 'By the well',
      bedId: 'b1',
      bedName: 'Bed 1 (renamed)',
      potSize: '',
      plantingDate: '2026-12-27',
      sunlight: 'full_sun',
    });
  });

  it("does not carry the finished crop's own history", () => {
    const text = JSON.stringify(plantAgainPrefill(pastTomato, BEDS, NOW));
    expect(text).not.toMatch(/old\.jpg|Leaf curl|Tomato #2|2026-05-01|harvested/);
  });

  it('leaves out a bed deleted since, with its place in it', () => {
    const prefill = plantAgainPrefill(pastTomato, [], NOW);
    expect(prefill).toMatchObject({ spaceType: 'bed', parentLocation: 'North plot' });
    for (const key of ['bedId', 'bedName', 'bedLayer', 'spacingCm']) {
      expect(prefill).not.toHaveProperty(key);
    }
  });

  it('keeps a pot, and a bed that is only a name', () => {
    const pot = makePlant({ space_type: 'pot', pot_size: '12', bed_id: null });
    expect(plantFormSeeds(plantAgainPrefill(pot, BEDS, NOW))).toMatchObject({
      spaceType: 'pot',
      potSize: '12',
      bedId: '',
    });
    const named = makePlant({ space_type: 'bed', bed_id: null, bed_name: 'Back bed' });
    expect(plantFormSeeds(plantAgainPrefill(named, BEDS, NOW))).toMatchObject({
      bedId: '',
      bedName: 'Back bed',
    });
  });
});

describe('nextCropPrefill', () => {
  const bed = {
    id: 'b1',
    name: 'North bed',
    sunlight: 'partial_sun',
    parent_location: 'Home',
    child_location: null,
    is_resting: false,
  } as const;

  it('puts the crop in its bed, planted today', () => {
    const now = farmDateTimeFromKey('2026-12-30', 9)!;
    expect(plantFormSeeds(nextCropPrefill('Radish', bed, now))).toMatchObject({
      plantType: 'vegetable',
      plantVariety: 'Radish',
      spaceType: 'bed',
      bedId: 'b1',
      bedName: 'North bed',
      parentLocation: 'Home',
      childLocation: '',
      sunlight: 'partial_sun',
      plantingDate: '2026-12-30',
    });
  });

  it('leaves the planting date open while the bed rests', () => {
    expect(nextCropPrefill('Radish', { ...bed, is_resting: true }).plantingDate).toBe('');
  });
});

describe('prefillPlantFields', () => {
  it("saves the wizard's layer and spacing", () => {
    expect(prefillPlantFields(FROM_WIZARD, 'bed')).toEqual({
      bed_layer: 'ground_cover',
      spacing_cm: 15,
    });
  });

  it('replants a row as a row, unless it moved to a pot', () => {
    const row = { ...pastTomato, record_kind: 'row' as const, plant_count: 12 };
    const prefill = plantAgainPrefill(row, BEDS, NOW);
    expect(prefillPlantFields(prefill, 'bed')).toEqual({
      bed_layer: 'understory',
      spacing_cm: 60,
      record_kind: 'row',
      plant_count: 12,
    });
    expect(prefillPlantFields(prefill, 'pot')).not.toHaveProperty('plant_count');
  });

  it('adds nothing, not even undefined, without a bed or a prefill', () => {
    expect(Object.keys(prefillPlantFields(undefined, 'ground'))).toEqual([]);
    expect(Object.keys(prefillPlantFields(plantAgainPrefill(pastTomato, [], NOW), 'bed'))).toEqual(
      []
    );
  });
});
