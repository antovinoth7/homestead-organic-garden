import {
  cropsInSeason,
  daysUntilHarvest,
  firstHarvestKey,
  getHarvestRound,
  getHarvestWindow,
  harvestSpansOf,
  type HarvestPhase,
} from '@/utils/harvestWindow';
import type { Plant, PlantType } from '@/types/database.types';
import { farmDateTimeFromKey } from '@/utils/farmDate';
import { makePlant } from '../fixtures/plant.fixtures';

const on = (key: string): Date => farmDateTimeFromKey(key, 9)!;

const plantOf = (type: PlantType, variety: string, overrides: Partial<Plant> = {}): Plant =>
  makePlant({
    name: variety,
    plant_variety: variety,
    plant_type: type,
    lifecycle_type: type === 'fruit_tree' ? 'permanent' : 'annual',
    ...overrides,
  });

describe('a tree with a yearly season', () => {
  const mango = plantOf('fruit_tree', 'Mango', { planting_date: '2010-07-01' });

  it('opens every year, however long ago it was planted', () => {
    for (const year of [2025, 2026, 2027]) {
      expect(getHarvestWindow(mango, { now: on(`${year}-03-01`) })).toEqual({
        kind: 'season',
        phase: 'open',
        opensOn: `${year}-03-01`,
        closesOn: `${year}-06-30`,
        isRepeatPicking: false,
      });
    }
  });

  it('is never late: once the season is over it waits for the next', () => {
    expect(getHarvestWindow(mango, { now: on('2026-07-01') })).toMatchObject({
      phase: 'upcoming',
      opensOn: '2027-03-01',
    });
  });

  it('is cleared by a harvest until next year', () => {
    const now = on('2026-05-10');
    expect(getHarvestWindow(mango, { now, harvestedKey: '2026-04-02' })).toMatchObject({
      phase: 'upcoming',
      opensOn: '2027-03-01',
    });
    // Last year's harvest says nothing about this year's.
    expect(getHarvestWindow(mango, { now, harvestedKey: '2025-04-02' })?.phase).toBe('open');
  });

  it("reads the plant's own harvest date as well as the one passed in", () => {
    const picked = { ...mango, last_harvest_date: '2026-04-02T06:30:00.000Z' };
    expect(getHarvestWindow(picked, { now: on('2026-05-10') })?.phase).toBe('upcoming');
  });

  it('waits until the tree is old enough to bear', () => {
    // Cashew bears from the third year, and is picked March to May.
    const cashew = plantOf('fruit_tree', 'Cashew', { planting_date: '2024-07-15' });
    expect(firstHarvestKey(cashew)).toBe('2027-07-15');
    expect(getHarvestWindow(cashew, { now: on('2026-04-01') })?.phase).not.toBe('open');
    expect(getHarvestWindow(cashew, { now: on('2028-04-01') })?.phase).toBe('open');
  });

  it('believes a harvest that came sooner than the usual age', () => {
    const early = plantOf('fruit_tree', 'Cashew', { planting_date: '2025-07-15' });
    const window = getHarvestWindow(early, { now: on('2027-03-10'), harvestedKey: '2026-05-01' });
    expect(window?.phase).toBe('open');
  });

  it('asks about an undated tree only when its stage shows it bears', () => {
    const now = on('2026-04-01');
    const undated = { ...mango, planting_date: null };
    expect(getHarvestWindow({ ...undated, growth_stage: 'fruiting' }, { now })?.phase).toBe('open');
    expect(getHarvestWindow({ ...undated, growth_stage: 'vegetative' }, { now })).toBeNull();
  });
});

describe('a season that crosses the new year', () => {
  // Pepper is picked November to March.
  const pepper = plantOf('herb', 'Black Pepper', {
    lifecycle_type: 'perennial',
    planting_date: '2018-06-15',
  });

  it.each(['2026-11-01', '2026-12-31', '2027-01-01', '2027-03-31'])('is one season on %s', (day) => {
    expect(getHarvestWindow(pepper, { now: on(day) })).toMatchObject({
      phase: 'open',
      opensOn: '2026-11-01',
      closesOn: '2027-03-31',
    });
  });

  it('is cleared in January by a harvest made in December', () => {
    expect(
      getHarvestWindow(pepper, { now: on('2027-01-20'), harvestedKey: '2026-12-10' })
    ).toMatchObject({ phase: 'upcoming', opensOn: '2027-11-01' });
  });

  it('keeps the two seasons of guava apart', () => {
    const guava = plantOf('fruit_tree', 'Guava', { planting_date: '2018-07-01' });
    // Picked in July; the September season is still to come.
    const picked = { harvestedKey: '2026-07-05' };
    expect(getHarvestWindow(guava, { now: on('2026-07-20'), ...picked })).toMatchObject({
      phase: 'upcoming',
      opensOn: '2026-09-01',
    });
    expect(getHarvestWindow(guava, { now: on('2026-12-20'), ...picked })?.phase).toBe('open');
    expect(getHarvestWindow(guava, { now: on('2027-01-10'), ...picked })?.phase).toBe('open');
  });
});

describe('picking again within a season', () => {
  // Cocoa pods are picked every ten to fifteen days, April-May and November-December.
  const cocoa = plantOf('fruit_tree', 'Cocoa', { planting_date: '2018-07-01' });

  it('comes round after the picking interval', () => {
    const picked = { harvestedKey: '2026-11-05' };
    expect(getHarvestWindow(cocoa, { now: on('2026-11-10'), ...picked })).toMatchObject({
      phase: 'upcoming',
      opensOn: '2026-11-20',
      isRepeatPicking: true,
    });
    expect(getHarvestWindow(cocoa, { now: on('2026-11-20'), ...picked })?.phase).toBe('open');
  });

  it('does not run past the end of the season', () => {
    const window = getHarvestWindow(cocoa, { now: on('2026-12-28'), harvestedKey: '2026-12-25' });
    expect(window).toMatchObject({ phase: 'upcoming', opensOn: '2027-04-01' });
    expect(window?.isRepeatPicking).toBe(false);
  });
});

describe('a crop harvested once from its planting', () => {
  // Turmeric is lifted at nine months.
  const turmeric = plantOf('herb', 'Turmeric', {
    lifecycle_type: 'perennial',
    planting_date: '2026-05-10',
  });

  it('opens, then is late, then is done', () => {
    const phaseOn = (day: string, harvestedKey?: string): HarvestPhase | undefined =>
      getHarvestWindow(turmeric, { now: on(day), harvestedKey })?.phase;
    expect(phaseOn('2027-02-09')).toBe('upcoming');
    expect(phaseOn('2027-02-10')).toBe('open');
    expect(phaseOn('2027-03-12')).toBe('open');
    expect(phaseOn('2027-03-13')).toBe('late');
    expect(phaseOn('2027-03-13', '2027-02-20')).toBe('done');
  });

  it('counts the days late from the last day, not the first', () => {
    const window = getHarvestWindow(turmeric, { now: on('2027-03-15') })!;
    expect(daysUntilHarvest(window, '2027-03-15')).toBe(-3);
  });

  it('says nothing without a planting date or a stored date', () => {
    expect(getHarvestWindow({ ...turmeric, planting_date: null })).toBeNull();
  });

  it('stops asking about the first picking of a perennial vegetable that was not logged', () => {
    const drumstick = plantOf('vegetable', 'Drumstick', {
      lifecycle_type: 'perennial',
      planting_date: '2020-07-01',
    });
    expect(getHarvestWindow(drumstick, { now: on('2026-07-01') })).toBeNull();
  });
});

describe('a ratoon', () => {
  const banana = plantOf('fruit_tree', 'Banana', {
    lifecycle_type: 'perennial',
    variety: 'Poovan',
    planting_date: '2025-02-10',
  });

  it('is counted from its own start, not from the planting', () => {
    // The planted crop takes 12 to 15 months, a ratoon 8 to 10.
    expect(getHarvestRound(banana)).toMatchObject({
      opensOn: '2026-02-10',
      closesOn: '2026-05-10',
    });
    const ratoon = { ...banana, ratoon_number: 1, ratoon_started_on: '2026-04-20' };
    expect(getHarvestRound(ratoon)).toMatchObject({
      opensOn: '2026-12-20',
      closesOn: '2027-02-20',
    });
  });

  it("does not take the last round's bunch for its own", () => {
    const ratoon = {
      ...banana,
      ratoon_number: 1,
      ratoon_started_on: '2026-04-20',
      last_harvest_date: '2026-04-24',
    };
    expect(getHarvestRound(ratoon)?.harvestedOn).toBeNull();
    expect(getHarvestWindow(ratoon, { now: on('2026-12-25') })?.phase).toBe('open');
  });

  it('takes a bunch cut a few weeks early as the harvest', () => {
    const early = { ...banana, last_harvest_date: '2026-01-20' };
    expect(getHarvestWindow(early, { now: on('2026-02-15') })?.phase).toBe('done');
  });

  it('dates a pineapple ratoon by its season, at least half a year on', () => {
    // No source gives months for it; the fruit comes March to June.
    const ratoonFrom = (ratoon_started_on: string): string | undefined =>
      getHarvestRound(
        plantOf('fruit_tree', 'Pineapple', {
          lifecycle_type: 'perennial',
          planting_date: '2024-08-01',
          ratoon_number: 1,
          ratoon_started_on,
        })
      )?.opensOn;
    expect(ratoonFrom('2026-05-10')).toBe('2027-03-01');
    expect(ratoonFrom('2026-12-10')).toBe('2028-03-01');
  });
});

describe('what the rule leaves alone', () => {
  const now = on('2026-04-01');

  it.each([
    ['coconut_tree', 'Coconut', 'permanent'],
    ['herb', 'Curry Leaf', 'perennial'],
    ['herb', 'Mint', 'perennial'],
  ] as const)('a %s (%s), which has a harvest task', (type, variety, lifecycle_type) => {
    const plant = plantOf(type, variety, { lifecycle_type, planting_date: '2015-01-01' });
    expect(getHarvestWindow(plant, { now })).toBeNull();
  });

  it('a tree no source gives harvest months for', () => {
    const plant = plantOf('fruit_tree', 'Lemon', { planting_date: '2015-01-01' });
    expect(harvestSpansOf(plant)).toBeNull();
    expect(getHarvestWindow(plant, { now })).toBeNull();
  });
});

describe('cropsInSeason', () => {
  const tree = (id: string, variety: string, overrides: Partial<Plant> = {}): Plant =>
    plantOf('fruit_tree', variety, { id, planting_date: '2012-07-01', ...overrides });

  it('names each crop once, and only live trees in season', () => {
    const names = cropsInSeason(
      [
        tree('m1', 'Mango'),
        tree('m2', 'Mango', { name: 'Mango by the well' }),
        tree('j1', 'Jackfruit'),
        tree('t1', 'Tamarind', { archived_at: '2026-01-01T00:00:00.000Z' }),
        tree('p1', 'Pomegranate'),
      ],
      on('2026-04-15')
    );
    expect(names).toEqual(['Jackfruit', 'Mango']);
  });
});
