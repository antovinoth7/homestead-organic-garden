import {
  buildCarePlanRows,
  establishmentSchedule,
  scheduledPruningDays,
} from '@/utils/carePlanDisplay';
import type { CarePlanInput, CarePlanRow } from '@/utils/carePlanDisplay';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';

const baseInput: CarePlanInput = {
  sunlight: 'full_sun',
  waterRequirement: 'medium',
  soilType: 'red_laterite',
  preferredFertiliser: 'panchagavya',
  wateringEnabled: true,
  wateringFrequency: '3',
  fertilisingEnabled: true,
  fertilisingFrequency: '30',
};

const rowByKey = (input: CarePlanInput, key: string): CarePlanRow => {
  const row = buildCarePlanRows(input).find((r) => r.key === key);
  if (!row) throw new Error(`row ${key} missing`);
  return row;
};

describe('buildCarePlanRows', () => {
  it('maps a typical profile to labelled rows', () => {
    const rows = buildCarePlanRows(baseInput);
    expect(rows.map((r) => r.key)).toEqual([
      'sunlight',
      'waterNeeds',
      'watering',
      'feeding',
      'soil',
      'fertiliser',
    ]);
    expect(rowByKey(baseInput, 'sunlight').value).toBe('Full Sun');
    expect(rowByKey(baseInput, 'waterNeeds').value).toBe('Medium');
    expect(rowByKey(baseInput, 'watering').value).toBe('Every 3 days');
    expect(rowByKey(baseInput, 'feeding').value).toBe('Every 30 days');
    expect(rowByKey(baseInput, 'soil').value).toBe('Red Laterite (Seivaal)');
    expect(rowByKey(baseInput, 'fertiliser').value).toBe('Panchagavya');
  });

  it('shows friendly detail only for named cadences', () => {
    expect(rowByKey({ ...baseInput, wateringFrequency: '7' }, 'watering').detail).toBe('Weekly');
    expect(rowByKey({ ...baseInput, fertilisingFrequency: '30' }, 'feeding').detail).toBe(
      'Monthly'
    );
    // "Every 3 days" would just repeat the value line.
    expect(rowByKey(baseInput, 'watering').detail).toBeUndefined();
  });

  it('describes daily watering without a redundant unit', () => {
    expect(rowByKey({ ...baseInput, wateringFrequency: '1' }, 'watering').value).toBe('Every day');
  });

  it('uses "no task" copy when a schedule toggle is off', () => {
    const input = { ...baseInput, wateringEnabled: false, fertilisingEnabled: false };
    expect(rowByKey(input, 'watering').value).toBe('No task · rain-fed or manual');
    expect(rowByKey(input, 'feeding').value).toBe('No task · manual feeding only');
    expect(rowByKey(input, 'watering').detail).toBeUndefined();
  });

  it('falls back to "Not set" for an enabled schedule with no frequency', () => {
    expect(rowByKey({ ...baseInput, wateringFrequency: '' }, 'watering').value).toBe('Not set');
  });

  it('omits pruning unless requested, includes it when provided', () => {
    expect(buildCarePlanRows(baseInput).some((r) => r.key === 'pruning')).toBe(false);
    const withPruning = buildCarePlanRows({
      ...baseInput,
      pruningEnabled: true,
      pruningFrequency: '90',
    });
    expect(withPruning.find((r) => r.key === 'pruning')?.value).toBe('Every 90 days');
    const pruningOff = buildCarePlanRows({ ...baseInput, pruningEnabled: false });
    expect(pruningOff.find((r) => r.key === 'pruning')?.value).toBe('No pruning task scheduled');
  });

  it('appends growth stage and lifecycle only when provided', () => {
    const rows = buildCarePlanRows(baseInput);
    expect(rows.some((r) => r.key === 'growthStage')).toBe(false);
    expect(rows.some((r) => r.key === 'lifecycle')).toBe(false);

    const enriched = buildCarePlanRows({
      ...baseInput,
      growthStage: 'seedling',
      lifecycle: 'perennial',
    });
    expect(enriched.find((r) => r.key === 'growthStage')?.value).toBe('Seedling');
    expect(enriched.find((r) => r.key === 'lifecycle')?.value).toBe('Perennial');
  });
});

describe('pruning row', () => {
  it('says no task is scheduled when pruning is on but there is no interval', () => {
    // Not "Not set": with no interval sync creates no prune task at all.
    expect(
      rowByKey({ ...baseInput, pruningEnabled: true, pruningFrequency: '' }, 'pruning').value
    ).toBe('No pruning task scheduled');
  });
});

/**
 * Must mirror `resolveCareInterval`: an empty field saves null, and sync then
 * schedules the built-in profile's interval for the variety or plant type.
 */
describe('scheduledPruningDays', () => {
  it('uses the interval the farmer entered', () => {
    expect(scheduledPruningDays(true, '45', 'Tomato', 'vegetable')).toBe(45);
  });

  it('falls back to the variety profile when the field is empty', () => {
    expect(scheduledPruningDays(true, '', 'Tomato', 'vegetable')).toBe(21);
    expect(scheduledPruningDays(true, '', 'Mango', 'fruit_tree')).toBe(
      getPlantCareProfile('Mango', 'fruit_tree')?.pruningFrequencyDays
    );
  });

  it('falls back to the plant-type default with no variety chosen', () => {
    // The case that silently created a 21-day prune task behind "Not set".
    expect(scheduledPruningDays(true, '', '', 'herb')).toBe(21);
    expect(scheduledPruningDays(true, '', null, 'vegetable')).toBe(21);
  });

  it('is null for a variety whose profile carries no pruning interval', () => {
    // Turmeric's tips say "No pruning", and its profile omits the interval.
    expect(scheduledPruningDays(true, '', 'Turmeric', 'herb')).toBeNull();
  });

  it('is null when pruning is switched off, whatever the interval', () => {
    expect(scheduledPruningDays(false, '30', 'Tomato', 'vegetable')).toBeNull();
    expect(scheduledPruningDays(false, '', 'Tomato', 'vegetable')).toBeNull();
  });

  it('ignores an unusable entry and falls back', () => {
    expect(scheduledPruningDays(true, '0', 'Tomato', 'vegetable')).toBe(21);
  });
});

describe('watering row for a tree with an establishment schedule', () => {
  it('says how a young tree is watered instead of repeating the bearing interval', () => {
    const row = rowByKey(
      { ...baseInput, wateringFrequency: '17', establishment: { days: 1, years: 2 } },
      'watering'
    );
    expect(row.value).toBe('Every 17 days');
    expect(row.detail).toBe('Young trees: every day for the first 2 years');
    expect(
      rowByKey({ ...baseInput, establishment: { days: 3, years: 1 } }, 'watering').detail
    ).toBe('Young trees: every 3 days for the first year');
  });

  it('says nothing about young trees when watering is off', () => {
    const row = rowByKey(
      { ...baseInput, wateringEnabled: false, establishment: { days: 1, years: 2 } },
      'watering'
    );
    expect(row.detail).toBeUndefined();
  });

  it('reads the schedule off a profile only when both fields are set', () => {
    expect(establishmentSchedule(getPlantCareProfile('Mango', 'fruit_tree'))).toEqual({
      days: 1,
      years: 2,
    });
    expect(establishmentSchedule(getPlantCareProfile('Tomato', 'vegetable'))).toBeUndefined();
    expect(establishmentSchedule({ establishmentWateringFrequencyDays: 1 })).toBeUndefined();
    expect(establishmentSchedule(null)).toBeUndefined();
  });
});
