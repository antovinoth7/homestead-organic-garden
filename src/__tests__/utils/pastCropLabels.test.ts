import {
  cropAgeLabel,
  cropPlaceLabel,
  cropSpanLabel,
  cropVarietyLabel,
} from '@/utils/pastCropLabels';
import { farmDateTimeFromKey } from '@/utils/farmDate';
import { makePlant } from '../fixtures/plant.fixtures';

describe('cropVarietyLabel', () => {
  it('names the crop and cultivar, without repeating the plant name', () => {
    expect(
      cropVarietyLabel(makePlant({ name: 'Tomato #2', plant_variety: 'Tomato', variety: 'PKM 1' }))
    ).toBe('Tomato · PKM 1');
    expect(
      cropVarietyLabel(makePlant({ name: 'Tomato', plant_variety: 'Tomato', variety: null }))
    ).toBe('');
  });
});

describe('cropPlaceLabel', () => {
  it('puts the bed or pot before the plot', () => {
    const location = 'North plot - Terrace';
    expect(cropPlaceLabel(makePlant({ space_type: 'bed', bed_name: 'Bed 3', location }))).toBe(
      'Bed 3 · North plot - Terrace'
    );
    expect(cropPlaceLabel(makePlant({ space_type: 'pot', location }))).toBe(
      'Pot · North plot - Terrace'
    );
    expect(cropPlaceLabel(makePlant({ space_type: 'ground', location }))).toBe(location);
  });
});

describe('cropSpanLabel', () => {
  const over = { archived_at: '2026-06-04T06:00:00.000Z', cleared_date: '2026-06-04' };

  it('runs from planting to finish', () => {
    expect(cropSpanLabel(makePlant({ ...over, planting_date: '2026-01-12' }))).toMatch(
      /^12 Jan 2026 – 4 Jun\w* 2026$/
    );
  });

  it('gives only the finish when the planting date is unknown', () => {
    expect(cropSpanLabel(makePlant({ ...over, planting_date: null, sow_date: null }))).toMatch(
      /^Finished 4 Jun/
    );
  });
});

it('ages a growing crop in farm days', () => {
  const plant = makePlant({ planting_date: '2026-01-12' });
  // 1 AM in Tamil Nadu is still the day before in UTC.
  expect(cropAgeLabel(plant, farmDateTimeFromKey('2026-01-22', 1)!)).toBe(
    'Planted 12 Jan 2026, 10 days ago'
  );
});
