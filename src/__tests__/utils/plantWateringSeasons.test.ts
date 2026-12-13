/// <reference types="jest" />
/**
 * Season behaviour of the watering interval.
 *
 * Deliberately separate from `plantWatering.test.ts`, which mocks
 * `getWateringFrequencyMultiplier` at module level and therefore cannot
 * exercise any of this. Nothing here is mocked: the unprimed active zone falls
 * back to Kanyakumari, the only zone with non-neutral multipliers, which is
 * exactly the zone under test.
 */
import {
  getEffectiveWateringIntervalDays,
  getPlantWaterStatus,
  describeWateringCycle,
  establishmentWateringDays,
  wateringBaseForAge,
} from '@/utils/plantWatering';
import { computeScheduleAfterCompletion } from '@/services/taskSchedulingLogic';
import { setActiveZone } from '@/config/zones';
import { farmDateKey } from '@/utils/farmDate';
import type { Plant, SpaceType } from '@/types/database.types';
import { makePlant } from '../fixtures/plant.fixtures';
import { makeTaskTemplate } from '../fixtures/task.fixtures';

// Kanyakumari ground multipliers: ne_monsoon (Oct–Dec) 3.0, cool_dry (Jan–Feb) 1.0.
const DEC_31 = Date.parse('2026-12-31T12:00:00+05:30');
const JAN_01 = Date.parse('2027-01-01T12:00:00+05:30');
const JAN_06 = Date.parse('2027-01-06T12:00:00+05:30');

/** Ground plant on a 3-day base, watered 28 Dec on the NE-monsoon cadence. */
const wateredInDecember = (overrides: Partial<Plant> = {}): Plant =>
  makePlant({
    space_type: 'ground',
    watering_frequency_days: 3,
    last_watered_date: '2026-12-28T12:00:00+05:30',
    last_watering_multiplier: 3,
    ...overrides,
  });

afterEach(() => setActiveZone(null));

describe('season boundary', () => {
  it('does not flip a plant overdue when the calendar crosses into Winter', () => {
    // The regression. `buildTaskDoneOps` froze this plant's next watering at
    // 28 Dec + 9 days = 6 Jan. Re-deriving the interval from January's 1.0
    // multiplier gave 3 days instead, so on New Year's Day the plant card
    // called it overdue while the Care Plan still showed 6 Jan.
    const plant = wateredInDecember();
    expect(getPlantWaterStatus(plant, DEC_31).overdue).toBe(false);
    expect(getPlantWaterStatus(plant, JAN_01).overdue).toBe(false);
  });

  it('still reports overdue once the recorded cycle has actually elapsed', () => {
    // 6 Jan is nine days on — the fix must not simply disable the check.
    expect(getPlantWaterStatus(wateredInDecember(), JAN_06).overdue).toBe(true);
  });

  it('keeps the interval the completion recorded', () => {
    expect(getEffectiveWateringIntervalDays(wateredInDecember(), JAN_01)).toBe(9);
  });

  it('does not flip a young, never-watered plant either', () => {
    // No record to read back, so this falls to the season multiplier as of the
    // plant's establishment date rather than today's.
    const seedling = makePlant({
      space_type: 'ground',
      watering_frequency_days: 3,
      planting_date: '2026-12-29T08:00:00+05:30',
      created_at: '2026-12-29T08:00:00+05:30',
    });
    expect(getPlantWaterStatus(seedling, DEC_31).overdue).toBe(false);
    expect(getPlantWaterStatus(seedling, JAN_01).overdue).toBe(false);
  });
});

describe('recorded multiplier', () => {
  it('composes with a later edit to the base interval', () => {
    // The reason a multiplier is recorded rather than a day count: the user
    // doubling their base interval must double the real gap, not replay 9 days.
    const plant = wateredInDecember({ watering_frequency_days: 6 });
    expect(getEffectiveWateringIntervalDays(plant, JAN_01)).toBe(18);
  });

  it('falls back to the season when the recorded value is absent or unusable', () => {
    // Watered in December with no record: reads NE monsoon from that date.
    const legacy = wateredInDecember({ last_watering_multiplier: undefined });
    expect(getEffectiveWateringIntervalDays(legacy, JAN_01)).toBe(9);
    expect(
      getEffectiveWateringIntervalDays(wateredInDecember({ last_watering_multiplier: 0 }), JAN_01)
    ).toBe(9);
  });

  it('still honours the watering-disabled and no-base guards', () => {
    expect(
      getEffectiveWateringIntervalDays(wateredInDecember({ watering_enabled: false }), JAN_01)
    ).toBeNull();
    expect(
      getEffectiveWateringIntervalDays(wateredInDecember({ watering_frequency_days: null }), JAN_01)
    ).toBeNull();
  });
});

describe('describeWateringCycle', () => {
  it('names the forecast reason when one was recorded', () => {
    const rained = wateredInDecember({
      last_watering_multiplier: 2,
      last_watering_adjustment: 'rain',
    });
    expect(describeWateringCycle(rained, 'water', 3, JAN_01)).toEqual({
      iconKey: 'weather.rain',
      text: '6 days this cycle — rain expected',
    });

    const dry = wateredInDecember({
      last_watering_multiplier: 1.5,
      last_watering_adjustment: 'dry',
    });
    expect(describeWateringCycle(dry, 'water', 3, JAN_01)?.text).toBe(
      '5 days this cycle — little rain forecast'
    );
  });

  it('names the season when the forecast did not move anything', () => {
    expect(describeWateringCycle(wateredInDecember(), 'water', 3, JAN_01)?.text).toBe(
      '9 days this cycle — NE Monsoon'
    );
  });

  it('says nothing when there is nothing to explain', () => {
    // Cycle lands on the base interval.
    expect(
      describeWateringCycle(wateredInDecember({ last_watering_multiplier: 1 }), 'water', 3, JAN_01)
    ).toBeNull();
    // Not a water task, and no plant at all.
    expect(describeWateringCycle(wateredInDecember(), 'prune', 3, JAN_01)).toBeNull();
    expect(describeWateringCycle(undefined, 'water', 3, JAN_01)).toBeNull();
  });
});

/**
 * Every Kanyakumari season × space type, pinned to the date the next watering
 * actually lands on. Base interval 3 days, completion at noon IST mid-season.
 * The multipliers are `HIGH_RAINFALL_ZONE.wateringMultipliers`; a change there
 * must show up here as a deliberate edit, not a silent shift in due dates.
 */
describe('completion schedule per season and space type', () => {
  const cases: [string, string, SpaceType, number, string][] = [
    // season, done (IST noon), space, effective days, next due farm date
    ['Winter', '2027-01-15', 'pot', 3, '2027-01-18'],
    ['Winter', '2027-01-15', 'bed', 3, '2027-01-18'],
    ['Winter', '2027-01-15', 'ground', 3, '2027-01-18'],
    ['Pre-monsoon', '2026-04-15', 'pot', 2, '2026-04-17'], // 3 × 0.5 = 1.5 → 2
    ['Pre-monsoon', '2026-04-15', 'bed', 2, '2026-04-17'], // 3 × 0.6 = 1.8 → 2
    ['Pre-monsoon', '2026-04-15', 'ground', 2, '2026-04-17'],
    ['SW monsoon', '2026-07-15', 'pot', 4, '2026-07-19'], // 3 × 1.2 = 3.6 → 4
    ['SW monsoon', '2026-07-15', 'bed', 8, '2026-07-23'], // 3 × 2.5 = 7.5 → 8
    ['SW monsoon', '2026-07-15', 'ground', 8, '2026-07-23'],
    ['NE monsoon', '2026-11-15', 'pot', 5, '2026-11-20'], // 3 × 1.5 = 4.5 → 5
    ['NE monsoon', '2026-11-15', 'bed', 9, '2026-11-24'], // 3 × 3.0
    ['NE monsoon', '2026-11-15', 'ground', 9, '2026-11-24'],
  ];

  it.each(cases)('%s, %s, %s: %i days → %s', (_season, day, space, days, nextKey) => {
    const result = computeScheduleAfterCompletion(
      makeTaskTemplate({ task_type: 'water', frequency_days: 3 }),
      makePlant({ space_type: space }),
      new Date(`${day}T12:00:00+05:30`)
    );
    expect(result.effectiveDays).toBe(days);
    expect(result.nextDueAt && farmDateKey(result.nextDueAt)).toBe(nextKey);
  });
});

/**
 * Due dates are farm (IST) date keys, so everything that compares against them
 * must count on the farm calendar too — not the phone's. The instants below
 * fall on different calendar days in IST than in UTC (where CI runs) or in
 * UTC+8, so each case fails on device-local counting in either.
 */
describe('farm calendar, whatever the device timezone', () => {
  it('reads the season of a boundary-day watering in IST', () => {
    const ground = makePlant({ space_type: 'ground' });
    const template = makeTaskTemplate({ task_type: 'water', frequency_days: 3 });

    // 31 May 22:30 IST is still Pre-monsoon (0.6) — already 1 June in UTC+8.
    const lateMay = computeScheduleAfterCompletion(
      template,
      ground,
      new Date('2026-05-31T17:00:00Z')
    );
    expect(lateMay.wateringMultiplier).toBe(0.6);
    expect(lateMay.nextDueAt && farmDateKey(lateMay.nextDueAt)).toBe('2026-06-02');

    // 1 June 00:30 IST is SW monsoon (2.5) — still 31 May in UTC.
    const earlyJune = computeScheduleAfterCompletion(
      template,
      ground,
      new Date('2026-05-31T19:00:00Z')
    );
    expect(earlyJune.wateringMultiplier).toBe(2.5);
    expect(earlyJune.nextDueAt && farmDateKey(earlyJune.nextDueAt)).toBe('2026-06-09');
  });

  it('counts days since watering on farm dates, so Today agrees with the Care Plan', () => {
    // Watered 1 June 23:30 IST on a 1-day cycle; checked 2 June 00:30 IST.
    // The Care Plan task is due 2 June, so the plant must read due today.
    const plant = makePlant({
      space_type: 'pot',
      watering_frequency_days: 1,
      last_watered_date: '2026-06-01T18:00:00Z',
      last_watering_multiplier: 1,
    });
    expect(getPlantWaterStatus(plant, Date.parse('2026-06-01T19:00:00Z'))).toEqual({
      overdue: true,
      daysOverdue: 0,
      reason: 'due_today',
    });
  });

  it('names the season the cycle was set in, on the farm calendar', () => {
    // Watered 1 Jan 00:30 IST (still 31 Dec in UTC), no recorded multiplier:
    // the season is Winter, so a 3-day ground cycle stays at 3 and needs no note.
    const plant = makePlant({
      space_type: 'ground',
      watering_frequency_days: 3,
      last_watered_date: '2026-12-31T19:00:00Z',
    });
    expect(getEffectiveWateringIntervalDays(plant, JAN_01)).toBe(3);
    expect(describeWateringCycle(plant, 'water', 3, JAN_01)).toBeNull();
  });
});

/**
 * Young trees water on their profile's establishment schedule. Mango: base 17
 * (bearing trees every 10 days in summer), and "every day" for the first two
 * years after planting. Every case below is a ground plant on Kanyakumari's
 * Winter (1.0×) multiplier unless it says otherwise, so the base is the cycle.
 */
describe('establishment watering for young trees', () => {
  const mango = (overrides: Partial<Plant> = {}): Plant =>
    makePlant({
      plant_type: 'fruit_tree',
      plant_variety: 'Mango',
      space_type: 'ground',
      watering_frequency_days: 17,
      planting_date: '2026-01-10T08:00:00+05:30',
      ...overrides,
    });
  const at = (iso: string): Date => new Date(`${iso}T12:00:00+05:30`);

  it('uses the establishment interval inside the period', () => {
    expect(establishmentWateringDays(mango(), at('2027-01-15'))).toBe(1);
    expect(wateringBaseForAge(mango(), 17, at('2027-01-15'))).toBe(1);
  });

  it('switches to the bearing interval once the period is over', () => {
    // Planted 10 Jan 2026; two years is 731 days on, 11 Jan 2028.
    expect(wateringBaseForAge(mango(), 17, at('2028-01-10'))).toBe(1);
    expect(wateringBaseForAge(mango(), 17, at('2028-01-11'))).toBe(17);
  });

  it('never lengthens an interval the farmer set shorter', () => {
    expect(wateringBaseForAge(mango(), 1, at('2028-06-01'))).toBe(1);
  });

  it('falls back to the creation date with no planting date', () => {
    const noPlantingDate = mango({ planting_date: null, created_at: '2026-01-10T08:00:00Z' });
    expect(wateringBaseForAge(noPlantingDate, 17, at('2027-01-15'))).toBe(1);
  });

  it('leaves plants without an establishment schedule alone', () => {
    const tomato = makePlant({ plant_variety: 'Tomato', planting_date: '2026-12-01' });
    expect(establishmentWateringDays(tomato, at('2026-12-10'))).toBeNull();
    expect(wateringBaseForAge(tomato, 3, at('2026-12-10'))).toBe(3);
  });

  it('feeds the Care Plan interval and Today status alike', () => {
    // Watered 13 Jan 2027 in Winter; checked two days later.
    const watered = mango({ last_watered_date: '2027-01-13T07:00:00+05:30' });
    expect(getEffectiveWateringIntervalDays(watered, Date.parse('2027-01-15T12:00:00+05:30'))).toBe(
      1
    );
    expect(getPlantWaterStatus(watered, Date.parse('2027-01-15T12:00:00+05:30')).reason).toBe(
      'overdue'
    );
    // The same watering on a bearing tree is nowhere near due.
    const bearing = mango({
      planting_date: '2020-01-10T08:00:00+05:30',
      last_watered_date: '2027-01-13T07:00:00+05:30',
    });
    expect(getEffectiveWateringIntervalDays(bearing, Date.parse('2027-01-15T12:00:00+05:30'))).toBe(
      17
    );
    expect(getPlantWaterStatus(bearing, Date.parse('2027-01-15T12:00:00+05:30')).overdue).toBe(
      false
    );
  });

  it('schedules the next watering on the establishment interval at completion', () => {
    const template = makeTaskTemplate({ task_type: 'water', frequency_days: 17 });
    const young = computeScheduleAfterCompletion(template, mango(), at('2027-01-15'));
    expect(young.effectiveDays).toBe(1);
    expect(young.nextDueAt && farmDateKey(young.nextDueAt)).toBe('2027-01-16');

    // NE monsoon stretches it (ground ×3) exactly as it does any other cycle.
    expect(computeScheduleAfterCompletion(template, mango(), at('2026-11-15')).effectiveDays).toBe(
      3
    );

    // A bearing tree in summer: 17 × 0.6 = 10.2 → TNAU's 10 days after fruit set.
    const bearing = mango({ planting_date: '2020-01-10T08:00:00+05:30' });
    expect(computeScheduleAfterCompletion(template, bearing, at('2026-04-15')).effectiveDays).toBe(
      10
    );
  });

  it('explains a young tree’s short cycle on the Care Plan card', () => {
    const watered = mango({
      last_watered_date: '2027-01-13T07:00:00+05:30',
      last_watering_multiplier: 1,
    });
    expect(
      describeWateringCycle(watered, 'water', 17, Date.parse('2027-01-14T12:00:00+05:30'))
    ).toEqual({
      iconKey: 'growth.seedling',
      text: '1 day this cycle — young tree',
    });
  });
});
