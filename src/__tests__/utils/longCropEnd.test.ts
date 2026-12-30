import {
  canStartRatoon,
  getLongCropEnd,
  longCropsToAsk,
  ratoonPatch,
  ratoonStartKey,
  type LongCropEnd,
} from '@/utils/longCropEnd';
import type { Plant, PlantType } from '@/types/database.types';
import { addDaysToDateKey, addMonthsToDateKey, farmDateTimeFromKey } from '@/utils/farmDate';
import { makePlant } from '../fixtures/plant.fixtures';

const TODAY = '2026-12-30';
const NOW = farmDateTimeFromKey(TODAY, 9)!;
const daysAgo = (days: number): string => addDaysToDateKey(TODAY, -days)!;
const monthsAgo = (months: number): string => addMonthsToDateKey(TODAY, -months)!;

const plantOf = (type: PlantType, name: string, overrides: Partial<Plant> = {}): Plant =>
  makePlant({
    id: name,
    name,
    plant_variety: name,
    plant_type: type,
    lifecycle_type: 'perennial',
    ...overrides,
  });

const banana = (variety: string | null, overrides: Partial<Plant> = {}): Plant =>
  plantOf('fruit_tree', 'Banana', {
    variety,
    planting_date: monthsAgo(13),
    last_harvest_date: daysAgo(4),
    ...overrides,
  });

const drumstick = (variety: string, overrides: Partial<Plant> = {}): Plant =>
  plantOf('vegetable', 'Drumstick', { variety, planting_date: monthsAgo(12), ...overrides });

describe('the ratoon question', () => {
  it('follows the harvest of a banana TNAU ratoons, with its advice', () => {
    const end = getLongCropEnd(banana('Poovan'), NOW);
    expect(end).toMatchObject({ question: 'ratoon', waitingDays: 4 });
    expect(end?.message).toContain('This harvest is over.');
    expect(end?.message).toContain('Maharashtra');
  });

  it('is not asked before the harvest', () => {
    expect(getLongCropEnd(banana('Poovan', { last_harvest_date: null }), NOW)).toBeNull();
    expect(canStartRatoon(banana('Poovan', { last_harvest_date: null }), NOW)).toBe(false);
  });

  it('is asked once the harvest time has passed with nothing logged', () => {
    const old = banana('Poovan', { planting_date: monthsAgo(30), last_harvest_date: null });
    expect(getLongCropEnd(old, NOW)?.message).toContain('usual harvest time has passed');
  });

  it.each(['Nendran', null])('leaves a banana of variety %s to the quiet button', (variety) => {
    expect(getLongCropEnd(banana(variety), NOW)).toBeNull();
    expect(canStartRatoon(banana(variety), NOW)).toBe(true);
  });

  it('waits for a drumstick to stop podding', () => {
    const picked = (days: number): LongCropEnd | null =>
      getLongCropEnd(drumstick('PKM 1', { last_harvest_date: daysAgo(days) }), NOW);
    expect(picked(10)).toBeNull();
    expect(picked(30)).toMatchObject({ question: 'ratoon', waitingDays: 9 });
  });

  it('never ratoons a perennial drumstick', () => {
    const local = drumstick('Local', { last_harvest_date: daysAgo(60) });
    expect(getLongCropEnd(local, NOW)).toBeNull();
    expect(canStartRatoon(local, NOW)).toBe(false);
  });

  it('is held back by "Still growing", and ends when the plant is finished', () => {
    const snoozed = banana('Poovan', { finish_snoozed_until: addDaysToDateKey(TODAY, 5) });
    expect(getLongCropEnd(snoozed, NOW)).toBeNull();
    expect(canStartRatoon(snoozed, NOW)).toBe(true);
    const over = banana('Poovan', { archived_at: '2026-12-29T06:00:00.000Z' });
    expect(getLongCropEnd(over, NOW)).toBeNull();
    expect(canStartRatoon(over, NOW)).toBe(false);
  });
});

describe('the replace question', () => {
  it('comes at the end of the last ratoon', () => {
    const second = banana('Poovan', {
      planting_date: monthsAgo(34),
      ratoon_number: 2,
      ratoon_started_on: monthsAgo(10),
    });
    expect(getLongCropEnd(second, NOW)).toMatchObject({ question: 'replace' });
    // The grower may still keep another.
    expect(canStartRatoon(second, NOW)).toBe(true);
  });

  it('allows Mauritius pineapple its extra ratoons', () => {
    const pineapple = (variety: string): Plant =>
      plantOf('fruit_tree', 'Pineapple', {
        variety,
        planting_date: '2023-08-01',
        ratoon_number: 2,
        ratoon_started_on: '2025-05-01',
        last_harvest_date: '2026-04-20',
      });
    expect(getLongCropEnd(pineapple('Kew'), NOW)?.question).toBe('replace');
    expect(getLongCropEnd(pineapple('Mauritius'), NOW)?.question).toBe('ratoon');
  });

  it('is asked about a papaya past 30 months, by its age', () => {
    const papaya = (months: number): Plant =>
      plantOf('fruit_tree', 'Papaya', { planting_date: monthsAgo(months) });
    expect(getLongCropEnd(papaya(29), NOW)).toBeNull();
    expect(getLongCropEnd(papaya(30), NOW)).toMatchObject({ question: 'replace', waitingDays: 0 });
    expect(getLongCropEnd(papaya(60), NOW)?.message).toBe(
      'It is 5 years old. This crop is usually replaced after 24 to 30 months.'
    );
  });

  it('is never asked of a tree no source gives a life for, or a plant of unknown age', () => {
    expect(
      getLongCropEnd(plantOf('fruit_tree', 'Mango', { planting_date: '1980-01-01' }), NOW)
    ).toBeNull();
    expect(getLongCropEnd(plantOf('fruit_tree', 'Papaya', { planting_date: null }), NOW)).toBeNull();
  });
});

describe('longCropsToAsk', () => {
  it('puts the longest waiting first', () => {
    const plants = [
      banana('Poovan'),
      plantOf('fruit_tree', 'Papaya', { planting_date: monthsAgo(40) }),
      plantOf('fruit_tree', 'Mango', { planting_date: monthsAgo(100) }),
    ];
    expect(longCropsToAsk(plants, NOW).map(({ plant }) => plant.id)).toEqual(['Papaya', 'Banana']);
  });
});

describe('starting a ratoon', () => {
  it('counts from the harvest, when the sucker took over', () => {
    expect(ratoonStartKey(banana('Poovan', { last_harvest_date: daysAgo(40) }), NOW)).toBe(
      daysAgo(40)
    );
  });

  it('counts from today for a tree cut back now, or when no harvest was logged', () => {
    expect(ratoonStartKey(drumstick('PKM 1', { last_harvest_date: daysAgo(40) }), NOW)).toBe(TODAY);
    expect(ratoonStartKey(banana('Poovan', { last_harvest_date: null }), NOW)).toBe(TODAY);
  });

  it('counts from today when the ratoon would already be past its harvest', () => {
    const longAgo = banana('Poovan', {
      planting_date: monthsAgo(40),
      last_harvest_date: monthsAgo(26),
    });
    expect(ratoonStartKey(longAgo, NOW)).toBe(TODAY);
  });

  it('starts the next round and clears the pin, the wait and the question', () => {
    const plant = banana('Poovan', { ratoon_number: 1, growth_stage_pinned: 'fruiting' });
    const patch = ratoonPatch(plant, NOW);
    expect(patch).toEqual({
      ratoon_number: 2,
      ratoon_started_on: daysAgo(4),
      growth_stage_pinned: null,
      finish_snoozed_until: null,
    });
    expect(getLongCropEnd({ ...plant, ...patch }, NOW)).toBeNull();
  });
});
