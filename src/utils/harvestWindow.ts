/**
 * When a plant can be harvested next: the one rule behind the Care Plan's
 * harvest round, the Today screen and the plant page.
 *
 * A tree used to have a single expected date, worked out once from its planting
 * date. Harvest it that year and it was never asked about again; miss it and it
 * was "overdue" for ever. A tree that bears every year has a season instead.
 *
 *   - `season`: comes round every year in the months a source states, once the
 *     plant is old enough. Never late, only in season or not.
 *   - `crop`: one harvest counted from planting. Late only after its last day.
 *
 * Coconut trees and leaf crops are not decided here: they have a recurring
 * harvest task (`taskSchedulingLogic`). A plant with neither a sourced season nor
 * a maturity range gets no window, and so no prompt.
 *
 * Pure — no React, no Firestore.
 */

import {
  PICKING_INTERVALS,
  byVariety,
  getLongCropRule,
  type LongCropRule,
  type MonthSpan,
} from '@/config/longCropCalendar';
import type { Plant, PlantCareProfile } from '@/types/database.types';
import { isSeasonalCrop } from '@/utils/cropFinish';
import {
  addDaysToDateKey,
  addMonthsToDateKey,
  calendarDaysBetweenKeys,
  farmDateKey,
} from '@/utils/farmDate';
import { leafHarvestInterval } from '@/utils/leafHarvest';
import { isSamePlantName } from '@/utils/plantAliases';
import { getPlantCareProfile, hasVarietyCareProfile } from '@/utils/plantCareDefaults';
import { isLivePlant } from '@/utils/plantHelpers';

/**
 * Days before a cut-and-come-again crop is prompted for its next picking.
 * Mirrors the default "Harvest leaves" cadence.
 */
export const CUT_AND_COME_AGAIN_INTERVAL_DAYS = 14;

/** How long a harvest stays open when its source gives one figure, not a range. */
const SINGLE_FIGURE_OPEN_DAYS = 30;

export type HarvestPhase =
  /** Opens on a later day. */
  | 'upcoming'
  /** Can be harvested now. */
  | 'open'
  /** A one-season crop past the last day of its range with no harvest logged. */
  | 'late'
  /** Harvested, with nothing further to expect. */
  | 'done';

export interface HarvestWindow {
  kind: 'season' | 'crop';
  phase: HarvestPhase;
  /** Farm dates (YYYY-MM-DD), both included. */
  opensOn: string;
  closesOn: string;
  /** Open again for another picking, not for the first of the season or crop. */
  isRepeatPicking: boolean;
}

type DateRange = Pick<HarvestWindow, 'opensOn' | 'closesOn'>;

const cropNameOf = (plant: Plant): string => plant.plant_variety || plant.name;

const profileOf = (plant: Plant): PlantCareProfile | null =>
  getPlantCareProfile(cropNameOf(plant), plant.plant_type);

const isTree = (plant: Plant): boolean =>
  plant.plant_type === 'fruit_tree' || plant.plant_type === 'timber_tree';

const plantedKeyOf = (plant: Plant): string | null => {
  const plantedOn = plant.planting_date || plant.sow_date;
  return plantedOn ? farmDateKey(plantedOn) : null;
};

/** The later of two farm dates, either of which may be missing. */
export function latestDateKey(a: string | null, b: string | null): string | null {
  if (a === null || b === null) return a ?? b;
  return a > b ? a : b;
}

/** The harvest months of a plant that bears every year, or null when no source gives them. */
export function harvestSpansOf(plant: Plant): readonly MonthSpan[] | null {
  const rule = getLongCropRule(plant);
  if (!rule || rule.cropMonths) return null;
  return byVariety(rule.harvestSpansByVariety, plant.variety) ?? rule.harvestSpans ?? null;
}

/** Days until a crop already picked is ready again, or null when it is picked once. */
const pickingInterval = (plant: Plant, rule: LongCropRule | null): number | null => {
  if (rule?.pickingIntervalDays) return rule.pickingIntervalDays;
  const listed = PICKING_INTERVALS.find(
    (entry) =>
      entry.plantType === plant.plant_type && isSamePlantName(entry.plantName, cropNameOf(plant))
  );
  if (listed) return listed.days;
  return plant.harvest_mode === 'cut_and_come_again' ? CUT_AND_COME_AGAIN_INTERVAL_DAYS : null;
};

/** Stages only a plant that has already borne can be in. */
const BEARING_STAGES: ReadonlySet<string> = new Set(['flowering', 'fruiting', 'dormant', 'mature']);

/**
 * The day a plant that bears for years is old enough to: the source's own age
 * where it gives one, else the catalog's. Null when neither is known.
 */
export function firstHarvestKey(plant: Plant): string | null {
  const plantedKey = plantedKeyOf(plant);
  if (!plantedKey) return null;
  const sourced = getLongCropRule(plant)?.firstHarvestMonths;
  if (sourced) return addMonthsToDateKey(plantedKey, sourced.min);

  // A type-wide default says nothing about this plant.
  if (!hasVarietyCareProfile(cropNameOf(plant), plant.plant_type)) return null;
  const profile = profileOf(plant);
  if (profile?.yearsToFirstHarvest) {
    return addMonthsToDateKey(plantedKey, Math.round(profile.yearsToFirstHarvest * 12));
  }
  // Only a tree's `daysToHarvest` counts from flowering.
  if (isTree(plant) || !profile?.daysToHarvest) return null;
  return addDaysToDateKey(plantedKey, profile.daysToHarvest.min);
}

/** Whether a plant bears by today: it has, it is old enough, or its stage says so. */
const bearingFrom = (plant: Plant, harvestedKey: string | null): string | null => {
  if (harvestedKey !== null) return '';
  if (plantedKeyOf(plant)) return firstHarvestKey(plant);
  return BEARING_STAGES.has(plant.growth_stage ?? '') ? '' : null;
};

const monthStart = (year: number, month: number): string =>
  `${year}-${String(month).padStart(2, '0')}-01`;

/** Every run of a harvest season near today, earliest first. */
const seasonsAround = (spans: readonly MonthSpan[], todayKey: string): DateRange[] => {
  const year = Number(todayKey.slice(0, 4));
  return [year - 1, year, year + 1]
    .flatMap((startYear) =>
      spans.map(([start, end]) => {
        const endYear = end < start ? startYear + 1 : startYear;
        const afterEnd = addMonthsToDateKey(monthStart(endYear, end), 1) ?? '';
        return {
          opensOn: monthStart(startYear, start),
          closesOn: addDaysToDateKey(afterEnd, -1) ?? '',
        };
      })
    )
    .sort((a, b) => a.opensOn.localeCompare(b.opensOn));
};

const seasonWindow = (
  plant: Plant,
  rule: LongCropRule,
  spans: readonly MonthSpan[],
  harvestedKey: string | null,
  todayKey: string
): HarvestWindow | null => {
  const bearingKey = bearingFrom(plant, harvestedKey);
  if (bearingKey === null) return null;
  const window = (
    range: DateRange,
    phase: HarvestPhase,
    isRepeatPicking = false
  ): HarvestWindow => ({
    kind: 'season',
    phase,
    ...range,
    isRepeatPicking,
  });

  const seasons = seasonsAround(spans, todayKey)
    .filter((season) => season.closesOn >= bearingKey)
    .map((season) => (season.opensOn < bearingKey ? { ...season, opensOn: bearingKey } : season));
  const next = seasons.find((season) => season.opensOn > todayKey);
  const upcoming = next ? window(next, 'upcoming') : null;

  const current = seasons.find(
    (season) => season.opensOn <= todayKey && todayKey <= season.closesOn
  );
  if (!current) return upcoming;
  if (harvestedKey === null || harvestedKey < current.opensOn) return window(current, 'open');

  // Harvested this season: ready again after the picking interval, if one is known.
  const interval = pickingInterval(plant, rule);
  const againOn = interval ? addDaysToDateKey(harvestedKey, interval) : null;
  if (!againOn || againOn > current.closesOn) return upcoming;
  return window({ ...current, opensOn: againOn }, againOn <= todayKey ? 'open' : 'upcoming', true);
};

/** The days a crop harvested once is ready between, or null when nothing says. */
const cropRange = (plant: Plant, rule: LongCropRule | null): DateRange | null => {
  const range = (opensOn: string | null, closesOn: string | null): DateRange | null => {
    if (!opensOn || !closesOn) return null;
    return opensOn === closesOn
      ? { opensOn, closesOn: addDaysToDateKey(opensOn, SINGLE_FIGURE_OPEN_DAYS) ?? closesOn }
      : { opensOn, closesOn };
  };

  const plantedKey = plantedKeyOf(plant);
  if (plantedKey && rule?.cropMonths) {
    const { min, max } = rule.cropMonths;
    return range(addMonthsToDateKey(plantedKey, min), addMonthsToDateKey(plantedKey, max));
  }

  // A tree's `daysToHarvest` counts from flowering, so only a crop's is used. A
  // perennial vegetable (drumstick, ivy gourd) is sown and first picked like one.
  if (plant.plant_type !== 'vegetable' && !isSeasonalCrop(plant, profileOf(plant))) return null;
  const days = profileOf(plant)?.daysToHarvest;
  if (plantedKey && days) {
    return range(addDaysToDateKey(plantedKey, days.min), addDaysToDateKey(plantedKey, days.max));
  }

  // No planting date to count from: the date stored with the plant is all there is.
  const storedKey = plant.expected_harvest_date ? farmDateKey(plant.expected_harvest_date) : null;
  return storedKey ? { opensOn: storedKey, closesOn: storedKey } : null;
};

const cropWindow = (
  plant: Plant,
  rule: LongCropRule | null,
  harvestedKey: string | null,
  todayKey: string
): HarvestWindow | null => {
  const range = cropRange(plant, rule);
  if (!range) return null;
  const window = (phase: HarvestPhase): HarvestWindow => ({
    kind: 'crop',
    phase,
    ...range,
    isRepeatPicking: false,
  });

  if (harvestedKey !== null && harvestedKey >= range.opensOn) {
    // Picked again and again until the grower says the crop is finished.
    const interval = pickingInterval(plant, rule);
    const againOn = interval ? addDaysToDateKey(harvestedKey, interval) : null;
    if (!againOn) return window('done');
    return {
      kind: 'crop',
      phase: againOn <= todayKey ? 'open' : 'upcoming',
      opensOn: againOn,
      closesOn: latestDateKey(range.closesOn, againOn) ?? againOn,
      isRepeatPicking: true,
    };
  }
  if (todayKey < range.opensOn) return window('upcoming');
  if (todayKey <= range.closesOn) return window('open');
  // A crop of one season is then asked whether it is finished. A longer one is
  // not, so an unlogged first harvest would stay late for the rest of its life.
  return isSeasonalCrop(plant, profileOf(plant)) ? window('late') : null;
};

/**
 * When this plant can be harvested next, or null when there is nothing to say.
 *
 * `harvestedKey` is the farm date of its newest harvest from wherever it was
 * recorded; left out, the plant's own `last_harvest_date` is used.
 */
export function getHarvestWindow(
  plant: Plant,
  options: { harvestedKey?: string | null; now?: Date | number } = {}
): HarvestWindow | null {
  if (plant.plant_type === 'coconut_tree' || leafHarvestInterval(plant) !== null) return null;
  const todayKey = farmDateKey(options.now ?? Date.now());
  if (!todayKey) return null;

  const stampedKey = plant.last_harvest_date ? farmDateKey(plant.last_harvest_date) : null;
  const harvestedKey = latestDateKey(options.harvestedKey ?? null, stampedKey);

  const rule = getLongCropRule(plant);
  const spans = harvestSpansOf(plant);
  if (rule && spans) return seasonWindow(plant, rule, spans, harvestedKey, todayKey);
  return cropWindow(plant, rule, harvestedKey, todayKey);
}

/** Days until the window opens; 0 while it is open; minus the days a late crop is late. */
export function daysUntilHarvest(window: HarvestWindow, todayKey: string): number | null {
  if (window.phase === 'open') return 0;
  return calendarDaysBetweenKeys(
    todayKey,
    window.phase === 'late' ? window.closesOn : window.opensOn
  );
}

/** Crops whose yearly season is open and not yet harvested, by name. */
export function cropsInSeason(plants: readonly Plant[], now: Date | number = Date.now()): string[] {
  const names = plants
    .filter(isLivePlant)
    .filter((plant) => {
      const window = getHarvestWindow(plant, { now });
      return window?.kind === 'season' && window.phase === 'open';
    })
    .map(cropNameOf);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}
