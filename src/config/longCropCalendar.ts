import { isEvidenceCurrent } from '@/config/tamilNaduPlantingCalendar';
import type { AgroClimaticZoneId } from '@/config/zones';
import type { NumericRange, PlantType } from '@/types/database.types';
import { getCanonicalPlantKey, toLookupKey } from '@/utils/plantAliases';

/**
 * When long crops are planted, when they fruit each year, and how they end.
 *
 * `TAMIL_NADU_PLANTING_RULES` covers crops sown and cleared within a season.
 * These stay for years (or, like ginger and tapioca, for most of one), so what a
 * grower needs is the planting months, the harvest season that comes round every
 * year, and whether the crop is ratooned or replaced.
 *
 * Every figure is from the Crop Production Guide of the Directorate of
 * Horticulture and TNAU (2020) unless `evidenceIds` names another page;
 * `guidePage` is the page of its PDF. Where the guide's crop chapter and its
 * fruiting table (PDF pages 357-358) disagree, the chapter wins. A figure no
 * source states is left out, and the app then says nothing. The crops without
 * one are listed in `docs/tamil-nadu-reference-audit.md`.
 */

/** Calendar months, both included. A span may cross the new year: [11, 3]. */
export type MonthSpan = readonly [start: number, end: number];

/** Where the guide says a crop does well, where it sets a limit. */
export type LongCropClimate =
  /** Rainfall of 150 cm a year or more. */
  | 'humid'
  /** Hill altitudes only. */
  | 'hills'
  /** 50-75 cm of rain and a distinct dry season. */
  | 'dry';

export interface RatoonRule {
  /** Varieties the source ratoons. Left out when it names none in particular. */
  varieties?: readonly string[];
  /** Whether another variety may still be kept as a ratoon, without advice. */
  otherVarieties: boolean;
  /** Ratoon crops taken after the planted one. */
  max: number;
  /** Varieties that give more, by name. */
  maxByVariety?: Readonly<Record<string, number>>;
  /** Months from starting the ratoon to its harvest, when a source gives them. */
  harvestMonths?: NumericRange;
  /** True when each round is one bunch or fruit, not weeks of picking. */
  singleHarvest: boolean;
  advice: string;
}

/** When a source manures a tree. It comes round yearly, whatever the tree's age. */
export interface ManuringRule {
  /** Rounds in a year. */
  rounds: 1 | 2;
  /** The months of each round. Left out when the source names a stage instead. */
  spans?: readonly MonthSpan[];
  /** What the rounds go by where the source gives no months. */
  stages?: string;
  /** Manure a year for a grown tree. Left out when the source gives none. */
  amount?: string;
}

export interface LongCropRule {
  /** Spelled as in the plant catalog. */
  plantName: string;
  plantType: PlantType;
  /** Page of the guide's PDF holding the crop's main figures. */
  guidePage: number;
  /** Distance between plants, then between rows where the two differ. */
  spacing?: string;
  plantingSpans?: readonly MonthSpan[];
  /** What the planting months depend on, e.g. the variety. */
  plantingNote?: string;
  climate?: LongCropClimate;
  /** The months it is harvested in, every year once it bears. */
  harvestSpans?: readonly MonthSpan[];
  /** Harvest months of a variety that differs, by name. */
  harvestSpansByVariety?: Readonly<Record<string, readonly MonthSpan[]>>;
  /** Age at the first crop of a plant that then bears every year. */
  firstHarvestMonths?: NumericRange;
  /** Months from planting to the harvest of a crop cut or lifted once. */
  cropMonths?: NumericRange;
  /** Days between pickings within a harvest season. */
  pickingIntervalDays?: number;
  /** Months after which the crop is usually replaced. */
  lifeMonths?: NumericRange;
  ratoon?: RatoonRule;
  manuring?: ManuringRule;
  evidenceIds: readonly string[];
}

const GUIDE = ['tnau_horticulture_guide'] as const;

const years = (min: number, max: number = min): NumericRange => ({ min: min * 12, max: max * 12 });

export const LONG_CROP_RULES: readonly LongCropRule[] = [
  // ─── Fruits ───────────────────────────────────────────────────────────────
  {
    plantName: 'Mango',
    plantType: 'fruit_tree',
    guidePage: 19,
    spacing: '7–10 m apart',
    plantingSpans: [[7, 12]],
    harvestSpans: [[3, 6]],
    manuring: { rounds: 1, spans: [[9, 10]], amount: '50 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Banana',
    plantType: 'fruit_tree',
    guidePage: 21,
    // Wet lands February-May by variety; garden lands November-February.
    spacing: '1.5–2.1 m apart',
    plantingSpans: [[11, 5]],
    plantingNote:
      'Garden land: November to February. Wet land: February to April for Poovan, Rasthali and Monthan, April to May for Nendran and Robusta.',
    cropMonths: { min: 12, max: 15 },
    ratoon: {
      varieties: ['Poovan', 'Monthan', 'Rasthali'],
      otherVarieties: true,
      max: 2,
      harvestMonths: { min: 8, max: 10 },
      singleHarvest: true,
      advice:
        'Let one strong sucker grow once the plant flowers, and remove the others at harvest. The next bunch is ready about 8 to 10 months later, a figure from farms in Maharashtra.',
    },
    evidenceIds: [...GUIDE, 'tnau_banana_organic'],
  },
  {
    plantName: 'Guava',
    plantType: 'fruit_tree',
    guidePage: 43,
    spacing: '5–6 m apart',
    plantingSpans: [[6, 12]],
    harvestSpans: [
      [2, 7],
      [9, 1],
    ],
    firstHarvestMonths: years(2, 3),
    manuring: { rounds: 2, spans: [[3, 3], [10, 10]], amount: '50 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Pineapple',
    plantType: 'fruit_tree',
    guidePage: 45,
    spacing: '30 cm apart in rows 60 cm apart',
    plantingSpans: [[7, 9]],
    cropMonths: { min: 18, max: 24 },
    // The fruiting table's season: it dates a ratoon, which has no figure of its own.
    harvestSpans: [[3, 6]],
    ratoon: {
      otherVarieties: true,
      max: 2,
      maxByVariety: { Mauritius: 4 },
      singleHarvest: true,
      advice:
        'A pineapple planting usually gives two more crops after the first. Mauritius can give up to four more.',
    },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Chikoo',
    plantType: 'fruit_tree',
    guidePage: 45,
    spacing: '8 m apart',
    plantingSpans: [[6, 12]],
    harvestSpans: [
      [2, 6],
      [9, 10],
    ],
    manuring: { rounds: 1, spans: [[9, 10]], amount: '50 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Papaya',
    plantType: 'fruit_tree',
    guidePage: 48,
    spacing: '1.8 m apart',
    plantingSpans: [[6, 9]],
    lifeMonths: { min: 24, max: 30 },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Pomegranate',
    plantType: 'fruit_tree',
    guidePage: 50,
    spacing: '2.5–3 m apart',
    plantingSpans: [[6, 12]],
    harvestSpans: [[10, 1]],
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Jackfruit',
    plantType: 'fruit_tree',
    guidePage: 53,
    spacing: '8 m apart',
    plantingSpans: [[6, 12]],
    harvestSpans: [[3, 7]],
    // Grafts from the fifth year, seedlings from the eighth.
    firstHarvestMonths: years(5, 8),
    manuring: { rounds: 2, spans: [[5, 6], [9, 10]], amount: '50 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Indian Jujube',
    plantType: 'fruit_tree',
    guidePage: 53,
    spacing: '7 m apart',
    plantingSpans: [[7, 8]],
    harvestSpans: [[10, 11]],
    // Straight after pruning, which the guide does in February and March.
    manuring: { rounds: 1, spans: [[2, 3]], amount: '50 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Amla',
    plantType: 'fruit_tree',
    guidePage: 55,
    spacing: '6 m apart',
    plantingSpans: [[7, 8]],
    harvestSpans: [
      [1, 2],
      [8, 9],
    ],
    // Straight after pruning, which the guide does in March and April.
    manuring: { rounds: 1, spans: [[3, 4]], amount: '10 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Orange',
    plantType: 'fruit_tree',
    guidePage: 31,
    spacing: '7 m apart',
    plantingSpans: [[7, 9]],
    climate: 'dry',
    firstHarvestMonths: years(5),
    manuring: { rounds: 1, spans: [[10, 10]], amount: '30 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    // The guide's sweet orange chapter: Mosambi and Sathugudi are its varieties.
    plantName: 'Sweet Lime',
    plantType: 'fruit_tree',
    guidePage: 31,
    spacing: '7 m apart',
    plantingSpans: [[7, 9]],
    climate: 'dry',
    firstHarvestMonths: years(5),
    manuring: { rounds: 1, spans: [[10, 10]], amount: '30 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Custard Apple',
    plantType: 'fruit_tree',
    guidePage: 357,
    harvestSpans: [[9, 11]],
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Jamun',
    plantType: 'fruit_tree',
    guidePage: 358,
    harvestSpans: [[8, 9]],
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Wood Apple',
    plantType: 'fruit_tree',
    guidePage: 358,
    harvestSpans: [[1, 3]],
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Passion Fruit',
    plantType: 'fruit_tree',
    guidePage: 358,
    harvestSpans: [
      [6, 7],
      [9, 10],
    ],
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Star Fruit',
    plantType: 'fruit_tree',
    guidePage: 358,
    harvestSpans: [
      [7, 9],
      [11, 2],
    ],
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Fig',
    plantType: 'fruit_tree',
    guidePage: 358,
    harvestSpans: [[2, 9]],
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Avocado',
    plantType: 'fruit_tree',
    guidePage: 68,
    harvestSpans: [[8, 9]],
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Mangosteen',
    plantType: 'fruit_tree',
    guidePage: 62,
    spacing: '7 m apart',
    plantingSpans: [[6, 7]],
    climate: 'humid',
    harvestSpans: [
      [4, 6],
      [8, 10],
    ],
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Breadfruit',
    plantType: 'fruit_tree',
    guidePage: 175,
    harvestSpans: [
      [2, 3],
      [6, 8],
    ],
    firstHarvestMonths: years(5, 6),
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Tamarind',
    plantType: 'fruit_tree',
    guidePage: 197,
    spacing: '8 m apart',
    plantingSpans: [[6, 11]],
    harvestSpans: [[3, 4]],
    firstHarvestMonths: years(4, 6),
    manuring: {
      rounds: 2,
      stages: 'first with the monsoon, then at flowering',
      amount: '25 kg of farmyard manure and 2 kg of neem cake',
    },
    evidenceIds: GUIDE,
  },
  // ─── Plantation crops ─────────────────────────────────────────────────────
  {
    plantName: 'Cashew',
    plantType: 'fruit_tree',
    guidePage: 217,
    spacing: '7 m apart',
    plantingSpans: [[6, 12]],
    harvestSpans: [[3, 5]],
    firstHarvestMonths: years(3),
    manuring: { rounds: 2, spans: [[6, 7], [10, 11]], amount: '50 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Cocoa',
    plantType: 'fruit_tree',
    guidePage: 221,
    spacing: '3 m apart',
    plantingSpans: [
      [6, 7],
      [9, 10],
    ],
    climate: 'humid',
    harvestSpans: [
      [4, 5],
      [11, 12],
    ],
    firstHarvestMonths: years(3),
    pickingIntervalDays: 15,
    // The guide gives fertiliser only, no weight of manure.
    manuring: { rounds: 2, spans: [[4, 5], [8, 9]] },
    evidenceIds: [...GUIDE, 'tnau_cocoa'],
  },
  {
    plantName: 'Arecanut',
    plantType: 'fruit_tree',
    guidePage: 238,
    spacing: '2.75 m apart',
    plantingSpans: [[6, 12]],
    firstHarvestMonths: years(5),
    manuring: { rounds: 1, spans: [[1, 2]], amount: '10–15 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Betel Leaf',
    plantType: 'herb',
    guidePage: 244,
    spacing: '45 cm apart',
    plantingSpans: [[11, 2]],
    evidenceIds: GUIDE,
  },
  // ─── Spices ───────────────────────────────────────────────────────────────
  {
    plantName: 'Black Pepper',
    plantType: 'herb',
    guidePage: 181,
    spacing: '2–3 m apart',
    plantingSpans: [[6, 12]],
    climate: 'humid',
    harvestSpans: [[11, 3]],
    firstHarvestMonths: years(3),
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Cardamom',
    plantType: 'herb',
    guidePage: 184,
    spacing: '2–3 m apart',
    plantingSpans: [[6, 12]],
    climate: 'hills',
    firstHarvestMonths: years(3),
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Clove',
    plantType: 'herb',
    guidePage: 191,
    spacing: '6 m apart',
    plantingSpans: [[6, 12]],
    climate: 'humid',
    firstHarvestMonths: years(6),
    manuring: { rounds: 2, spans: [[6, 7], [9, 10]], amount: '50 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Nutmeg',
    plantType: 'fruit_tree',
    guidePage: 193,
    spacing: '8 m apart',
    plantingSpans: [[6, 12]],
    climate: 'humid',
    // Grafts at four to five years, seedlings at seven to eight.
    firstHarvestMonths: years(4, 8),
    manuring: { rounds: 2, spans: [[6, 7], [9, 10]], amount: '50 kg of farmyard manure' },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Cinnamon',
    plantType: 'herb',
    guidePage: 195,
    spacing: '2 m apart',
    plantingSpans: [[6, 12]],
    climate: 'hills',
    harvestSpans: [
      [5, 5],
      [11, 11],
    ],
    firstHarvestMonths: years(4, 5),
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Ginger',
    plantType: 'herb',
    guidePage: 189,
    spacing: '20 cm apart in rows 40 cm apart',
    plantingSpans: [[5, 6]],
    cropMonths: { min: 8, max: 9 },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Turmeric',
    plantType: 'herb',
    guidePage: 185,
    spacing: '15 cm apart in rows 45 cm apart',
    plantingSpans: [[5, 6]],
    cropMonths: { min: 9, max: 9 },
    evidenceIds: [...GUIDE, 'tnau_turmeric'],
  },
  // ─── Vegetables and tubers ────────────────────────────────────────────────
  {
    plantName: 'Tapioca',
    plantType: 'vegetable',
    guidePage: 156,
    spacing: '60–90 cm apart',
    plantingSpans: [[4, 4]],
    plantingNote: 'April for a rain-fed crop. With irrigation, any month.',
    cropMonths: { min: 9, max: 11 },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Elephant Yam',
    plantType: 'vegetable',
    guidePage: 157,
    spacing: '45 cm apart in rows 90 cm apart',
    plantingSpans: [[4, 5]],
    cropMonths: { min: 8, max: 9 },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Taro',
    plantType: 'vegetable',
    guidePage: 160,
    spacing: '45 cm apart',
    plantingSpans: [[4, 6]],
    plantingNote: 'April to June for a rain-fed crop. With irrigation, any month.',
    cropMonths: { min: 6, max: 8 },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Drumstick',
    plantType: 'vegetable',
    guidePage: 130,
    spacing: '2.5 m apart',
    plantingSpans: [[7, 10]],
    ratoon: {
      varieties: ['PKM 1', 'PKM 2'],
      // Any other drumstick is a perennial tree, pruned rather than ratooned.
      otherVarieties: false,
      max: 2,
      harvestMonths: { min: 4, max: 5 },
      singleHarvest: false,
      advice:
        'Once the pods are over, cut the tree back to 90 cm from the ground. It is ready to harvest again in 4 to 5 months.',
    },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Ivy Gourd',
    plantType: 'vegetable',
    guidePage: 174,
    lifeMonths: years(3),
    evidenceIds: GUIDE,
  },
  // ─── Flowers ──────────────────────────────────────────────────────────────
  {
    plantName: 'Jasmine',
    plantType: 'flower',
    guidePage: 265,
    spacing: '1.25 m apart',
    plantingSpans: [[6, 11]],
    // The catalog's jasmine is Jasminum sambac, the guide's Malli.
    harvestSpans: [[3, 10]],
    harvestSpansByVariety: { Mullai: [[4, 11]], 'Jathi Malli': [[5, 10]] },
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Crossandra',
    plantType: 'flower',
    guidePage: 269,
    lifeMonths: years(3),
    evidenceIds: GUIDE,
  },
  {
    plantName: 'Arali',
    plantType: 'flower',
    guidePage: 275,
    spacing: '2 m apart',
    plantingSpans: [[6, 7]],
    evidenceIds: GUIDE,
  },
];

/** Crops picked again and again whose picking interval a source states. */
export const PICKING_INTERVALS: readonly {
  plantName: string;
  plantType: PlantType;
  days: number;
  evidenceIds: readonly string[];
}[] = [
  // "Harvested at tender stage at 4-5 days intervals."
  { plantName: 'Brinjal', plantType: 'vegetable', days: 5, evidenceIds: ['tnau_brinjal'] },
];

const ruleKey = (plantType: PlantType, name: string): string =>
  `${plantType}:${getCanonicalPlantKey(name) ?? ''}`;

const RULES_BY_KEY: ReadonlyMap<string, LongCropRule> = new Map(
  LONG_CROP_RULES.map((rule) => [ruleKey(rule.plantType, rule.plantName), rule])
);

/** The sourced figures for a crop, or null when no source covers it. */
export function getLongCropRule(plant: {
  plant_type: PlantType;
  plant_variety?: string | null;
  name?: string | null;
}): LongCropRule | null {
  const name = plant.plant_variety || plant.name;
  return name ? (RULES_BY_KEY.get(ruleKey(plant.plant_type, name)) ?? null) : null;
}

/** The entry of a by-variety table for a plant's variety, ignoring case. */
export function byVariety<T>(
  table: Readonly<Record<string, T>> | undefined,
  variety: string | null | undefined
): T | undefined {
  if (!table || !variety) return undefined;
  const key = toLookupKey(variety);
  return Object.entries(table).find(([name]) => toLookupKey(name) === key)?.[1];
}

export function monthInSpan(month: number, [start, end]: MonthSpan): boolean {
  return start <= end ? month >= start && month <= end : month >= start || month <= end;
}

/** The harvest season a source gives a crop, by variety where that differs. */
export function sourcedHarvestSpans(
  rule: LongCropRule,
  variety?: string | null
): readonly MonthSpan[] | null {
  return byVariety(rule.harvestSpansByVariety, variety) ?? rule.harvestSpans ?? null;
}

/**
 * The months a crop is usually harvested in: its sourced season, else what its
 * planting months and its length give. Null when neither is known.
 */
export function usualHarvestSpans(rule: LongCropRule): readonly MonthSpan[] | null {
  const season = sourcedHarvestSpans(rule);
  const { cropMonths, plantingSpans } = rule;
  if (season || !cropMonths || !plantingSpans) return season;
  const later = (month: number, by: number): number => ((month - 1 + by) % 12) + 1;
  return plantingSpans.map(([start, end]) => [
    later(start, cropMonths.min),
    later(end, cropMonths.max),
  ]);
}

/** Whether a source says a crop is harvested in this month (1 to 12). */
export function isSourcedHarvestMonth(
  plant: { plant_type: PlantType; plant_variety?: string | null; variety?: string | null },
  month: number
): boolean {
  const rule = getLongCropRule(plant);
  const spans = rule && sourcedHarvestSpans(rule, plant.variety);
  return spans?.some((span) => monthInSpan(month, span)) ?? false;
}

/** Whether a crop's stated climate suits a zone. No stated limit suits every zone. */
export function climateSuitsZone(
  climate: LongCropClimate | undefined,
  zoneId: AgroClimaticZoneId
): boolean {
  if (climate === 'hills') return zoneId === 'hilly';
  const isWet = zoneId === 'hilly' || zoneId === 'high_rainfall';
  if (climate === 'humid') return isWet;
  return climate !== 'dry' || !isWet;
}

/** Months left in the span a month falls in, that month included. */
const monthsLeftIn = (month: number, [, end]: MonthSpan): number => ((end - month + 12) % 12) + 1;

/**
 * Whether a long crop is planted in a month in this zone. `unknown` when no
 * source gives its planting months, or the source is due another review.
 */
export function longCropPlantingStatus(
  rule: LongCropRule,
  zoneId: AgroClimaticZoneId,
  date: Date
): 'open' | 'closed' | 'unknown' {
  if (!rule.plantingSpans || !rule.evidenceIds.every((id) => isEvidenceCurrent(id, date))) {
    return 'unknown';
  }
  const month = date.getMonth() + 1;
  const isOpen =
    climateSuitsZone(rule.climate, zoneId) &&
    rule.plantingSpans.some((span) => monthInSpan(month, span));
  return isOpen ? 'open' : 'closed';
}

/** Planting months left, this one included, or 0 outside them. */
export function monthsLeftToPlant(rule: LongCropRule, date: Date): number {
  const month = date.getMonth() + 1;
  return Math.max(
    0,
    ...(rule.plantingSpans ?? [])
      .filter((span) => monthInSpan(month, span))
      .map((span) => monthsLeftIn(month, span))
  );
}

/** Long crops to plant this month in a zone, those whose months end soonest first. */
export function getLongCropPlantingWindows(
  zoneId: AgroClimaticZoneId,
  date: Date = new Date()
): LongCropRule[] {
  return LONG_CROP_RULES.filter(
    (rule) => longCropPlantingStatus(rule, zoneId, date) === 'open'
  ).sort(
    (a, b) =>
      monthsLeftToPlant(a, date) - monthsLeftToPlant(b, date) ||
      a.plantName.localeCompare(b.plantName)
  );
}
