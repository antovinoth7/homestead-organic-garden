import {
  harvestTotalLabel,
  summarizeHarvests,
  computeHarvestsReady,
  isHarvestJournalEntry,
  isHarvestSatisfied,
  getHarvestBasis,
  CUT_AND_COME_AGAIN_INTERVAL_DAYS,
  type HarvestReadyItem,
} from '@/utils/harvestStats';
import type { JournalEntry } from '@/types/database.types';
import { JournalEntryType } from '@/types/database.types';
import { makeJournalEntry } from '../fixtures/journal.fixtures';
import { makePlant } from '../fixtures/plant.fixtures';
import { makeTaskTemplate } from '../fixtures/task.fixtures';

describe('harvestStats', () => {
  describe('isHarvestJournalEntry', () => {
    it('accepts a harvest entry', () => {
      expect(
        isHarvestJournalEntry(makeJournalEntry({ entry_type: JournalEntryType.Harvest }))
      ).toBe(true);
    });

    it('rejects other entry types', () => {
      for (const type of [
        JournalEntryType.Observation,
        JournalEntryType.PestDisease,
        JournalEntryType.Issue,
        JournalEntryType.Milestone,
        JournalEntryType.Other,
      ]) {
        expect(isHarvestJournalEntry(makeJournalEntry({ entry_type: type }))).toBe(false);
      }
    });

    it('rejects an entry with no entry_type at all', () => {
      // This pins the claim that moving the harvest filter server-side changes
      // nothing: a Firestore `where('entry_type','==',...)` never matches a
      // document missing the field, and neither does this predicate. A legacy
      // document without the field was already excluded client-side.
      expect(isHarvestJournalEntry({} as JournalEntry)).toBe(false);
      expect(isHarvestJournalEntry({ entry_type: undefined } as unknown as JournalEntry)).toBe(
        false
      );
    });
  });

  describe('summarizeHarvests', () => {
    it('returns zeros for no entries', () => {
      expect(summarizeHarvests([])).toEqual({
        count: 0,
        total: 0,
        average: 0,
        unit: 'pcs',
        excludedCount: 0,
      });
    });

    it('totals and averages quantities, picking up the unit', () => {
      const entries = [
        makeJournalEntry({ id: 'a', harvest_quantity: 4, harvest_unit: 'kg' }),
        makeJournalEntry({ id: 'b', harvest_quantity: 6, harvest_unit: 'kg' }),
      ];
      const s = summarizeHarvests(entries);
      expect(s.count).toBe(2);
      expect(s.total).toBe(10);
      expect(s.average).toBe(5);
      expect(s.unit).toBe('kg');
      expect(s.excludedCount).toBe(0);
    });

    it('converts weight units into one kg total rather than adding raw numbers', () => {
      const s = summarizeHarvests([
        makeJournalEntry({ id: 'a', harvest_quantity: 2, harvest_unit: 'kg' }),
        makeJournalEntry({ id: 'b', harvest_quantity: 500, harvest_unit: 'g' }),
      ]);
      expect(s.total).toBe(2.5);
      expect(s.unit).toBe('kg');
    });

    // The defect this replaces: 2 kg + 3 bunches was reported as "5 kg",
    // taking its unit from whichever entry happened to come first.
    it('excludes count units from a weight total and says how many it left out', () => {
      const s = summarizeHarvests([
        makeJournalEntry({ id: 'a', harvest_quantity: 2, harvest_unit: 'kg' }),
        makeJournalEntry({ id: 'b', harvest_quantity: 3, harvest_unit: 'bunches' }),
      ]);
      expect(s.count).toBe(2);
      expect(s.total).toBe(2);
      expect(s.average).toBe(2);
      expect(s.unit).toBe('kg');
      expect(s.excludedCount).toBe(1);
    });

    it('totals counts when nothing was weighed', () => {
      const s = summarizeHarvests([
        makeJournalEntry({ id: 'a', harvest_quantity: 12, harvest_unit: 'pcs' }),
        makeJournalEntry({ id: 'b', harvest_quantity: 8, harvest_unit: 'bunches' }),
      ]);
      expect(s.unit).toBe('pcs');
      expect(s.total).toBe(20);
      expect(s.excludedCount).toBe(0);
    });

    it('derives the basis from whether anything was weighed', () => {
      expect(getHarvestBasis([makeJournalEntry({ harvest_unit: 'pcs' })])).toBe('pcs');
      expect(getHarvestBasis([makeJournalEntry({ harvest_unit: 'g' })])).toBe('kg');
      expect(getHarvestBasis([])).toBe('pcs');
    });
  });

  describe('isHarvestSatisfied', () => {
    it('is unsatisfied with nothing harvested', () => {
      expect(isHarvestSatisfied('one_shot', null, null)).toBe(false);
    });

    it('is unsatisfied when the only harvest predates the due date', () => {
      expect(isHarvestSatisfied('one_shot', -1, 30)).toBe(false);
    });

    it('is satisfied by a harvest on or after the due date', () => {
      expect(isHarvestSatisfied('one_shot', 0, 0)).toBe(true);
      expect(isHarvestSatisfied(null, 3, 3)).toBe(true);
    });

    it('re-arms a cut-and-come-again crop after a full picking cycle', () => {
      expect(
        isHarvestSatisfied('cut_and_come_again', 0, CUT_AND_COME_AGAIN_INTERVAL_DAYS - 1)
      ).toBe(true);
      expect(isHarvestSatisfied('cut_and_come_again', 0, CUT_AND_COME_AGAIN_INTERVAL_DAYS)).toBe(
        false
      );
    });

    it('does not re-arm any other mode', () => {
      expect(isHarvestSatisfied('one_shot', 0, 90)).toBe(true);
      expect(isHarvestSatisfied(null, 0, 90)).toBe(true);
    });
  });

  describe('harvestTotalLabel', () => {
  const harvest = (harvest_quantity: number | null, harvest_unit: string | null): JournalEntry =>
    makeJournalEntry({
      entry_type: JournalEntryType.Harvest,
      harvest_quantity,
      harvest_unit,
    } as Partial<JournalEntry>);

  it('totals weights to one decimal, and counts whole', () => {
    expect(harvestTotalLabel([harvest(2, 'kg'), harvest(250, 'g')])).toBe('2.3 kg');
    expect(harvestTotalLabel([harvest(12, 'pcs'), harvest(28, 'pcs')])).toBe('40 pcs');
  });

  it('counts the harvests when none had an amount', () => {
    expect(harvestTotalLabel([harvest(null, null)])).toBe('1 harvest');
    expect(harvestTotalLabel([harvest(null, null), harvest(null, null)])).toBe('2 harvests');
  });

  it('is null for a crop never harvested', () => {
    expect(harvestTotalLabel([])).toBeNull();
  });
});

describe('computeHarvestsReady', () => {
    const NOW = new Date('2026-08-22T06:30:00.000Z'); // 22 Aug 2026, noon IST
    const coconut = makePlant({ id: 'coco-1', plant_type: 'coconut_tree', name: 'Coconut A' });
    const mango = makePlant({ id: 'mango-1', plant_type: 'fruit_tree', name: 'Mango' });

    const harvestedOn = (plantId: string, date: Date, id = `h-${plantId}`): JournalEntry =>
      makeJournalEntry({ id, plant_id: plantId, created_at: date.toISOString() });

    it('falls back on the stored date of a crop with no planting date', () => {
      const plant = makePlant({
        id: 'tomato-1',
        plant_type: 'vegetable',
        expected_harvest_date: '2026-08-25T12:30:00.000Z',
      });
      const items = computeHarvestsReady([plant], [], NOW);
      expect(items).toHaveLength(1);
      expect(items[0]?.isReady).toBe(true);
      expect(items[0]?.daysUntil).toBe(3);
      expect(items[0]?.source).toBe('estimate');
      expect(items[0]?.taskId).toBeUndefined();
    });

    it('stops asking about a finished crop', () => {
      const plant = makePlant({
        expected_harvest_date: '2026-08-25T12:30:00.000Z',
        archived_at: '2026-08-20T00:00:00.000Z',
      });
      expect(computeHarvestsReady([plant], [], NOW)).toEqual([]);
    });

    it('never lists a palm from its stored first-harvest date', () => {
      const palm = makePlant({ ...coconut, expected_harvest_date: '2012-08-22' });
      expect(computeHarvestsReady([palm], [], NOW)).toEqual([]);
    });

    it('uses an enabled harvest task ahead of the plant estimate', () => {
      const plant = makePlant({
        id: 'tomato-1',
        expected_harvest_date: '2026-08-29T12:30:00.000Z',
      });
      const task = makeTaskTemplate({
        id: 'harvest-task',
        plant_id: plant.id,
        task_type: 'harvest',
        enabled: true,
        next_due_at: '2026-08-24T12:30:00.000Z',
      });
      const items = computeHarvestsReady([plant], [], NOW, [task]);
      expect(items[0]?.daysUntil).toBe(2);
      expect(items[0]?.source).toBe('scheduled_task');
      // The Care Plan's harvest round completes this task from its + Log.
      expect(items[0]?.taskId).toBe('harvest-task');
    });

    it('keeps a supported harvest date that is approaching but not yet ready', () => {
      const plant = makePlant({ expected_harvest_date: '2026-09-05T12:30:00.000Z' });
      const items = computeHarvestsReady([plant], [], NOW);
      expect(items).toHaveLength(1);
      expect(items[0]?.isReady).toBe(false);
      expect(items[0]?.daysUntil).toBeGreaterThan(7);
    });

    it('keeps a missed explicit window visible as an overdue check', () => {
      const plant = makePlant({ expected_harvest_date: '2026-08-10T12:30:00.000Z' });
      const items = computeHarvestsReady([plant], [], NOW);
      expect(items[0]?.daysUntil).toBe(-12);
      expect(items[0]?.isReady).toBe(true);
    });

    it('drops dates beyond the 30-day horizon', () => {
      const plant = makePlant({ expected_harvest_date: '2026-10-10T12:30:00.000Z' });
      expect(computeHarvestsReady([plant], [], NOW)).toEqual([]);
    });

    it('returns the most urgent check first, whatever order the plants arrive in', () => {
      const items = computeHarvestsReady(
        [
          makePlant({ id: 'far', name: 'Far', expected_harvest_date: '2026-09-19T12:30:00.000Z' }),
          makePlant({
            id: 'late',
            name: 'Late',
            expected_harvest_date: '2026-08-19T12:30:00.000Z',
          }),
          makePlant({
            id: 'soon',
            name: 'Soon',
            expected_harvest_date: '2026-08-27T12:30:00.000Z',
          }),
        ],
        [],
        NOW
      );
      expect(items.map((item) => item.daysUntil)).toEqual([-3, 5, 28]);
    });

    it('breaks a same-day tie on plant name so the order cannot reshuffle', () => {
      const sameDay = '2026-08-25T12:30:00.000Z';
      const items = computeHarvestsReady(
        [
          makePlant({ id: 'k', name: 'Keerai', expected_harvest_date: sameDay }),
          makePlant({ id: 'b', name: 'Brinjal', expected_harvest_date: sameDay }),
        ],
        [],
        NOW
      );
      expect(items.map((item) => item.plant.name)).toEqual(['Brinjal', 'Keerai']);
    });

    // The horizon is unchanged by the Harvest Ready / Harvest soon split — a
    // look-ahead crop is still returned, just flagged so the screen can defer it
    // below the work that is actually due rather than pinning it to the top.
    it('returns a crop twelve days out, flagged as not ready', () => {
      const plant = makePlant({ expected_harvest_date: '2026-09-03T12:30:00.000Z' });
      const items = computeHarvestsReady([plant], [], NOW);
      expect(items[0]?.daysUntil).toBe(12);
      expect(items[0]?.isReady).toBe(false);
    });

    it('suppresses a one-off farmer date once harvest was logged on or after it', () => {
      const plant = makePlant({
        id: 'tom-1',
        expected_harvest_date: '2026-08-20T12:30:00.000Z',
      });
      expect(
        computeHarvestsReady(
          [plant],
          [harvestedOn(plant.id, new Date('2026-08-21T06:30:00.000Z'))],
          NOW
        )
      ).toEqual([]);
    });

    it('does not invent generic coconut or fruit-tree cycles from harvest history', () => {
      expect(
        computeHarvestsReady(
          [coconut, mango],
          [
            harvestedOn(coconut.id, new Date('2026-06-20T06:30:00.000Z')),
            harvestedOn(mango.id, new Date('2026-02-20T06:30:00.000Z')),
          ],
          NOW
        )
      ).toEqual([]);
    });

    // The lookups below moved out of the per-plant loop into one-pass Maps.
    // These pin the edges that shape did not previously exercise.
    it('picks the earliest of several harvest tasks for one plant', () => {
      const plant = makePlant({ id: 'okra-1', plant_type: 'vegetable' });
      const items = computeHarvestsReady([plant], [], NOW, [
        makeTaskTemplate({
          id: 'late',
          plant_id: plant.id,
          task_type: 'harvest',
          next_due_at: '2026-09-10T12:30:00.000Z',
        }),
        makeTaskTemplate({
          id: 'early',
          plant_id: plant.id,
          task_type: 'harvest_leaves',
          next_due_at: '2026-08-24T12:30:00.000Z',
        }),
      ]);
      expect(items).toHaveLength(1);
      expect(items[0]?.source).toBe('scheduled_task');
      expect(items[0]?.daysUntil).toBe(2);
    });

    it('ignores a harvest task with no due date rather than throwing', () => {
      const plant = makePlant({
        id: 'brinjal-1',
        plant_type: 'vegetable',
        expected_harvest_date: '2026-08-25T12:30:00.000Z',
      });
      const items = computeHarvestsReady([plant], [], NOW, [
        makeTaskTemplate({
          id: 'broken',
          plant_id: plant.id,
          task_type: 'harvest',
          next_due_at: null as unknown as string,
        }),
      ]);
      // Falls back to the crop's own dates instead of being suppressed or crashing.
      expect(items).toHaveLength(1);
      expect(items[0]?.source).toBe('estimate');
    });

    it('does not let another plant’s harvest suppress this one', () => {
      const plant = makePlant({
        id: 'chilli-1',
        plant_type: 'vegetable',
        expected_harvest_date: '2026-08-25T12:30:00.000Z',
      });
      const items = computeHarvestsReady(
        [plant],
        [harvestedOn('someone-else', new Date('2026-08-26T06:30:00.000Z'))],
        NOW
      );
      expect(items).toHaveLength(1);
    });

    it('does not let an unparseable harvest date suppress a farmer date', () => {
      const plant = makePlant({
        id: 'beans-1',
        plant_type: 'vegetable',
        expected_harvest_date: '2026-08-25T12:30:00.000Z',
      });
      const items = computeHarvestsReady(
        [plant],
        [makeJournalEntry({ id: 'bad', plant_id: plant.id, created_at: 'not-a-date' })],
        NOW
      );
      expect(items).toHaveLength(1);
    });

    // Both write paths now feed the same suppression. Before this, a logged
    // harvest cleared only the Care Plan and a completed task cleared only the
    // Today alert, so whichever way the farmer recorded it, one surface kept asking.
    it('suppresses a scheduled harvest task once a harvest was logged on or after its due date', () => {
      const plant = makePlant({ id: 'keerai-1', plant_type: 'spinach' });
      const task = makeTaskTemplate({
        id: 'harvest-task',
        plant_id: plant.id,
        task_type: 'harvest_leaves',
        enabled: true,
        next_due_at: '2026-08-20T12:30:00.000Z',
      });
      expect(
        computeHarvestsReady(
          [plant],
          [harvestedOn(plant.id, new Date('2026-08-21T06:30:00.000Z'))],
          NOW,
          [task]
        )
      ).toEqual([]);
    });

    it('keeps a scheduled task visible once it has advanced past the logged harvest', () => {
      const plant = makePlant({ id: 'keerai-2', plant_type: 'spinach' });
      const task = makeTaskTemplate({
        id: 'harvest-task',
        plant_id: plant.id,
        task_type: 'harvest_leaves',
        enabled: true,
        // Rescheduled by markTaskDone after the harvest below was logged.
        next_due_at: '2026-09-04T12:30:00.000Z',
      });
      const items = computeHarvestsReady(
        [plant],
        [harvestedOn(plant.id, new Date('2026-08-21T06:30:00.000Z'))],
        NOW,
        [task]
      );
      expect(items).toHaveLength(1);
      expect(items[0]?.source).toBe('scheduled_task');
    });

    it('reads last_harvest_date, so a completed harvest task also clears the card', () => {
      const plant = makePlant({
        id: 'brinjal-2',
        plant_type: 'vegetable',
        expected_harvest_date: '2026-08-20T12:30:00.000Z',
        last_harvest_date: '2026-08-21T06:30:00.000Z',
      });
      expect(computeHarvestsReady([plant], [], NOW)).toEqual([]);
    });

    it('re-arms a cut-and-come-again crop a full picking cycle after its last harvest', () => {
      const base = {
        id: 'keerai-3',
        plant_type: 'spinach' as const,
        harvest_mode: 'cut_and_come_again' as const,
        expected_harvest_date: '2026-08-01T12:30:00.000Z',
      };
      // Picked 3 days ago — listed as coming, but nothing to do yet.
      const [resting] = computeHarvestsReady(
        [makePlant({ ...base, last_harvest_date: '2026-08-19T06:30:00.000Z' })],
        [],
        NOW
      );
      expect(resting).toMatchObject({ isReady: false, daysUntil: 11 });
      // Picked 15 days ago — due for the next picking.
      const items = computeHarvestsReady(
        [makePlant({ ...base, last_harvest_date: '2026-08-07T06:30:00.000Z' })],
        [],
        NOW
      );
      expect(items).toHaveLength(1);
      expect(items[0]?.isReady).toBe(true);
    });

    it('takes a crop picked every few days off the ready list once it is picked', () => {
      const brinjal = makePlant({
        id: 'brinjal-3',
        name: 'Brinjal',
        plant_variety: 'Brinjal',
        plant_type: 'vegetable',
        planting_date: '2026-04-20',
      });
      const pickedOn = (day: string): HarvestReadyItem | undefined =>
        computeHarvestsReady([{ ...brinjal, last_harvest_date: day }], [], NOW)[0];
      expect(pickedOn('2026-08-22')).toMatchObject({ isReady: false, daysUntil: 5 });
      expect(pickedOn('2026-08-17')).toMatchObject({ isReady: true, daysUntil: 0 });
    });

    it('lists a tree in its harvest months, and says when they end', () => {
      const guava = makePlant({
        id: 'guava-1',
        name: 'Guava',
        plant_variety: 'Guava',
        plant_type: 'fruit_tree',
        planting_date: '2020-07-01',
      });
      // Guava is picked February to July and September to January.
      expect(computeHarvestsReady([guava], [], NOW)[0]).toMatchObject({
        source: 'season',
        daysUntil: 10,
        isReady: false,
      });
      const inSeason = computeHarvestsReady([guava], [], new Date('2026-06-10T06:30:00.000Z'));
      expect(inSeason[0]).toMatchObject({ isReady: true, daysUntil: 0, seasonEnds: 'July' });
    });

    it('does not re-arm a one_shot crop after its harvest', () => {
      const plant = makePlant({
        id: 'onion-1',
        plant_type: 'vegetable',
        harvest_mode: 'one_shot',
        expected_harvest_date: '2026-08-01T12:30:00.000Z',
        last_harvest_date: '2026-08-02T06:30:00.000Z',
      });
      expect(computeHarvestsReady([plant], [], NOW)).toEqual([]);
    });

    it('suppresses using the newest harvest even when entries are out of order', () => {
      const plant = makePlant({
        id: 'gourd-1',
        plant_type: 'vegetable',
        expected_harvest_date: '2026-08-25T12:30:00.000Z',
      });
      const items = computeHarvestsReady(
        [plant],
        [
          harvestedOn(plant.id, new Date('2026-08-26T06:30:00.000Z'), 'newest'),
          harvestedOn(plant.id, new Date('2026-07-01T06:30:00.000Z'), 'oldest'),
        ],
        NOW
      );
      expect(items).toEqual([]);
    });
  });
});
