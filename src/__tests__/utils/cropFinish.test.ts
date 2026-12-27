import {
  bedEffectOfBringBack,
  bedEffectOfFinish,
  cropsAwaitingFinish,
  defaultFinishReason,
  finishDateKey,
  finishSnoozeUntil,
  getCropFinishDue,
  groupPastCropsByYear,
  resolveFinishDate,
  wasFinishedByDelete,
} from '@/utils/cropFinish';
import type { Plant } from '@/types/database.types';
import { addDaysToDateKey, farmDateTimeFromKey } from '@/utils/farmDate';
import { makePlant } from '../fixtures/plant.fixtures';

const TODAY = '2026-12-27';
const NOW = farmDateTimeFromKey(TODAY, 9)!;
const daysAgo = (days: number): string => addDaysToDateKey(TODAY, -days)!;

const crop = (variety: string, age: number, overrides: Partial<Plant> = {}): Plant =>
  makePlant({
    name: variety,
    plant_variety: variety,
    lifecycle_type: 'annual',
    planting_date: daysAgo(age),
    ...overrides,
  });

const finished = (id: string, clearedDate: string, overrides: Partial<Plant> = {}): Plant =>
  makePlant({
    id,
    name: id,
    cleared_date: clearedDate,
    archived_at: `${clearedDate}T06:00:00.000Z`,
    ...overrides,
  });

describe('getCropFinishDue', () => {
  // The app asks only after the crop's own season plus a margin: longer for a
  // fruiting crop, which is picked for weeks after its first harvest.
  it.each([
    ['Tomato', 'vegetable', 140],
    ['Amaranthus', 'spinach', 59],
    ['Onion', 'vegetable', 126],
  ] as const)('asks about %s only once its season and margin are over', (name, type, askAfter) => {
    const at = (age: number): unknown =>
      getCropFinishDue(crop(name, age, { plant_type: type }), NOW);
    expect(at(askAfter)).toBeNull();
    expect(at(askAfter + 1)).toEqual({ daysSincePlanting: askAfter + 1, daysPastSeason: 1 });
  });

  it('asks about a biennial and an annual, never a perennial or permanent plant', () => {
    const due = (lifecycle: Plant['lifecycle_type']): boolean =>
      getCropFinishDue(crop('Tomato', 900, { lifecycle_type: lifecycle }), NOW) !== null;
    expect(due('annual')).toBe(true);
    expect(due('biennial')).toBe(true);
    expect(due('perennial')).toBe(false);
    expect(due('permanent')).toBe(false);
  });

  it.each([
    ['Ginger', 'herb'],
    ['Turmeric', 'herb'],
    ['Tapioca', 'vegetable'],
    ['Taro', 'vegetable'],
    ['Elephant Yam', 'vegetable'],
    ['Sweet Potato', 'vegetable'],
    ['Garlic', 'vegetable'],
    ['Shallot', 'vegetable'],
  ] as const)('asks about %s, a perennial lifted after one season', (name, type) => {
    const plant = crop(name, 500, { plant_type: type, lifecycle_type: 'perennial' });
    expect(getCropFinishDue(plant, NOW)).not.toBeNull();
  });

  it('derives the lifecycle when the record has none', () => {
    expect(getCropFinishDue(crop('Tomato', 400, { lifecycle_type: null }), NOW)).not.toBeNull();
    expect(
      getCropFinishDue(crop('Curry Leaf', 4000, { lifecycle_type: null, plant_type: 'herb' }), NOW)
    ).toBeNull();
  });

  it('holds back while the crop is still being harvested', () => {
    expect(getCropFinishDue(crop('Tomato', 200, { last_harvest_date: daysAgo(20) }), NOW)).toBeNull();
    expect(
      getCropFinishDue(crop('Tomato', 200, { last_harvest_date: daysAgo(21) }), NOW)
    ).not.toBeNull();
  });

  it('holds back until the snooze date, then asks again', () => {
    expect(
      getCropFinishDue(crop('Tomato', 200, { finish_snoozed_until: daysAgo(-1) }), NOW)
    ).toBeNull();
    expect(
      getCropFinishDue(crop('Tomato', 200, { finish_snoozed_until: TODAY }), NOW)
    ).not.toBeNull();
    expect(finishSnoozeUntil(NOW)).toBe('2027-01-26');
  });

  it('does not ask without a planting date, or about a finished or deleted plant', () => {
    expect(getCropFinishDue(crop('Tomato', 200, { planting_date: null }), NOW)).toBeNull();
    expect(
      getCropFinishDue(crop('Tomato', 200, { archived_at: '2026-12-01T00:00:00.000Z' }), NOW)
    ).toBeNull();
    expect(getCropFinishDue(crop('Tomato', 200, { is_deleted: true }), NOW)).toBeNull();
  });

  it('falls back to the sowing date of a crop started in a bed', () => {
    const plant = crop('Tomato', 0, { planting_date: null, sow_date: daysAgo(200) });
    expect(getCropFinishDue(plant, NOW)).not.toBeNull();
  });
});

describe('cropsAwaitingFinish', () => {
  it('lists the longest-waiting crop first and leaves the rest out', () => {
    const plants = [
      crop('Tomato', 160, { id: 'recent' }),
      crop('Tomato', 700, { id: 'oldest' }),
      crop('Tomato', 30, { id: 'growing' }),
      crop('Tomato', 300, { id: 'middle' }),
    ];
    expect(cropsAwaitingFinish(plants, NOW).map((p) => p.id)).toEqual([
      'oldest',
      'middle',
      'recent',
    ]);
  });
});

describe('finish date', () => {
  it('keeps a real past date and turns anything else into today', () => {
    expect(resolveFinishDate('2024-03-10', NOW)).toBe('2024-03-10');
    expect(resolveFinishDate('2027-01-01', NOW)).toBe(TODAY);
    expect(resolveFinishDate('soon', NOW)).toBe(TODAY);
    expect(resolveFinishDate(undefined, NOW)).toBe(TODAY);
  });

  it('is the farm date early in the morning, when UTC is still on the day before', () => {
    expect(resolveFinishDate(undefined, new Date('2026-12-26T20:00:00.000Z'))).toBe('2026-12-27');
  });

  it('reads the finish date, else the day the record was closed', () => {
    expect(finishDateKey(finished('a', '2025-02-01'))).toBe('2025-02-01');
    expect(
      finishDateKey(makePlant({ archived_at: '2025-02-01T20:00:00.000Z', cleared_date: null }))
    ).toBe('2025-02-02');
    expect(finishDateKey(makePlant())).toBeNull();
  });
});

describe('bedEffectOfFinish', () => {
  const tomato = crop('Tomato', 160, {
    id: 'tomato',
    bed_id: 'b1',
    crop_family: 'solanaceae',
    harvest_season: 'Summer',
  });
  const bed = { is_permanent: false };

  it('rests an emptied bed for 30 days from the finish date', () => {
    const effect = (finishedOn: string): unknown =>
      bedEffectOfFinish({ plant: tomato, finishedOn, bed, bedPlants: [tomato], now: NOW });
    expect(effect(TODAY)).toEqual({
      updates: { prev_crop_family: 'solanaceae', prev_crop_season: 'Summer' },
      restDays: 30,
    });
    expect(effect(daysAgo(10))).toMatchObject({ restDays: 20 });
    expect(effect(daysAgo(30))).toMatchObject({ restDays: null });
  });

  it('does not rest a bed that still grows something, or a permanent one', () => {
    const basil = crop('Basil', 20, { id: 'basil', bed_id: 'b1' });
    const input = { plant: tomato, finishedOn: TODAY, bed, now: NOW };
    expect(bedEffectOfFinish({ ...input, bedPlants: [tomato, basil] }).restDays).toBeNull();
    expect(
      bedEffectOfFinish({
        ...input,
        bedPlants: [tomato, { ...basil, archived_at: '2026-12-01T00:00:00.000Z' }],
      }).restDays
    ).toBe(30);
    expect(
      bedEffectOfFinish({ ...input, bed: { is_permanent: true }, bedPlants: [tomato] }).restDays
    ).toBeNull();
  });

  it('leaves the rotation history of a later crop alone', () => {
    const beans = finished('beans', '2026-06-01', { crop_family: 'legume' });
    expect(
      bedEffectOfFinish({
        plant: tomato,
        finishedOn: '2025-05-01',
        bed,
        bedPlants: [tomato, beans],
        now: NOW,
      }).updates
    ).toEqual({});
  });
});

describe('defaultFinishReason', () => {
  it('presumes a harvest only for a crop of one season', () => {
    expect(defaultFinishReason(crop('Tomato', 200))).toBe('harvested');
    // Perennial by botany, lifted whole after one season.
    expect(defaultFinishReason(crop('Turmeric', 200, { lifecycle_type: 'perennial' }))).toBe(
      'harvested'
    );
    expect(defaultFinishReason(crop('Curry Leaf', 900, { lifecycle_type: 'perennial' }))).toBeNull();
    expect(defaultFinishReason(crop('Mango', 900, { lifecycle_type: 'permanent' }))).toBeNull();
  });
});

describe('bedEffectOfBringBack', () => {
  const tomato = crop('Tomato', 160, { id: 'tomato', crop_family: 'solanaceae' });

  it('ends the rest and returns rotation to the crop before', () => {
    const beans = finished('beans', '2026-06-01', {
      crop_family: 'legume',
      harvest_season: 'Summer',
    });
    const okra = finished('okra', '2025-06-01', { crop_family: 'malvaceae' });
    expect(
      bedEffectOfBringBack({
        plant: tomato,
        bed: { is_resting: true, prev_crop_family: 'solanaceae' },
        bedPlants: [tomato, okra, beans],
      })
    ).toEqual({
      updates: { prev_crop_family: 'legume', prev_crop_season: 'Summer' },
      endRest: true,
    });
  });

  it('does not touch a family another crop or the grower set', () => {
    expect(
      bedEffectOfBringBack({
        plant: tomato,
        bed: { is_resting: false, prev_crop_family: 'legume' },
        bedPlants: [tomato],
      })
    ).toEqual({ updates: {}, endRest: false });
  });
});

describe('wasFinishedByDelete', () => {
  const at = '2026-10-01T06:00:00.000Z';

  it('recognises the old delete, which finished the plant moments before', () => {
    expect(wasFinishedByDelete({ archived_at: at, deleted_at: '2026-10-01T06:00:20.000Z' })).toBe(
      true
    );
  });

  it('leaves a crop the grower finished alone', () => {
    expect(wasFinishedByDelete({ archived_at: at, deleted_at: '2026-11-01T06:00:00.000Z' })).toBe(
      false
    );
    expect(
      wasFinishedByDelete({
        archived_at: at,
        deleted_at: '2026-10-01T06:00:20.000Z',
        finish_reason: 'died',
      })
    ).toBe(false);
    expect(wasFinishedByDelete({ archived_at: null, deleted_at: at })).toBe(false);
  });
});

describe('groupPastCropsByYear', () => {
  it('groups by the year a crop ended, newest first, leaving live and deleted plants out', () => {
    const groups = groupPastCropsByYear([
      finished('old', '2024-05-01'),
      finished('early', '2026-01-10'),
      makePlant({ id: 'live' }),
      finished('late', '2026-11-10'),
      finished('gone', '2026-11-11', { is_deleted: true }),
    ]);
    expect(groups.map((g) => [g.year, g.plants.map((p) => p.id)])).toEqual([
      ['2026', ['late', 'early']],
      ['2024', ['old']],
    ]);
  });
});
