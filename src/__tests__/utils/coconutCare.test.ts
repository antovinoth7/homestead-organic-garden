import type { JournalEntry, Plant } from '@/types/database.types';
import { JournalEntryType } from '@/types/database.types';
import { addDaysToDateKey } from '@/utils/farmDate';
import {
  countNutsInLastYear,
  coconutHarvestInterval,
  coconutYearsToFirstHarvest,
  describeCoconutIntercrops,
  describeCoconutManure,
  describeCoconutManureRounds,
  firstCoconutHarvestDueKey,
  getCoconutAgeInfo,
  getCoconutCareTips,
  getCoconutMonthPlan,
  getCoconutStageDurations,
  hasFewFronds,
  isCoconutBearing,
  lastCoconutHarvestKey,
  resolveCoconutPalm,
} from '@/utils/coconutCare';
import { makePlant } from '../fixtures/plant.fixtures';

const NOW = new Date('2026-12-25T06:30:00.000Z');
const TODAY = '2026-12-25';
const YEAR = 365.25;

const plantedYearsAgo = (years: number): string =>
  addDaysToDateKey(TODAY, -Math.round(years * YEAR)) ?? '';

const palm = (overrides: Partial<Plant> = {}): Plant =>
  makePlant({ plant_type: 'coconut_tree', plant_variety: 'Coconut', ...overrides });

describe('resolveCoconutPalm', () => {
  it.each([
    ['West Coast Tall', 'tall', 'West Coast Tall'],
    ['wct', 'tall', 'West Coast Tall'],
    ['  chowghat   orange dwarf ', 'dwarf', 'Chowghat Orange Dwarf'],
    ['COD', 'dwarf', 'Chowghat Orange Dwarf'],
    ['VHC-2', 'hybrid', 'VHC 2'],
    // Names its parents too, but it is the hybrid that was planted.
    ['VHC 2 (ECT x MYD)', 'hybrid', 'VHC 2'],
    ['Kalpasree', 'dwarf', 'Kalpasree'],
    // TNAU's own page writes the parent after the name; it is still VPM 4.
    ['VPM 4 (WCT)', 'tall', 'VPM 4'],
    ['vpm-6', 'tall', 'VPM 6'],
    ['ALR (CN) 2', 'tall', 'ALR 2'],
    ['ALR (CN) 3', 'dwarf', 'ALR 3'],
    ['Aliyar Nagar 4', 'tall', 'ALR 4'],
    ['VPM 5 (LCT x CCNT)', 'hybrid', 'VPM 5'],
  ])('knows %s', (typed, palmType, cultivarName) => {
    expect(resolveCoconutPalm(typed)).toMatchObject({ palmType, cultivarName, assumed: false });
  });

  // Migration 017 left these labels on palms from the old catalog rows.
  it.each([
    ['Dwarf', 'dwarf', 36],
    ['Tall', 'tall', 72],
    ['Hybrid', 'hybrid', 48],
    ['Local dwarf from uncle', 'dwarf', 36],
    ['Dwarf x Tall', 'hybrid', 48],
    ['நெட்டை', 'tall', 72],
    ['குட்டை', 'dwarf', 36],
  ])('reads the palm type out of "%s"', (typed, palmType, floweringMonths) => {
    expect(resolveCoconutPalm(typed)).toMatchObject({
      palmType,
      floweringMonths,
      cultivarName: null,
      assumed: false,
    });
  });

  it.each([null, undefined, '', 'Coconut', 'my code'])(
    'treats %s as a tall palm and says it is a guess',
    (typed) => {
      expect(resolveCoconutPalm(typed)).toMatchObject({ palmType: 'tall', assumed: true });
    }
  );
});

describe('getCoconutAgeInfo', () => {
  const stageAt = (years: number, variety: string | null): string | undefined =>
    getCoconutAgeInfo(plantedYearsAgo(years), variety, NOW)?.stage;

  it.each([
    ['West Coast Tall', [1, 4, 6.5, 8, 20]],
    ['Chowghat Orange Dwarf', [1, 2.5, 3.5, 5, 20]],
    ['Hybrid', [1, 3, 4.5, 6, 20]],
  ])('takes a %s through every stage', (variety, ages) => {
    expect(ages.map((years) => stageAt(years, variety))).toEqual([
      'newly_planted',
      'growing',
      'first_flowering',
      'bearing',
      'full_bearing',
    ]);
  });

  it('dates the first flowers and the first ripe nuts a year apart', () => {
    const info = getCoconutAgeInfo('2024-12-25', 'West Coast Tall', NOW);
    expect(info?.firstFlowersKey).toBe('2030-12-25');
    expect(info?.firstHarvestKey).toBe('2031-12-25');
  });

  // Average-length months read "1 year 11 months" on a second birthday.
  it.each([
    ['2024-12-26', '1 year 11 months', 'newly_planted'],
    ['2024-12-25', '2 years', 'growing'],
    ['2025-12-25', '1 year', 'newly_planted'],
    ['2026-11-25', '1 month', 'newly_planted'],
    ['2026-12-25', '0 months', 'newly_planted'],
    ['2020-12-25', '6 years', 'first_flowering'],
    ['2019-12-26', '6 years', 'first_flowering'],
    ['2019-12-25', '7 years', 'bearing'],
    ['2011-12-25', '15 years', 'full_bearing'],
  ])('planted %s, reads "%s" and is %s', (planted, ageLabel, stage) => {
    expect(getCoconutAgeInfo(planted, 'West Coast Tall', NOW)).toMatchObject({ ageLabel, stage });
  });

  it.each([null, undefined, '', 'not-a-date', '2027-01-01'])('returns null for %s', (planted) => {
    expect(getCoconutAgeInfo(planted, 'West Coast Tall', NOW)).toBeNull();
  });

  it('keeps the timeline durations in step with the stages', () => {
    for (const variety of ['West Coast Tall', 'Chowghat Green Dwarf', 'VHC 1', null]) {
      for (const planted of ['2018-03-01', '2019-12-31', '2020-02-29']) {
        const durations = getCoconutStageDurations(variety, planted);
        const { seedling = 0, vegetative = 0, flowering = 0 } = durations;
        const stageOnDay = (days: number): string | undefined =>
          getCoconutAgeInfo(
            planted,
            variety,
            new Date(`${addDaysToDateKey(planted, days)}T06:30:00.000Z`)
          )?.stage;
        expect(stageOnDay(seedling - 1)).toBe('newly_planted');
        expect(stageOnDay(seedling)).toBe('growing');
        const firstHarvestDay = seedling + vegetative + flowering;
        expect(stageOnDay(firstHarvestDay - 1)).toBe('first_flowering');
        expect(stageOnDay(firstHarvestDay)).toBe('bearing');
      }
    }
  });

  it('gives years to first harvest for the growing profile', () => {
    expect(coconutYearsToFirstHarvest(resolveCoconutPalm('West Coast Tall'))).toBe(7);
    expect(coconutYearsToFirstHarvest(resolveCoconutPalm('Chowghat Green Dwarf'))).toBe(3.5);
  });
});

describe('coconut harvests', () => {
  it('takes the later of a harvest and a climb', () => {
    const both = {
      last_harvest_date: '2026-11-01T20:00:00.000Z',
      last_climbing_date: '2026-10-05',
    };
    // 20:00 UTC is already 2 November on the farm.
    expect(lastCoconutHarvestKey(both)).toBe('2026-11-02');
    expect(lastCoconutHarvestKey({ ...both, last_climbing_date: '2026-12-01' })).toBe('2026-12-01');
    expect(lastCoconutHarvestKey({})).toBeNull();
  });

  it('uses the grower’s interval when it is usable', () => {
    expect(coconutHarvestInterval({ harvest_frequency_days: 30 })).toBe(30);
    for (const bad of [null, undefined, 0, -5, Number.NaN]) {
      expect(coconutHarvestInterval({ harvest_frequency_days: bad })).toBe(45);
    }
  });

  it('waits for the first ripe nuts, unless a harvest came sooner', () => {
    const young = palm({ variety: 'West Coast Tall', planting_date: '2024-12-25' });
    expect(isCoconutBearing(young, NOW)).toBe(false);
    expect(firstCoconutHarvestDueKey(young, NOW)).toBe('2031-12-25');

    const early = { ...young, last_harvest_date: '2026-12-01T06:30:00.000Z' };
    expect(isCoconutBearing(early, NOW)).toBe(true);
    expect(firstCoconutHarvestDueKey(early, NOW)).toBeNull();
  });

  it('has no first-harvest date for an old or undated palm', () => {
    expect(firstCoconutHarvestDueKey(palm({ planting_date: '2006-01-01' }), NOW)).toBeNull();
    expect(firstCoconutHarvestDueKey(palm({ planting_date: null }), NOW)).toBeNull();
    expect(isCoconutBearing(palm({ planting_date: null }), NOW)).toBe(false);
  });

  it('adds up nuts from the last 12 months only', () => {
    const entry = (
      created_at: string,
      harvest_quantity: number | null,
      harvest_unit?: string
    ): JournalEntry =>
      ({
        entry_type: JournalEntryType.Harvest,
        created_at,
        harvest_quantity,
        harvest_unit,
      }) as JournalEntry;

    expect(
      countNutsInLastYear(
        [
          entry('2026-12-20T06:30:00.000Z', 30, 'pcs'),
          entry('2026-06-01T06:30:00.000Z', 25, 'pieces'),
          entry('2026-01-10T06:30:00.000Z', 20),
          entry('2025-12-25T06:30:00.000Z', 500, 'pcs'), // a year ago today
          entry('2026-05-01T06:30:00.000Z', 40, 'kg'), // a weight, not a count
          {
            ...entry('2026-05-01T06:30:00.000Z', 70, 'pcs'),
            entry_type: JournalEntryType.Observation,
          },
        ],
        NOW
      )
    ).toBe(75);
    expect(countNutsInLastYear([entry('2026-05-01T06:30:00.000Z', 40, 'kg')], NOW)).toBeNull();
    expect(countNutsInLastYear([], NOW)).toBeNull();
  });
});

describe('coconut care for the age', () => {
  it('gives a third, two thirds, then all of the yearly manure', () => {
    expect(describeCoconutManure(11)).toContain('17 kg farmyard manure');
    expect(describeCoconutManure(12)).toContain('33 kg farmyard manure');
    expect(describeCoconutManure(24)).toBe(
      '50 kg farmyard manure, 5 kg wood ash and 200 g Azospirillum a year'
    );
  });

  it('splits it by water supply', () => {
    expect(describeCoconutManureRounds(true)).toContain('3–4 equal rounds');
    expect(describeCoconutManureRounds(false)).toContain('Without irrigation');
  });

  it('changes the intercrop advice as the canopy closes and opens', () => {
    const advice = [2, 6, 12, 20, 30].map((years) => describeCoconutIntercrops(years * 12));
    expect(new Set(advice).size).toBe(5);
  });

  it('leaves the soil watering line to irrigated palms past two years', () => {
    const info = getCoconutAgeInfo('2010-01-01', 'West Coast Tall', NOW);
    const young = getCoconutAgeInfo('2026-06-01', 'West Coast Tall', NOW);
    if (!info || !young) throw new Error('expected ages');
    const soilLine = /5 on sandy loam/;
    expect(getCoconutCareTips(info, true).some((tip) => soilLine.test(tip))).toBe(true);
    expect(getCoconutCareTips(info, false).some((tip) => soilLine.test(tip))).toBe(false);
    expect(getCoconutCareTips(young, true).some((tip) => soilLine.test(tip))).toBe(false);
  });

  it('never tells anyone to drill the trunk or never cut a green frond', () => {
    for (const years of [1, 4, 6.5, 10, 20]) {
      const info = getCoconutAgeInfo(plantedYearsAgo(years), 'West Coast Tall', NOW);
      if (!info) throw new Error('expected an age');
      expect(getCoconutCareTips(info, true).join(' ')).not.toMatch(/drill|inject|never cut/i);
    }
  });

  it('lists this month’s work for the palm’s age and water', () => {
    const bearing = palm({ planting_date: '2006-01-01' });
    const december = getCoconutMonthPlan(bearing, NOW);
    expect(december.monthLabel).toBe('December');
    expect(december.jobs.some((job) => job.includes('eriophyid mite'))).toBe(true);

    const rainfedSeedling = palm({ planting_date: '2026-06-01', watering_enabled: false });
    expect(getCoconutMonthPlan(rainfedSeedling, NOW).jobs).toEqual([]);
  });
});

describe('hasFewFronds', () => {
  const grown = palm({ planting_date: '2006-01-01', variety: 'West Coast Tall' });

  it('warns only below 30, and only for a bearing tall or hybrid palm', () => {
    expect(hasFewFronds({ ...grown, coconut_fronds_count: 29 }, NOW)).toBe(true);
    expect(hasFewFronds({ ...grown, coconut_fronds_count: 30 }, NOW)).toBe(false);
    expect(hasFewFronds({ ...grown, coconut_fronds_count: 40 }, NOW)).toBe(false);
    expect(hasFewFronds(grown, NOW)).toBe(false);
    expect(
      hasFewFronds({ ...grown, coconut_fronds_count: 10, planting_date: '2025-01-01' }, NOW)
    ).toBe(false);
    expect(
      hasFewFronds({ ...grown, coconut_fronds_count: 20, variety: 'Chowghat Orange Dwarf' }, NOW)
    ).toBe(false);
  });
});
