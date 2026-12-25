import type {
  GrowthStage,
  GrowthStageDurations,
  JournalEntry,
  NumericRange,
  Plant,
} from '@/types/database.types';
import {
  COCONUT_CULTIVARS,
  COCONUT_PALM_TYPES,
  type CoconutCultivar,
  type CoconutPalmType,
} from '@/config/coconutCultivars';
import { coconutJobsForMonth } from '@/config/coconutCalendar';
import { isHarvestJournalEntry } from '@/utils/harvestStats';
import {
  addMonthsToDateKey,
  calendarDaysBetweenKeys,
  calendarMonthsBetweenKeys,
  farmDateKey,
  formatFarmDate,
} from '@/utils/farmDate';

/**
 * Everything the app works out about a coconut palm from its variety and
 * planting date. Pure and Firebase-free.
 *
 * Care intervals are not here: watering, manure and crown cleaning come from
 * the Coconut care profile, like every other plant. An age table used to carry
 * its own set, and whichever ran last on the add-plant form won.
 */

// ─── Variety ────────────────────────────────────────────────────────────────

export interface CoconutPalm {
  palmType: CoconutPalmType;
  /** What to call the palm type on screen, e.g. "Dwarf palm". */
  typeLabel: string;
  /** The recognised variety's name, or null when only a type is known. */
  cultivarName: string | null;
  /** Where the variety comes from, or null when only a type is known. */
  origin: string | null;
  floweringMonths: number;
  nutsPerYear: NumericRange | null;
  yieldBasis: string | null;
  note: string | null;
  /** True when the variety is blank or unknown, so tall-palm ages stand in. */
  assumed: boolean;
}

/** Everything but letters, digits and the vowel signs Tamil needs. */
const SEPARATORS = /[^\p{L}\p{N}\p{M}]+/gu;

const compact = (value: string): string => value.toLowerCase().replace(SEPARATORS, '');

/** Abbreviations this short only count as a word of their own ("COD", not "code"). */
const SHORT_ALIAS_LENGTH = 3;

const CULTIVARS_BY_KEY: ReadonlyMap<string, CoconutCultivar> = new Map(
  COCONUT_CULTIVARS.flatMap((cultivar) =>
    [cultivar.name, ...(cultivar.aliases ?? [])].map((name) => [compact(name), cultivar] as const)
  )
);

const palmFromCultivar = (cultivar: CoconutCultivar): CoconutPalm => ({
  palmType: cultivar.palmType,
  typeLabel: cultivar.typeLabel ?? COCONUT_PALM_TYPES[cultivar.palmType].label,
  cultivarName: cultivar.name,
  origin: cultivar.origin,
  floweringMonths: cultivar.floweringMonths,
  nutsPerYear: cultivar.nutsPerYear ?? null,
  yieldBasis: cultivar.yieldBasis ?? null,
  note: cultivar.note ?? null,
  assumed: false,
});

const palmFromType = (palmType: CoconutPalmType, assumed = false): CoconutPalm => {
  const info = COCONUT_PALM_TYPES[palmType];
  return {
    palmType,
    typeLabel: info.label,
    cultivarName: null,
    origin: null,
    floweringMonths: info.floweringMonths,
    nutsPerYear: info.nutsPerYear ?? null,
    yieldBasis: info.yieldBasis ?? null,
    note: null,
    assumed,
  };
};

/**
 * Work out which palm a variety name means: the named variety, else the type
 * its words describe, else a tall palm.
 *
 * The variety box takes free text, so this also reads abbreviations (WCT),
 * crosses ("COD x WCT"), and the plain `Dwarf` / `Tall` / `Hybrid` labels
 * migration 017 left on older palms. Tall is the fallback because it is the
 * standard palm here and the slowest to bear; `assumed` lets the page say so.
 */
export function resolveCoconutPalm(variety: string | null | undefined): CoconutPalm {
  const typed = (variety ?? '').toLowerCase().replace('×', ' x ');
  const key = compact(typed);
  const exact = CULTIVARS_BY_KEY.get(key);
  if (exact) return palmFromCultivar(exact);

  const words = typed.split(SEPARATORS).filter(Boolean);
  const named = new Set<CoconutCultivar>();
  for (const [name, cultivar] of CULTIVARS_BY_KEY) {
    const mentioned = name.length <= SHORT_ALIAS_LENGTH ? words.includes(name) : key.includes(name);
    if (mentioned) named.add(cultivar);
  }
  // "VHC 2 (ECT x MYD)" names its parents too, so a named hybrid wins over them.
  const namedHybrid = [...named].find((cultivar) => cultivar.palmType === 'hybrid');
  const [onlyNamed] = named;
  const crossAt = words.indexOf('x');
  const isCross =
    (crossAt > 0 && crossAt < words.length - 1) || words.includes('dxt') || words.includes('txd');

  if (namedHybrid) return palmFromCultivar(namedHybrid);
  if (isCross || key.includes('hybrid') || key.includes('ஒட்டு')) return palmFromType('hybrid');
  if (onlyNamed && named.size === 1) return palmFromCultivar(onlyNamed);

  const saysDwarf = key.includes('dwarf') || key.includes('குட்டை');
  const saysTall = key.includes('tall') || key.includes('நெட்டை');
  if (saysDwarf && saysTall) return palmFromType('hybrid');
  if (saysDwarf) return palmFromType('dwarf');
  return palmFromType('tall', !saysTall);
}

// ─── Age and stage ──────────────────────────────────────────────────────────

export type CoconutStage =
  | 'newly_planted' // the first two years
  | 'growing' // two years to the first flowers
  | 'first_flowering' // the year the first nuts take to ripen
  | 'bearing' // up to 15 years
  | 'full_bearing'; // 15 years on

const STAGE_LABELS: Record<CoconutStage, string> = {
  newly_planted: 'Newly planted',
  growing: 'Growing',
  first_flowering: 'First flowering',
  bearing: 'Bearing',
  full_bearing: 'Full bearing',
};

const GROWTH_STAGE_BY_COCONUT_STAGE: Record<CoconutStage, GrowthStage> = {
  newly_planted: 'seedling',
  growing: 'vegetative',
  first_flowering: 'flowering',
  bearing: 'fruiting',
  full_bearing: 'mature',
};

/**
 * TNAU waters, shades and part-manures a palm as a young plant for two years:
 * "For the first two years from planting, irrigate @ 45 litres".
 */
const YOUNG_PALM_MONTHS = 24;
/** TNAU: nuts are harvested at twelve months old. */
const NUT_RIPENING_MONTHS = 12;
/**
 * TNAU picks mother palms at "20 years or more (5 years after reaching full
 * bearing capacity)", which puts full bearing at 15 years.
 */
const FULL_BEARING_MONTHS = 180;
/** CPCRI: West Coast Tall "yields economically for about 75 years or more". */
const PRODUCTIVE_LIFE_MONTHS = 900;

const DAYS_PER_MONTH = 365.25 / 12;

function stageAtAge(ageMonths: number, palm: CoconutPalm): CoconutStage {
  if (ageMonths < YOUNG_PALM_MONTHS) return 'newly_planted';
  if (ageMonths < palm.floweringMonths) return 'growing';
  if (ageMonths < palm.floweringMonths + NUT_RIPENING_MONTHS) return 'first_flowering';
  if (ageMonths < FULL_BEARING_MONTHS) return 'bearing';
  return 'full_bearing';
}

/**
 * The same thresholds as linear stage durations, for the growth-stage timeline.
 * The last one runs to the end of a palm's productive life.
 *
 * With a planting date they are that palm's own days, leap years included, so
 * the timeline turns over on the same day as the stage. Without one they are
 * averages.
 */
export function getCoconutStageDurations(
  variety: string | null | undefined,
  plantingDate?: string | null
): GrowthStageDurations {
  const { floweringMonths } = resolveCoconutPalm(variety);
  const plantedKey = plantingDate ? farmDateKey(plantingDate) : null;
  const daysToAge = (months: number): number => {
    const reachedKey = plantedKey ? addMonthsToDateKey(plantedKey, months) : null;
    const days = plantedKey && reachedKey ? calendarDaysBetweenKeys(plantedKey, reachedKey) : null;
    return days ?? Math.round(months * DAYS_PER_MONTH);
  };
  const young = daysToAge(YOUNG_PALM_MONTHS);
  const flowering = daysToAge(floweringMonths);
  const firstHarvest = daysToAge(floweringMonths + NUT_RIPENING_MONTHS);
  const fullBearing = daysToAge(FULL_BEARING_MONTHS);
  return {
    seedling: young,
    vegetative: flowering - young,
    flowering: firstHarvest - flowering,
    fruiting: fullBearing - firstHarvest,
    mature: daysToAge(PRODUCTIVE_LIFE_MONTHS) - fullBearing,
  };
}

/** Years from planting to the first ripe nuts, to the nearest half year. */
export function coconutYearsToFirstHarvest(palm: CoconutPalm): number {
  return Math.round(((palm.floweringMonths + NUT_RIPENING_MONTHS) / 12) * 2) / 2;
}

function formatAge(months: number): string {
  const count = (value: number, unit: string): string =>
    `${value} ${unit}${value === 1 ? '' : 's'}`;
  if (months < 12) return count(months, 'month');
  const years = Math.floor(months / 12);
  const spare = months % 12;
  return years === 1 && spare > 0 ? `1 year ${count(spare, 'month')}` : count(years, 'year');
}

export interface CoconutAgeInfo {
  /** Whole calendar months since planting. */
  ageMonths: number;
  /** e.g. "8 months", "1 year 3 months", "30 years" */
  ageLabel: string;
  palm: CoconutPalm;
  stage: CoconutStage;
  stageLabel: string;
  /** The stage in the app's shared growth-stage vocabulary. */
  growthStage: GrowthStage;
  /** Farm date keys: first flower bunch, then the first ripe nuts a year later. */
  firstFlowersKey: string | null;
  firstHarvestKey: string | null;
}

/**
 * Where a palm is in its life, from its planting date and variety. Null when
 * the date is missing, malformed or in the future.
 */
export function getCoconutAgeInfo(
  plantingDate: string | null | undefined,
  variety: string | null | undefined,
  now: Date = new Date()
): CoconutAgeInfo | null {
  const plantedKey = plantingDate ? farmDateKey(plantingDate) : null;
  const todayKey = farmDateKey(now);
  if (!plantedKey || !todayKey) return null;
  const ageMonths = calendarMonthsBetweenKeys(plantedKey, todayKey);
  if (ageMonths === null || ageMonths < 0) return null;

  const palm = resolveCoconutPalm(variety);
  const stage = stageAtAge(ageMonths, palm);
  return {
    ageMonths,
    ageLabel: formatAge(ageMonths),
    palm,
    stage,
    stageLabel: STAGE_LABELS[stage],
    growthStage: GROWTH_STAGE_BY_COCONUT_STAGE[stage],
    firstFlowersKey: addMonthsToDateKey(plantedKey, palm.floweringMonths),
    firstHarvestKey: addMonthsToDateKey(plantedKey, palm.floweringMonths + NUT_RIPENING_MONTHS),
  };
}

// ─── Harvest ────────────────────────────────────────────────────────────────

/**
 * TNAU harvests nuts "at the interval of 30-45 days", which gives "on an
 * average" eight harvests a year. Eight a year is one every 45 days.
 */
export const COCONUT_HARVEST_INTERVAL_DAYS = 45;

type HarvestDates = Pick<Plant, 'last_harvest_date' | 'last_climbing_date'>;

/** The later of the two dates a palm's harvest can be recorded on, as a farm date key. */
export function lastCoconutHarvestKey(plant: HarvestDates): string | null {
  const keys = [plant.last_harvest_date, plant.last_climbing_date]
    .map((value) => (value ? farmDateKey(value) : null))
    .filter((key): key is string => key !== null);
  return keys.reduce((a, b) => (a > b ? a : b), '') || null;
}

/** Days between harvests: the grower's own figure, else TNAU's average. */
export function coconutHarvestInterval(plant: Pick<Plant, 'harvest_frequency_days'>): number {
  const own = plant.harvest_frequency_days;
  return typeof own === 'number' && Number.isFinite(own) && own > 0
    ? own
    : COCONUT_HARVEST_INTERVAL_DAYS;
}

type HarvestTiming = HarvestDates & Pick<Plant, 'planting_date' | 'variety'>;

/**
 * Whether the palm gives ripe nuts: it is old enough, or a harvest is on
 * record. The record wins, since a well-watered palm can beat the book.
 */
export function isCoconutBearing(plant: HarvestTiming, now: Date = new Date()): boolean {
  if (lastCoconutHarvestKey(plant) !== null) return true;
  const info = getCoconutAgeInfo(plant.planting_date, plant.variety, now);
  return info !== null && (info.stage === 'bearing' || info.stage === 'full_bearing');
}

/**
 * When a palm that has never been harvested should first be checked, as a farm
 * date key. Null once a harvest is on record or its bearing age has passed;
 * the ordinary cycle takes over from there.
 */
export function firstCoconutHarvestDueKey(
  plant: HarvestTiming,
  now: Date = new Date()
): string | null {
  if (isCoconutBearing(plant, now)) return null;
  return getCoconutAgeInfo(plant.planting_date, plant.variety, now)?.firstHarvestKey ?? null;
}

/** Nuts logged in the last 12 months, or null when none were counted. */
export function countNutsInLastYear(
  entries: readonly Pick<
    JournalEntry,
    'entry_type' | 'harvest_quantity' | 'harvest_unit' | 'created_at'
  >[],
  now: Date = new Date()
): number | null {
  const todayKey = farmDateKey(now);
  if (!todayKey) return null;
  let total: number | null = null;
  for (const entry of entries) {
    if (!isHarvestJournalEntry(entry) || entry.harvest_quantity == null) continue;
    // Nuts are counted in pieces; "pieces" and a missing unit are older entries.
    // A weight or a number of bunches says nothing about how many nuts there were.
    const unit = entry.harvest_unit ?? 'pcs';
    if (unit !== 'pcs' && unit !== 'pieces') continue;
    const key = farmDateKey(entry.created_at);
    const daysAgo = key ? calendarDaysBetweenKeys(key, todayKey) : null;
    if (daysAgo === null || daysAgo < 0 || daysAgo >= 365) continue;
    total = (total ?? 0) + entry.harvest_quantity;
  }
  return total;
}

// ─── Care for the palm's age ────────────────────────────────────────────────

/** The part of a full dose a palm gets: a third in year one, two thirds in year two. */
function manureShare(ageMonths: number): number {
  if (ageMonths < 12) return 1 / 3;
  if (ageMonths < 24) return 2 / 3;
  return 1;
}

/** TNAU organic package, adult palm, per year. */
const FULL_MANURE = { farmyardKg: 50, ashKg: 5, azospirillumG: 200 };

/**
 * A year's manure for a palm of this age: "Apply 1/3rd of the total dose during
 * first year, 2/3rd during second year and full dose from third year onwards."
 */
export function describeCoconutManure(ageMonths: number): string {
  const share = manureShare(ageMonths);
  const farmyard = Math.round(FULL_MANURE.farmyardKg * share);
  const ash = Math.round(FULL_MANURE.ashKg * share * 10) / 10;
  const azospirillum = Math.round((FULL_MANURE.azospirillumG * share) / 10) * 10;
  return `${farmyard} kg farmyard manure, ${ash} kg wood ash and ${azospirillum} g Azospirillum a year`;
}

/** How that year's manure is split, per TNAU. */
export function describeCoconutManureRounds(irrigated: boolean): string {
  return irrigated
    ? 'Split it into 3–4 equal rounds: April–May, August–September, December and February–March.'
    : 'Without irrigation, give a third in April–June and the rest in September–October.';
}

/** What can grow under the palms at this age, per TNAU's intercropping advice. */
export function describeCoconutIntercrops(ageMonths: number): string {
  const years = ageMonths / 12;
  if (years < 4) return 'Cereals, tapioca and other short crops can grow between trees this young.';
  if (years < 8) {
    return 'Cereals and tapioca suit only the first 3–4 years. From year 8 most crops get too little light.';
  }
  if (years < 15) {
    return 'From 8 to 25 years most crops get too little light, unless trees stand over 7.6 m apart.';
  }
  if (years < 25) {
    return 'Ginger and turmeric can grow in this shade. Most other crops need trees over 7.6 m apart.';
  }
  return 'Enough light reaches the ground again for cocoa, black pepper, nutmeg, banana or pineapple.';
}

const AXIL_FILLING =
  'In April–May and September–October, fill the top 2–3 leaf axils with 250 g neem cake and an equal amount of sand. It keeps rhinoceros beetle and red palm weevil out.';
const TRUNK_WOUNDS =
  'Do not cut steps in the trunk or wound it. Red palm weevil gets in through injuries.';
const FROND_CUTTING =
  'Cut only dry fronds. If a green one must go, leave a 120 cm stalk so weevil grubs cannot reach the trunk.';
const HARVEST_ROUND =
  'Harvest every 30–45 days. Nuts are ripe at about 12 months; pick tender coconuts at 7–8 months.';

/**
 * Advice for the palm's stage, each line from TNAU's organic package or its
 * harvest page, or CPCRI Bulletin 87 for the leaf count and productive life.
 */
const STAGE_TIPS: Record<CoconutStage, readonly string[]> = {
  newly_planted: [
    'Give each tree 45 litres of water every 4 days through the dry summer months.',
    'Shade the young tree for its first 1–2 years.',
    'Keep the pit free of weeds and the collar clear of soil. Fill the pit slowly as the stem forms.',
    'In the monsoon, check the spear leaf. If it is pale or pulls out easily, treat for bud rot at once.',
  ],
  growing: [AXIL_FILLING, TRUNK_WOUNDS],
  first_flowering: [
    'Nuts take about 12 months to ripen after the flower bunch opens.',
    'Buttons can drop from dry or waterlogged soil, pests, or lack of nutrients. Check these before treating.',
    AXIL_FILLING,
    TRUNK_WOUNDS,
  ],
  bearing: [HARVEST_ROUND, FROND_CUTTING, AXIL_FILLING, TRUNK_WOUNDS],
  full_bearing: [
    HARVEST_ROUND,
    FROND_CUTTING,
    AXIL_FILLING,
    'Look for reddish-brown liquid low on the trunk, the sign of stem bleeding. It spreads fastest from July to November.',
  ],
};

/** Only West Coast Tall figures are published, so only tall palms get this line. */
const TALL_FULL_BEARING_TIP =
  'A grown West Coast Tall carries about 36 leaves, opens 12–13 flower bunches a year and yields well for 75 years or more.';

const SUMMER_WATER_BY_SOIL =
  'In summer, water every 3–4 days on sand, 5 on sandy loam, 7–8 on loam and 9 on silty clay. Once started, keep it regular.';

/** Care advice for this palm's age, type and water supply. */
export function getCoconutCareTips(info: CoconutAgeInfo, irrigated: boolean): string[] {
  const tips = [...STAGE_TIPS[info.stage]];
  if (info.stage === 'full_bearing' && info.palm.palmType === 'tall') {
    tips.push(TALL_FULL_BEARING_TIP);
  }
  // The first two years have their own watering line above.
  if (irrigated && info.stage !== 'newly_planted') tips.push(SUMMER_WATER_BY_SOIL);
  tips.push(describeCoconutIntercrops(info.ageMonths));
  return tips;
}

/** The month's name and the work due in it for this palm. */
export function getCoconutMonthPlan(
  plant: Plant,
  now: Date = new Date()
): { monthLabel: string; jobs: string[] } {
  const month = Number(farmDateKey(now)?.slice(5, 7));
  return {
    monthLabel: formatFarmDate(now, { month: 'long' }),
    jobs: coconutJobsForMonth(month, {
      bearing: isCoconutBearing(plant, now),
      irrigated: plant.watering_enabled !== false,
    }),
  };
}

/**
 * TNAU looks for "more than 30 fully opened leaves" on a good tall palm. A
 * young palm has not grown them yet, and no source gives a figure for dwarfs.
 */
export const COCONUT_MIN_HEALTHY_FRONDS = 30;

export function hasFewFronds(plant: Plant, now: Date = new Date()): boolean {
  return (
    plant.coconut_fronds_count != null &&
    plant.coconut_fronds_count < COCONUT_MIN_HEALTHY_FRONDS &&
    resolveCoconutPalm(plant.variety).palmType !== 'dwarf' &&
    isCoconutBearing(plant, now)
  );
}
