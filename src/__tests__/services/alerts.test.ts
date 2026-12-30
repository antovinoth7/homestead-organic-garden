import { getFarmAlerts, isActionable } from '@/services/alerts';
import {
  sortAlerts,
  ATTENTION_MIN_DAYS_OVERDUE,
  MAX_CROP_FINISH_ALERTS,
} from '@/services/alertsLogic';
import type { FarmAlert, Plant } from '@/types/database.types';
import { addDaysToDateKey, farmDateKey, farmDateTimeFromKey } from '@/utils/farmDate';
import { getPlantCareProfile } from '@/utils/plantCareDefaults';
import { summarizeTodayTasks } from '@/utils/taskSummary';
import { makePlant } from '../fixtures/plant.fixtures';
import { makeTaskTemplate } from '../fixtures/task.fixtures';

const NOW = new Date('2026-03-15T12:00:00.000Z').getTime();

/**
 * ISO timestamp `days` before NOW, stamped the way the app stamps a due date:
 * 6 PM farm time on the farm's calendar day, whatever timezone the test runs in.
 */
function dueDaysAgo(days: number): string {
  const key = addDaysToDateKey(farmDateKey(NOW) ?? '', -days) ?? '';
  return farmDateTimeFromKey(key, 18)?.toISOString() ?? '';
}

// Retained for fixtures that construct a pest alert directly. Today no longer
// turns a seasonal possibility into an observed-pest FarmAlert.
function withoutPest(alerts: FarmAlert[]): FarmAlert[] {
  return alerts.filter((a) => a.type !== 'pest_spotted');
}

describe('getFarmAlerts', () => {
  it('never reports a seasonal possibility as an observed pest', () => {
    const alerts = getFarmAlerts({
      plants: [makePlant({ id: 'healthy', plant_type: 'vegetable', health_status: 'healthy' })],
      now: new Date('2026-08-16T12:00:00.000Z').getTime(),
    });

    expect(alerts.some((alert) => alert.type === 'pest_spotted')).toBe(false);
  });

  it('emits a critical alert for sick plants', () => {
    const alerts = withoutPest(
      getFarmAlerts({
        plants: [makePlant({ id: 'p1', name: 'Brinjal', health_status: 'sick' })],
        now: NOW,
      })
    );
    const sick = alerts.find((a) => a.type === 'health_sick');
    expect(sick).toMatchObject({ severity: 'critical', plantId: 'p1' });
  });

  describe('crops past their season', () => {
    /** An amaranthus planted `age` days before NOW; it is asked about after 59. */
    const keerai = (id: string, age: number, extra: Partial<Plant> = {}): Plant =>
      makePlant({
        id,
        name: id,
        plant_variety: 'Amaranthus',
        plant_type: 'spinach',
        lifecycle_type: 'annual',
        planting_date: addDaysToDateKey(farmDateKey(NOW) ?? '', -age),
        ...extra,
      });

    it('asks about the longest-waiting crops, a few at a time', () => {
      const plants = [70, 300, 90, 200, 120].map((age) => keerai(`k${age}`, age));
      const asked = getFarmAlerts({ plants, now: NOW }).filter((a) => a.type === 'crop_finish_due');
      expect(asked).toHaveLength(MAX_CROP_FINISH_ALERTS);
      expect(asked.map((a) => a.plantId)).toEqual(['k300', 'k200', 'k120']);
      expect(asked.every((a) => a.severity === 'info' && isActionable(a))).toBe(true);
    });

    it('asks what follows a long crop in the same queue', () => {
      const long = (name: string, overrides: Partial<Plant>): Plant =>
        makePlant({
          id: name,
          name,
          plant_variety: name,
          plant_type: 'fruit_tree',
          lifecycle_type: 'perennial',
          ...overrides,
        });
      const plants = [
        long('Papaya', { planting_date: '2023-01-10' }),
        long('Banana', {
          variety: 'Poovan',
          planting_date: '2025-02-01',
          last_harvest_date: '2026-03-10',
        }),
        keerai('k200', 200),
        keerai('k90', 90),
      ];
      const asked = getFarmAlerts({ plants, now: NOW }).filter((a) => a.type === 'crop_finish_due');
      expect(asked.map((a) => [a.plantId, a.message])).toEqual([
        ['Papaya', 'Time to replace it?'],
        ['k200', 'Past its season. Is this crop finished?'],
        ['k90', 'Past its season. Is this crop finished?'],
      ]);
      const alone = getFarmAlerts({ plants: [plants[1]!], now: NOW });
      expect(alone.find((a) => a.type === 'crop_finish_due')?.message).toBe('Keep it as a ratoon?');
    });

    it('drops the late-harvest nudge for every crop waiting, shown or not', () => {
      const plants = [70, 300, 90, 200, 120].map((age) =>
        keerai(`k${age}`, age, { expected_harvest_date: '2025-09-01' })
      );
      const alerts = getFarmAlerts({ plants, now: NOW });
      expect(alerts.some((a) => a.type === 'harvest_due')).toBe(false);
    });

    it('still reports a sick crop that is also past its season', () => {
      const alerts = getFarmAlerts({
        plants: [keerai('k90', 90, { health_status: 'sick' })],
        now: NOW,
      });
      const types = alerts.filter((a) => a.plantId === 'k90').map((a) => a.type);
      expect(types).toEqual(['health_sick', 'crop_finish_due']);
    });

    it('does not ask about a crop in season, put off, or finished', () => {
      const alerts = getFarmAlerts({
        plants: [
          keerai('young', 30),
          keerai('snoozed', 90, { finish_snoozed_until: '2026-04-01' }),
          keerai('over', 90, { archived_at: '2026-03-01T00:00:00.000Z' }),
        ],
        now: NOW,
      });
      expect(alerts.some((a) => a.type === 'crop_finish_due')).toBe(false);
    });
  });

  // Care alerts are a presentation of the task schedule, not a second one.
  describe('care alerts come from task templates', () => {
    it('emits nothing for care when no tasks are passed', () => {
      const plant = makePlant({
        id: 'p2',
        watering_frequency_days: 2,
        last_watered_date: '2026-03-01T08:00:00.000Z',
        fertilising_frequency_days: 30,
        last_fertilised_date: null,
        planting_date: '2025-01-01T00:00:00.000Z',
      });
      const alerts = withoutPest(getFarmAlerts({ plants: [plant], now: NOW }));
      expect(alerts.some((a) => a.type === 'water_needed')).toBe(false);
      expect(alerts.some((a) => a.type === 'fertilise_due')).toBe(false);
    });

    it('maps each care task type to its alert type, carrying the template id', () => {
      const plant = makePlant({ id: 'p2', name: 'Okra' });
      const alerts = getFarmAlerts({
        plants: [plant],
        todayTasks: [
          makeTaskTemplate({
            id: 't-w',
            plant_id: 'p2',
            task_type: 'water',
            next_due_at: dueDaysAgo(3),
          }),
          makeTaskTemplate({
            id: 't-f',
            plant_id: 'p2',
            task_type: 'fertilise',
            next_due_at: dueDaysAgo(3),
          }),
          makeTaskTemplate({
            id: 't-p',
            plant_id: 'p2',
            task_type: 'prune',
            next_due_at: dueDaysAgo(3),
          }),
        ],
        now: NOW,
      });

      expect(alerts.find((a) => a.type === 'water_needed')).toMatchObject({
        templateId: 't-w',
        plantId: 'p2',
        title: 'Okra',
      });
      expect(alerts.find((a) => a.type === 'fertilise_due')?.templateId).toBe('t-f');
      // Pruning had no alert at all before the schedule became the source.
      expect(alerts.find((a) => a.type === 'prune_due')?.templateId).toBe('t-p');
    });

    it('counts daysOverdue in whole calendar days and scales severity by lateness', () => {
      const plant = makePlant({ id: 'p2' });
      const build = (daysLate: number): FarmAlert | undefined =>
        getFarmAlerts({
          plants: [plant],
          todayTasks: [
            makeTaskTemplate({
              id: 't',
              plant_id: 'p2',
              task_type: 'water',
              frequency_days: 6,
              next_due_at: dueDaysAgo(daysLate),
            }),
          ],
          now: NOW,
        }).find((a) => a.type === 'water_needed');

      expect(build(2)).toMatchObject({ daysOverdue: 2, severity: 'warning' });
      expect(build(2)?.message).toBe('Watering overdue by 2 days');
      // Half a 6-day cycle late → critical.
      expect(build(3)).toMatchObject({ daysOverdue: 3, severity: 'critical' });
    });

    it('ignores work that is merely due today — that is the ring’s job', () => {
      const alerts = getFarmAlerts({
        plants: [makePlant({ id: 'p2' })],
        todayTasks: [
          makeTaskTemplate({
            id: 't',
            plant_id: 'p2',
            task_type: 'water',
            next_due_at: dueDaysAgo(0),
          }),
        ],
        now: NOW,
      });
      expect(alerts.some((a) => a.type === 'water_needed')).toBe(false);
      expect(ATTENTION_MIN_DAYS_OVERDUE).toBe(1);
    });

    it('counts overdue days on the farm calendar, not the device’s', () => {
      // 00:30 on 16 March at the farm, still 15 March in UTC. A task due at
      // 6 PM farm time on the 14th is two farm days late — the Care Plan's count.
      const justAfterFarmMidnight = new Date('2026-03-15T19:00:00.000Z').getTime();
      const alert = getFarmAlerts({
        plants: [makePlant({ id: 'p2' })],
        todayTasks: [
          makeTaskTemplate({
            id: 't',
            plant_id: 'p2',
            task_type: 'water',
            frequency_days: 10,
            next_due_at: farmDateTimeFromKey('2026-03-14', 18)?.toISOString() ?? '',
          }),
        ],
        now: justAfterFarmMidnight,
      }).find((a) => a.type === 'water_needed');
      expect(alert).toMatchObject({ daysOverdue: 2 });
    });

    it('ignores disabled templates — a care type switched off cannot keep firing', () => {
      // Regression: alerts used to re-derive fertilising from plant fields and so
      // ignored `fertilising_enabled`, outliving the task the Care Plan dropped.
      const plant = makePlant({
        id: 'p2',
        fertilising_enabled: false,
        fertilising_frequency_days: 30,
        last_fertilised_date: '2025-06-01T00:00:00.000Z',
      });
      const alerts = getFarmAlerts({
        plants: [plant],
        todayTasks: [
          makeTaskTemplate({
            id: 't',
            plant_id: 'p2',
            task_type: 'fertilise',
            enabled: false,
            next_due_at: dueDaysAgo(40),
          }),
        ],
        now: NOW,
      });
      expect(alerts.some((a) => a.type === 'fertilise_due')).toBe(false);
    });

    it('drops templates whose plant is archived or deleted', () => {
      const alerts = withoutPest(
        getFarmAlerts({
          plants: [
            makePlant({ id: 'gone', archived_at: '2026-02-01T00:00:00.000Z' }),
            makePlant({ id: 'dead', is_deleted: true }),
          ],
          todayTasks: [
            makeTaskTemplate({ id: 't1', plant_id: 'gone', next_due_at: dueDaysAgo(9) }),
            makeTaskTemplate({ id: 't2', plant_id: 'dead', next_due_at: dueDaysAgo(9) }),
            makeTaskTemplate({ id: 't3', plant_id: 'unknown', next_due_at: dueDaysAgo(9) }),
          ],
          emptyOrRestingBedCount: 0,
          now: NOW,
        })
      );
      expect(alerts).toHaveLength(0);
    });

    it('titles bed-scoped tasks with the bed name', () => {
      const alerts = getFarmAlerts({
        plants: [],
        todayTasks: [
          makeTaskTemplate({
            id: 't',
            plant_id: null,
            bed_id: 'b1',
            task_type: 'water',
            next_due_at: dueDaysAgo(4),
          }),
        ],
        bedNames: { b1: 'North Bed' },
        now: NOW,
      });
      expect(alerts.find((a) => a.type === 'water_needed')).toMatchObject({
        title: 'North Bed',
        bedId: 'b1',
      });
    });

    it('leaves task types with no alert shape to the ring and the Care Plan', () => {
      const alerts = withoutPest(
        getFarmAlerts({
          plants: [makePlant({ id: 'p2' })],
          todayTasks: [
            makeTaskTemplate({
              id: 't',
              plant_id: 'p2',
              task_type: 'spray',
              next_due_at: dueDaysAgo(9),
            }),
          ],
          emptyOrRestingBedCount: 0,
          now: NOW,
        })
      );
      expect(alerts).toHaveLength(0);
    });

    // The whole point of the unification: one input set, one count.
    it('never reports more overdue care than the plot counts do', () => {
      const plants = ['Pepper 01', 'Pepper 02', 'Pepper 03'].map((name, i) =>
        makePlant({ id: `p${i}`, name })
      );
      const todayTasks = [
        makeTaskTemplate({
          id: 'a',
          plant_id: 'p0',
          task_type: 'water',
          next_due_at: dueDaysAgo(4),
        }),
        makeTaskTemplate({
          id: 'b',
          plant_id: 'p1',
          task_type: 'fertilise',
          next_due_at: dueDaysAgo(2),
        }),
        makeTaskTemplate({
          id: 'c',
          plant_id: 'p2',
          task_type: 'prune',
          next_due_at: dueDaysAgo(1),
        }),
        makeTaskTemplate({
          id: 'd',
          plant_id: 'p2',
          task_type: 'water',
          next_due_at: dueDaysAgo(0),
        }),
      ];

      const careAlerts = getFarmAlerts({ plants, todayTasks, now: NOW }).filter(
        (a) => a.templateId != null
      );
      const summary = summarizeTodayTasks(todayTasks, [], NOW);

      expect(careAlerts).toHaveLength(summary.overdueCount);
      expect(new Set(careAlerts.map((a) => a.id)).size).toBe(careAlerts.length);
    });
  });

  describe('harvest readiness (no task behind it)', () => {
    it('flags harvest-ready plants', () => {
      const plant = makePlant({
        id: 'p3',
        name: 'Tomato',
        expected_harvest_date: '2026-03-10T00:00:00.000Z',
      });
      const alerts = getFarmAlerts({ plants: [plant], now: NOW });
      expect(alerts.some((a) => a.type === 'harvest_due' && a.plantId === 'p3')).toBe(true);
    });

    const harvestAlert = (plant: Plant): FarmAlert | undefined =>
      getFarmAlerts({ plants: [plant], now: NOW }).find((a) => a.type === 'harvest_due');

    it('is calm while the harvest is open, and late only after its last day', () => {
      const range = getPlantCareProfile('Onion', 'vegetable')!.daysToHarvest!;
      const plantedDaysAgo = (days: number): Plant =>
        makePlant({
          id: 'onion',
          name: 'Onion',
          plant_variety: 'Onion',
          lifecycle_type: 'annual',
          planting_date: addDaysToDateKey(farmDateKey(NOW)!, -days),
        });
      expect(harvestAlert(plantedDaysAgo(range.min - 1))).toBeUndefined();
      expect(harvestAlert(plantedDaysAgo(range.max))).toMatchObject({
        severity: 'info',
        message: 'Ready to harvest',
      });
      expect(harvestAlert(plantedDaysAgo(range.max + 3))).toMatchObject({
        severity: 'warning',
        message: 'Harvest overdue by 3 days',
      });
    });

    it('never calls a tree late', () => {
      // Planted years ago and in its season: this once read "overdue by 5692 days".
      const mango = makePlant({
        id: 'mango',
        name: 'Mango',
        plant_variety: 'Mango',
        plant_type: 'fruit_tree',
        lifecycle_type: 'permanent',
        planting_date: '2010-07-01',
        expected_harvest_date: '2014-06-30',
      });
      expect(harvestAlert(mango)).toBeUndefined();
    });

    it('defers to the harvest task when the plant has one', () => {
      // Coconut trees and leaf crops get a real harvest template; without this guard
      // they would be reported twice, once by each path.
      const plant = makePlant({
        id: 'p3e',
        expected_harvest_date: '2026-03-10T00:00:00.000Z',
      });
      const alerts = getFarmAlerts({
        plants: [plant],
        todayTasks: [
          makeTaskTemplate({
            id: 't-h',
            plant_id: 'p3e',
            task_type: 'harvest_leaves',
            next_due_at: dueDaysAgo(2),
          }),
        ],
        now: NOW,
      });
      const harvest = alerts.filter((a) => a.type === 'harvest_due');
      expect(harvest).toHaveLength(1);
      expect(harvest[0]!.templateId).toBe('t-h');
    });

    it('stays quiet when the harvest task was postponed past today', () => {
      const plant = makePlant({ id: 'p3f', expected_harvest_date: '2026-03-10T00:00:00.000Z' });
      const postponed = makeTaskTemplate({
        id: 't-later',
        plant_id: 'p3f',
        task_type: 'harvest',
        next_due_at: dueDaysAgo(-5),
      });
      const alerts = getFarmAlerts({
        plants: [plant],
        todayTasks: [],
        allTasks: [postponed],
        now: NOW,
      });
      expect(alerts.some((a) => a.type === 'harvest_due')).toBe(false);

      // A switched-off task covers nothing, so the nudge comes back.
      const off = getFarmAlerts({
        plants: [plant],
        allTasks: [{ ...postponed, enabled: false }],
        now: NOW,
      });
      expect(off.some((a) => a.type === 'harvest_due')).toBe(true);
    });

    it('never reads a palm’s old first-harvest date as overdue', () => {
      const palm = makePlant({
        id: 'palm',
        plant_type: 'coconut_tree',
        planting_date: '2006-03-10',
        expected_harvest_date: '2012-03-08',
      });
      const alerts = getFarmAlerts({ plants: [palm], now: NOW });
      expect(alerts.some((a) => a.type === 'harvest_due')).toBe(false);
    });

    it('stops flagging harvest once the plant was harvested on/after the expected date', () => {
      const plant = makePlant({
        id: 'p3a',
        name: 'Tomato',
        expected_harvest_date: '2026-03-10T00:00:00.000Z',
        last_harvest_date: '2026-03-12T09:00:00.000Z',
      });
      const alerts = getFarmAlerts({ plants: [plant], now: NOW });
      expect(alerts.some((a) => a.type === 'harvest_due')).toBe(false);
    });

    it('stops flagging harvest when harvested exactly on the expected date', () => {
      const plant = makePlant({
        id: 'p3b',
        expected_harvest_date: '2026-03-10T00:00:00.000Z',
        last_harvest_date: '2026-03-10T18:00:00.000Z',
      });
      const alerts = getFarmAlerts({ plants: [plant], now: NOW });
      expect(alerts.some((a) => a.type === 'harvest_due')).toBe(false);
    });

    it('still flags harvest when the last harvest predates the expected date', () => {
      const plant = makePlant({
        id: 'p3c',
        expected_harvest_date: '2026-03-10T00:00:00.000Z',
        last_harvest_date: '2026-02-01T09:00:00.000Z',
      });
      const alerts = getFarmAlerts({ plants: [plant], now: NOW });
      expect(alerts.some((a) => a.type === 'harvest_due' && a.plantId === 'p3c')).toBe(true);
    });
  });

  // A crop ready for another picking is listed in the Care Plan's harvest round.
  // It is not late work, so it stays out of the alerts.
  describe('after the first harvest', () => {
    const expected = '2026-01-10T00:00:00.000Z';

    it.each(['2026-02-23T09:00:00.000Z', '2026-03-01T09:00:00.000Z', '2026-03-12T09:00:00.000Z'])(
      'raises no alert for the next picking of a crop picked on %s',
      (last_harvest_date) => {
        const plant = makePlant({
          id: 'cc1',
          harvest_mode: 'cut_and_come_again',
          expected_harvest_date: expected,
          last_harvest_date,
        });
        const alerts = getFarmAlerts({ plants: [plant], now: NOW });
        expect(alerts.some((a) => a.type === 'harvest_due')).toBe(false);
      }
    );

    it.each([
      ['one_shot' as const, 'os1'],
      [null, 'nm1'],
    ])('never re-alerts for harvest_mode %s', (mode, id) => {
      const plant = makePlant({
        id,
        harvest_mode: mode,
        expected_harvest_date: expected,
        last_harvest_date: '2026-01-14T09:00:00.000Z', // 60 days before NOW
      });
      const alerts = getFarmAlerts({ plants: [plant], now: NOW });
      expect(alerts.some((a) => a.type === 'harvest_due')).toBe(false);
    });
  });

  it('ignores archived plants entirely', () => {
    const alerts = withoutPest(
      getFarmAlerts({
        plants: [
          makePlant({
            id: 'p3d',
            name: 'Cleared Okra',
            health_status: 'sick',
            expected_harvest_date: '2026-01-10T00:00:00.000Z',
            archived_at: '2026-02-01T00:00:00.000Z',
          }),
        ],
        emptyOrRestingBedCount: 0,
        now: NOW,
      })
    );
    expect(alerts).toHaveLength(0);
  });

  it('ignores soft-deleted plants', () => {
    const alerts = withoutPest(
      getFarmAlerts({
        plants: [makePlant({ id: 'p4', health_status: 'sick', is_deleted: true })],
        emptyOrRestingBedCount: 0,
        now: NOW,
      })
    );
    expect(alerts).toHaveLength(0);
  });

  it('emits rotation alerts from cross-bed status', () => {
    const alerts = getFarmAlerts({
      plants: [],
      rotationStatuses: [
        {
          bed_id: 'b1',
          has_solanaceae_violation: true,
          legume_coverage_pct: 10,
          harvest_gap_warnings: [],
          coordinator_checklist: [],
          green_manure_recommendation: null,
        },
      ],
      bedNames: { b1: 'North Bed' },
      now: NOW,
    });
    const rotation = alerts.find((a) => a.type === 'rotation_due');
    expect(rotation).toMatchObject({ severity: 'critical', bedId: 'b1', title: 'North Bed' });
    // Nothing else on the Today screen states rotation risk, so it belongs in
    // the needs-action queue.
    expect(isActionable(rotation!)).toBe(true);
  });

  describe('farm-level green-manure alert', () => {
    it('emits a single card naming the empty-bed count', () => {
      const alerts = getFarmAlerts({ plants: [], emptyOrRestingBedCount: 2, now: NOW });
      const gm = alerts.filter((a) => a.type === 'bed_resting_end');
      expect(gm).toHaveLength(1);
      expect(gm[0]).toMatchObject({ severity: 'info', title: 'Green manure' });
      expect(gm[0]!.bedId).toBeUndefined();
      expect(gm[0]!.message).toContain('in 2 empty beds');
      // A seasonal suggestion, not something the farm has fallen behind on — it
      // renders under seasonal guidance instead.
      expect(isActionable(gm[0]!)).toBe(false);
    });

    it('uses generic wording while the bed count is unknown (still shows)', () => {
      const loading = getFarmAlerts({ plants: [], emptyOrRestingBedCount: null, now: NOW });
      const omitted = getFarmAlerts({ plants: [], now: NOW });
      for (const alerts of [loading, omitted]) {
        const gm = alerts.find((a) => a.type === 'bed_resting_end');
        expect(gm?.message).toContain('green manure in empty beds');
      }
    });

    it('completes (no card) once every bed is planted', () => {
      const alerts = getFarmAlerts({ plants: [], emptyOrRestingBedCount: 0, now: NOW });
      expect(alerts.some((a) => a.type === 'bed_resting_end')).toBe(false);
    });
  });

  // One input reaching every alert family, pinned field for field and in sorted
  // order — including the unnamed-bed and farm-level title fallbacks, the
  // default half-cycle for a non-numeric frequency, and harvest-gap warnings.
  it('emits exactly this for a farm with every kind of alert', () => {
    const created_at = new Date(NOW).toISOString();
    const alerts = getFarmAlerts({
      plants: [
        makePlant({ id: 'p-sick', name: 'Brinjal', health_status: 'sick' }),
        makePlant({ id: 'p-ripe', name: 'Okra', expected_harvest_date: dueDaysAgo(1) }),
        makePlant({ id: 'p-water', name: 'Chilli' }),
      ],
      todayTasks: [
        makeTaskTemplate({
          id: 't-plant',
          plant_id: 'p-water',
          task_type: 'water',
          frequency_days: 2,
          next_due_at: dueDaysAgo(3),
        }),
        makeTaskTemplate({
          id: 't-bed',
          plant_id: null,
          bed_id: 'b-unnamed',
          task_type: 'fertilise',
          frequency_days: 30,
          next_due_at: dueDaysAgo(2),
        }),
        makeTaskTemplate({
          id: 't-farm',
          plant_id: null,
          bed_id: null,
          task_type: 'prune',
          frequency_days: Number.NaN,
          next_due_at: dueDaysAgo(2),
        }),
      ],
      rotationStatuses: [
        {
          bed_id: 'b1',
          has_solanaceae_violation: true,
          legume_coverage_pct: 10,
          harvest_gap_warnings: [],
          coordinator_checklist: [],
          green_manure_recommendation: null,
        },
        {
          bed_id: 'b2',
          has_solanaceae_violation: false,
          legume_coverage_pct: 40,
          harvest_gap_warnings: [],
          coordinator_checklist: [],
          green_manure_recommendation: null,
        },
      ],
      harvestGapWarnings: [
        { bed_id: 'b1', category: 'leafy', gap_start: '2026-04-01', gap_end: '2026-04-15' },
      ],
      bedNames: { b1: 'North Bed' },
      emptyOrRestingBedCount: 1,
      now: NOW,
    });

    expect(alerts).toEqual([
      {
        id: 'task_t-plant',
        type: 'water_needed',
        templateId: 't-plant',
        plantId: 'p-water',
        title: 'Chilli',
        message: 'Watering overdue by 3 days',
        severity: 'critical',
        iconKey: 'alert.water_needed',
        daysOverdue: 3,
        created_at,
      },
      {
        id: 'task_t-farm',
        type: 'prune_due',
        templateId: 't-farm',
        title: 'Farm',
        message: 'Pruning overdue by 2 days',
        severity: 'critical',
        iconKey: 'alert.prune_due',
        daysOverdue: 2,
        created_at,
      },
      {
        id: 'health_sick_p-sick',
        type: 'health_sick',
        plantId: 'p-sick',
        title: 'Brinjal',
        message: 'Marked sick — needs care',
        severity: 'critical',
        iconKey: 'alert.health_sick',
        daysOverdue: 0,
        created_at,
      },
      {
        id: 'rotation_b1',
        type: 'rotation_due',
        bedId: 'b1',
        title: 'North Bed',
        message: 'Same-family repeat — rotate this bed',
        severity: 'critical',
        iconKey: 'alert.rotation_due',
        daysOverdue: 0,
        created_at,
      },
      {
        id: 'task_t-bed',
        type: 'fertilise_due',
        templateId: 't-bed',
        bedId: 'b-unnamed',
        title: 'Bed',
        message: 'Fertilising overdue by 2 days',
        severity: 'warning',
        iconKey: 'alert.fertilise_due',
        daysOverdue: 2,
        created_at,
      },
      {
        id: 'harvest_p-ripe',
        type: 'harvest_due',
        plantId: 'p-ripe',
        title: 'Okra',
        message: 'Harvest overdue by 1 day',
        severity: 'warning',
        iconKey: 'alert.harvest_due',
        daysOverdue: 1,
        created_at,
      },
      {
        id: 'gap_b1_2026-04-01',
        type: 'rotation_due',
        bedId: 'b1',
        title: 'North Bed',
        message: 'Harvest gap risk (leafy) — stagger clearing',
        severity: 'warning',
        iconKey: 'alert.rotation_due',
        daysOverdue: 0,
        created_at,
      },
      {
        id: 'green_manure_2026_3',
        type: 'bed_resting_end',
        title: 'Green manure',
        message: 'Sow Sunhemp in 1 empty bed',
        severity: 'info',
        iconKey: 'alert.bed_resting_end',
        daysOverdue: 0,
        created_at,
      },
    ]);
  });
});

describe('sortAlerts', () => {
  it('orders critical before warning before info', () => {
    const base = {
      iconKey: 'general.warning' as const,
      message: '',
      created_at: '',
      daysOverdue: 0,
    };
    const alerts: FarmAlert[] = [
      { ...base, id: '1', type: 'pest_spotted', title: 'c', severity: 'info' },
      { ...base, id: '2', type: 'water_needed', title: 'b', severity: 'critical' },
      { ...base, id: '3', type: 'harvest_due', title: 'a', severity: 'warning' },
    ];
    expect(sortAlerts(alerts).map((a) => a.severity)).toEqual(['critical', 'warning', 'info']);
  });
});

describe('isActionable', () => {
  const base = {
    id: 'x',
    iconKey: 'general.warning' as const,
    title: '',
    message: '',
    created_at: '',
    daysOverdue: 0,
  };

  it('includes the conditions no count on the screen states', () => {
    expect(isActionable({ ...base, type: 'health_sick', severity: 'critical' })).toBe(true);
    expect(isActionable({ ...base, type: 'harvest_due', severity: 'warning' })).toBe(true);
    expect(isActionable({ ...base, type: 'rotation_due', severity: 'critical' })).toBe(true);
  });

  it('excludes anything a task already covers, whatever its type', () => {
    // The plot cards count scheduled work; a card for it here would be the same
    // fact twice, under counting rules that disagree.
    for (const type of ['water_needed', 'fertilise_due', 'prune_due', 'harvest_due'] as const) {
      expect(isActionable({ ...base, type, severity: 'warning', templateId: 't1' })).toBe(false);
    }
  });

  it('excludes the care types even with no template id, since they only arise from tasks', () => {
    for (const type of ['water_needed', 'fertilise_due', 'prune_due'] as const) {
      expect(isActionable({ ...base, type, severity: 'warning' })).toBe(false);
    }
  });

  it('excludes informational and advisory types', () => {
    // pest/stress are informational; green manure is advice, and renders as the
    // season block's closing line.
    for (const type of ['pest_spotted', 'health_stressed', 'bed_resting_end'] as const) {
      expect(isActionable({ ...base, type, severity: 'warning' })).toBe(false);
    }
  });

  it('separates the two harvest_due sources', () => {
    // Field-derived readiness has nothing to complete and belongs in the queue;
    // the same type built from an overdue harvest task does not.
    expect(isActionable({ ...base, type: 'harvest_due', severity: 'warning' })).toBe(true);
    expect(
      isActionable({ ...base, type: 'harvest_due', severity: 'warning', templateId: 't1' })
    ).toBe(false);
  });
});
