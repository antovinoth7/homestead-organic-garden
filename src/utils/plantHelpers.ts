import {
  AnnualCycleDurations,
  ControlMethod,
  DiseaseEntry,
  GrowthStage,
  GrowthStageDurations,
  PestDiseaseKind,
  PestEntry,
  Plant,
  PlantCareProfile,
  PlantLifecycle,
  PlantType,
  TreatmentEffort,
} from '../types/database.types';
import {
  getAllPests,
  getCategoryLabel as getPestCategoryLabel,
  getPestByName,
} from '@/config/pests';
import {
  getAllDiseases,
  getCategoryLabel as getDiseaseCategoryLabel,
  getDiseaseByName,
} from '@/config/diseases';
import { getPlantCareProfile } from './plantCareDefaults';
import { PLANT_VARIETIES_BY_TYPE } from './plantCareDefaults/varieties';
import { getCanonicalPlantKey, toLookupKey } from './plantAliases';
import {
  firstCoconutHarvestDueKey,
  getCoconutAgeInfo,
  getCoconutStageDurations,
} from './coconutCare';
import {
  getLongCropRule,
  isSourcedHarvestMonth,
  usualHarvestSpans,
} from '@/config/longCropCalendar';
import { monthSpansText } from '@/utils/monthNames';
import { addMonthsToDateKey } from './farmDate';
import { logger } from './logger';
import { GROWING_SEASON_OPTIONS, normalizeSeasonValue } from './plantLabels';

// Companion planting data
const COMPANION_PLANTS: Record<string, string[]> = {
  // Vegetables
  Tomato: ['Basil', 'Marigold', 'Carrot', 'Onion'],
  Carrot: ['Onion', 'Tomato'],
  Cabbage: ['Dill', 'Mint', 'Beans'],
  Cucumber: ['Beans', 'Green Peas', 'Radish', 'Sunflower'],
  Capsicum: ['Basil', 'Onion', 'Spinach', 'Tomato', 'Coriander', 'Marigold'],
  Chilli: ['Basil', 'Onion', 'Spinach', 'Tomato', 'Coriander', 'Marigold', 'Turmeric'],
  Brinjal: ['Beans', 'Green Peas', 'Spinach', 'Marigold', 'Cowpea', 'Drumstick', 'Coriander'],
  Tapioca: ['Cowpea', 'Beans', 'Marigold'],
  Drumstick: ['Brinjal', 'Chilli', 'Coriander', 'Turmeric', 'Marigold'],
  Amaranthus: ['Onion', 'Radish', 'Beans'],
  // Includes what Yardlong Beans carried before it became a Cowpea variety.
  Cowpea: ['Cucumber', 'Corn', 'Brinjal', 'Radish', 'Carrot', 'Basil', 'Marigold'],
  'Bitter Gourd': ['Beans', 'Radish', 'Marigold'],
  'Snake Gourd': ['Beans', 'Coriander', 'Marigold'],
  'Ridge Gourd': ['Beans', 'Radish', 'Marigold'],
  'Bottle Gourd': ['Beans', 'Coriander', 'Marigold'],
  Pumpkin: ['Beans', 'Corn', 'Marigold'],
  'Ash Gourd': ['Beans', 'Marigold', 'Coriander'],
  Spinach: ['Green Peas', 'Beans', 'Brinjal'],
  Radish: ['Cucumber', 'Carrot', 'Spinach'],
  Potato: ['Beans', 'Cabbage', 'Corn', 'Green Peas'],
  Onion: ['Carrot', 'Tomato', 'Cabbage', 'Capsicum'],
  Garlic: ['Tomato', 'Roses', 'Cabbage', 'Fruit trees'],
  Shallot: ['Carrot', 'Tomato', 'Cabbage', 'Capsicum'],
  // Includes what French Beans carried before it became a Beans variety.
  Beans: ['Corn', 'Cucumber', 'Cabbage', 'Carrot', 'Radish', 'Beetroot'],
  'Green Peas': ['Carrot', 'Radish', 'Cucumber', 'Corn', 'Beans'],

  // Herbs
  Basil: ['Tomato', 'Capsicum'],
  Mint: ['Cabbage', 'Tomato', 'Radish'],
  Coriander: ['Tomato', 'Beans', 'Green Peas'],
  Dill: ['Cucumber', 'Cabbage', 'Onion'],
  Lemongrass: ['Tomato', 'Basil', 'Cilantro'],
  'Curry Leaf': ['Citrus trees', 'Turmeric', 'Ginger'],

  // Flowers
  Rose: ['Garlic', 'Chives', 'Marigold'],
  Sunflower: ['Cucumber', 'Corn'],
  Marigold: ['Tomato', 'Cabbage', 'Beans', 'Cucumber', 'Most vegetables'],
  Jasmine: ['Roses', 'Gardenias'],
  Hibiscus: ['Aloe', 'Succulents', 'Citrus'],
  Chrysanthemum: ['Roses', 'Asters', 'Daisies'],

  // Tropical Fruit Trees
  Chikoo: ['Banana', 'Papaya', 'Curry Leaf', 'Lemongrass'],
  'Water Apple': ['Banana', 'Papaya', 'Guava', 'Pineapple'],
  Soursop: ['Banana', 'Papaya', 'Citrus', 'Lemongrass'],
  Mangosteen: ['Durian', 'Rambutan', 'Banana', 'Coconut'],
  Rambutan: ['Mangosteen', 'Durian', 'Banana', 'Coconut'],

  // Bed-type plants — new additions
  Fenugreek: ['Spinach', 'Radish', 'Onion', 'Coriander'],
  'Ladies Finger': ['Basil', 'Capsicum', 'Brinjal', 'Cucumber', 'Marigold', 'Cowpea'],
  'Pasalai Keerai': ['Radish', 'Turmeric', 'Basil'],
  'Black Gram': ['Carrot', 'Radish', 'Coriander'],
  Groundnut: ['Carrot', 'Radish', 'Marigold'],
  'Pigeon Pea': ['Carrot', 'Radish', 'Maize'],
  'Cluster Beans': ['Carrot', 'Radish', 'Maize'],
  Maize: ['Beans', 'Pumpkin', 'Cowpea'],
  Beetroot: ['Beans', 'Onion', 'Coriander'],
  Yam: ['Banana', 'Taro', 'Cowpea'],
  'Lotus Stem': ['Taro'],
  Brahmi: ['Tulsi', 'Drumstick', 'Lemongrass'],
  Ashwagandha: ['Basil', 'Marigold'],
  'Aloe Vera': ['Drumstick', 'Lemongrass'],
  Agathi: ['Banana', 'Maize', 'Pigeon Pea'],
  Cocoa: ['Banana', 'Drumstick', 'Black Pepper'],
  // Pepper is a vine and needs a living standard to climb; coconut and
  // arecanut trunks are the usual ones in Tamil Nadu.
  'Black Pepper': ['Coconut', 'Arecanut', 'Cocoa', 'Banana'],
  Cardamom: ['Banana', 'Ginger', 'Turmeric'],
  Ajwain: ['Coriander', 'Basil', 'Fennel'],
  Fennel: [],

  // Tamil Nadu tree & plantation crops — based on TNAU coconut/banana
  // intercropping practice (agritech.tnau.ac.in).
  Coconut: [
    'Banana',
    'Turmeric',
    'Ginger',
    'Black Pepper',
    'Cocoa',
    'Pineapple',
    'Groundnut',
    'Elephant Foot Yam',
    'Tapioca',
  ],
  Banana: [
    'Turmeric',
    'Ginger',
    'Elephant Foot Yam',
    'Cowpea',
    'Coriander',
    'Coconut',
    'Black Pepper',
  ],
  Arecanut: ['Black Pepper', 'Banana', 'Cocoa', 'Turmeric', 'Ginger'],
  Turmeric: ['Coconut', 'Banana', 'Chilli', 'Coriander', 'Ginger'],
  Ginger: ['Coconut', 'Banana', 'Chilli', 'Coriander', 'Turmeric'],
  'Elephant Foot Yam': ['Banana', 'Coconut', 'Cowpea'],
  'Sweet Potato': ['Beans', 'Cowpea', 'Marigold'],
  Papaya: ['Banana', 'Marigold', 'Coriander', 'Cowpea'],
  Guava: ['Banana', 'Marigold', 'Turmeric'],
  Pineapple: ['Coconut', 'Banana', 'Turmeric'],
  Pomegranate: ['Marigold', 'Basil', 'Cowpea'],
  Lemon: ['Curry Leaf', 'Marigold', 'Basil'],
  Mango: ['Turmeric', 'Marigold', 'Cowpea', 'Curry Leaf'],
};

// Plants to avoid together (incompatible companions)
const INCOMPATIBLE_PLANTS: Record<string, string[]> = {
  Tomato: ['Cabbage', 'Potato', 'Fennel', 'Corn'],
  Carrot: ['Dill', 'Parsnip', 'Celery'],
  Onion: ['Beans', 'Green Peas'],
  Garlic: ['Beans', 'Green Peas'],
  Shallot: ['Beans', 'Green Peas'],
  Beans: ['Onion', 'Garlic', 'Fennel'],
  'Green Peas': ['Onion', 'Garlic'],
  Potato: ['Tomato', 'Cucumber'],
  Cucumber: ['Potato'],
  Cabbage: ['Tomato'],
  Cowpea: ['Onion', 'Garlic'],
  Sunflower: ['Potato'],
  Maize: ['Tomato'],
  Fennel: ['Brinjal', 'Tomato', 'Coriander'],
  'Black Gram': ['Onion', 'Garlic'],
  Groundnut: ['Onion', 'Garlic'],
  'Pigeon Pea': ['Fennel'],
  Brinjal: ['Fennel', 'Potato'],
  Chilli: ['Fennel'],
  Capsicum: ['Fennel'],
  'Ladies Finger': ['Potato', 'Sweet Potato'],
  Radish: ['Hyssop'],
  Drumstick: ['Fennel'],
};

const DEFAULT_HARVEST_SEASON_BY_TYPE: Record<PlantType, string> = {
  vegetable: 'Year Round',
  herb: 'Year Round',
  flower: 'Year Round',
  fruit_tree: 'Summer (Mar-May)',
  timber_tree: 'Year Round',
  coconut_tree: 'Year Round',
  shrub: 'Year Round',
  spinach: 'Northeast Monsoon (Oct-Dec)',
};

/**
 * Calculate expected harvest date based on plant variety and planting date.
 *
 * `cultivar` is the plant's own variety ("Chowghat Orange Dwarf"), which only
 * coconut timing depends on.
 */
export function calculateExpectedHarvestDate(
  plantVariety: string | null | undefined,
  plantingDate: string | null | undefined,
  plantType: PlantType | null | undefined,
  cultivar?: string | null
): string | null {
  // Comprehensive null checks
  if (!plantVariety || !plantingDate || !plantType) return null;

  // A palm has one expected date, its first ripe nuts. Once it bears there is
  // only a cycle, which its harvest task carries.
  if (plantType === 'coconut_tree') {
    return firstCoconutHarvestDueKey({ planting_date: plantingDate, variety: cultivar });
  }

  const plantDate = new Date(plantingDate + 'T12:00:00');
  if (Number.isNaN(plantDate.getTime())) return null;

  let daysToAdd = 0;

  // A long crop's sourced figure comes before the catalog's: the middle of the
  // range for one harvested once, the early end for one that then bears yearly.
  const longCrop = getLongCropRule({ plant_type: plantType, plant_variety: plantVariety });
  const sourcedMonths = longCrop?.cropMonths
    ? Math.round((longCrop.cropMonths.min + longCrop.cropMonths.max) / 2)
    : longCrop?.firstHarvestMonths?.min;
  if (sourcedMonths) return addMonthsToDateKey(plantingDate, sourcedMonths);

  const profile = getPlantCareProfile(plantVariety, plantType);

  // Fruit trees count in years to the first crop
  if (plantType === 'fruit_tree') {
    const years = profile?.yearsToFirstHarvest;
    if (years && years > 0) {
      daysToAdd = years * 365;
    }
  } else {
    // For vegetables and herbs — use midpoint of daysToHarvest range
    const range = profile?.daysToHarvest;
    if (range) {
      daysToAdd = Math.round((range.min + range.max) / 2);
    }
  }

  if (daysToAdd === 0) return null;

  try {
    const harvestDate = new Date(plantDate);
    harvestDate.setDate(harvestDate.getDate() + daysToAdd);

    // Validate the resulting date
    if (Number.isNaN(harvestDate.getTime())) return null;

    const y = harvestDate.getFullYear();
    const m = String(harvestDate.getMonth() + 1).padStart(2, '0');
    const d = String(harvestDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch (error) {
    logger.warn('Error calculating harvest date', error as Error);
    return null;
  }
}

/**
 * Re-key a display-cased companion record by its normalized lookup key so that
 * lookups tolerate case, whitespace and aliases (e.g. "Okra" → "ladies finger").
 */
const buildNormalizedCompanionMap = (
  source: Record<string, string[]>
): Record<string, string[]> => {
  const map: Record<string, string[]> = {};
  Object.entries(source).forEach(([name, list]) => {
    map[toLookupKey(name)] = list;
  });
  return map;
};

const COMPANION_PLANTS_NORMALIZED = buildNormalizedCompanionMap(COMPANION_PLANTS);
const INCOMPATIBLE_PLANTS_NORMALIZED = buildNormalizedCompanionMap(INCOMPATIBLE_PLANTS);
/**
 * The catalog has one Coconut row now; these keep garden plants still saved
 * under the four retired palm-type names (before migration 017 reaches them)
 * resolving to its companion data.
 */
const COMPANION_NAME_FALLBACKS: Record<string, string> = {
  'dwarf coconut': 'coconut',
  'tall coconut': 'coconut',
  'hybrid coconut': 'coconut',
  'king coconut': 'coconut',
};

/**
 * Every name the companion tables are keyed by, and the names those keys are
 * reached through when the catalog ships cultivars instead of the species.
 * Exported for the coverage guard in `src/__tests__`, which checks that no
 * entry is stranded on a name nothing resolves to.
 */
export const COMPANION_TABLE_NAMES: string[] = [
  ...new Set([...Object.keys(COMPANION_PLANTS), ...Object.keys(INCOMPATIBLE_PLANTS)]),
];
export const COMPANION_FALLBACK_TARGETS: string[] = [
  ...new Set(Object.values(COMPANION_NAME_FALLBACKS)),
];

const companionKey = (plantVariety: string | null | undefined): string | null => {
  const key = getCanonicalPlantKey(plantVariety);
  return key === null ? null : COMPANION_NAME_FALLBACKS[key] ?? key;
};


/**
 * Get companion plant suggestions for a given plant variety. Resolves aliases
 * and normalizes casing/whitespace so companions surface for every plant whose
 * canonical name has data (not only exact-cased matches).
 */
export function getCompanionSuggestions(plantVariety: string | null | undefined): string[] {
  const key = companionKey(plantVariety);
  return key ? COMPANION_PLANTS_NORMALIZED[key] ?? [] : [];
}

/**
 * Get incompatible ("bad companion") plants for a given plant variety. Uses the
 * same alias/normalization resolution as {@link getCompanionSuggestions}.
 */
export function getIncompatiblePlants(plantVariety: string | null | undefined): string[] {
  const key = companionKey(plantVariety);
  return key ? INCOMPATIBLE_PLANTS_NORMALIZED[key] ?? [] : [];
}

const mergeUnique = (items: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  items.forEach((item) => {
    const trimmed = item.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(trimmed);
  });
  return result;
};

/** Every problem in the pest and disease records that names coconut, worst first. */
const COCONUT_ISSUES: { pests: string[]; diseases: string[] } = {
  pests: [
    'Red Palm Weevil',
    'Rhinoceros Beetle',
    'Eriophyid Mite',
    'Rugose Spiralling Whitefly',
    'Black-Headed Caterpillar',
    'Coconut Mealybug',
    'White Grub',
    'Coreid Bug',
    'Rats',
    'Termites',
    'Scale Insects',
  ],
  diseases: [
    'Bud Rot',
    'Thanjavur Wilt',
    'Root Wilt',
    'Stem Bleeding',
    'Leaf Rot',
    'Coconut Leaf Blight',
    'Grey Leaf Spot',
    'Fruit Rot (Mahali)',
    'Nut Fall',
    'Sooty Mold',
  ],
};

/**
 * Tamil Nadu-oriented baseline pests and diseases by plant type.
 */
const TAMIL_NADU_COMMON_PESTS_DISEASES: Record<PlantType, { pests: string[]; diseases: string[] }> =
  {
    vegetable: {
      pests: ['Whiteflies', 'Thrips', 'Aphids', 'Fruit Borer', 'Leaf Miner', 'Mites', 'Mealybugs'],
      diseases: [
        'Damping Off',
        'Bacterial Wilt',
        'Leaf Spot',
        'Early Blight',
        'Powdery Mildew',
        'Mosaic Virus',
      ],
    },
    herb: {
      pests: ['Aphids', 'Whiteflies', 'Thrips', 'Leaf Miner', 'Mites'],
      diseases: ['Leaf Spot', 'Powdery Mildew', 'Damping Off', 'Root Rot', 'Mosaic Virus'],
    },
    flower: {
      pests: ['Thrips', 'Aphids', 'Mites', 'Bud Borer', 'Mealybugs'],
      diseases: ['Wilt', 'Leaf Spot', 'Powdery Mildew', 'Root Rot', 'Anthracnose'],
    },
    fruit_tree: {
      pests: ['Fruit Fly', 'Scale Insects', 'Mealybugs', 'Aphids', 'Stem Borer'],
      diseases: ['Anthracnose', 'Leaf Spot', 'Wilt', 'Canker', 'Sooty Mold'],
    },
    timber_tree: {
      pests: ['Termites', 'Bark Borer', 'Scale Insects', 'Leaf Defoliators'],
      diseases: ['Root Rot', 'Leaf Blight', 'Canker', 'Stem Rot'],
    },
    coconut_tree: COCONUT_ISSUES,
    shrub: {
      pests: ['Aphids', 'Whiteflies', 'Thrips', 'Scale Insects', 'Mites'],
      diseases: ['Leaf Spot', 'Powdery Mildew', 'Root Rot', 'Wilt'],
    },
    spinach: {
      pests: ['Aphids', 'Whiteflies', 'Leaf Miner', 'Flea Beetles', 'Mites'],
      diseases: ['Downy Mildew', 'Leaf Spot', 'Damping Off', 'Root Rot'],
    },
  };

/**
 * Crop-level issues frequently seen across Tamil Nadu, including Kanyakumari.
 */
const TAMIL_NADU_CROP_SPECIFIC_ISSUES: Record<string, { pests: string[]; diseases: string[] }> = {
  tomato: {
    pests: ['Fruit Borer', 'Whiteflies', 'Thrips', 'Aphids', 'Leaf Miner'],
    diseases: ['Early Blight', 'Late Blight', 'Bacterial Wilt', 'Leaf Curl Virus', 'Damping Off'],
  },
  chilli: {
    pests: ['Thrips', 'Mites', 'Aphids', 'Fruit Borer', 'Whiteflies'],
    diseases: ['Leaf Curl Virus', 'Anthracnose', 'Dieback', 'Powdery Mildew', 'Damping Off'],
  },
  brinjal: {
    pests: ['Shoot and Fruit Borer', 'Epilachna Beetle', 'Aphids', 'Whiteflies', 'Mites'],
    diseases: ['Bacterial Wilt', 'Phomopsis Blight', 'Little Leaf Disease', 'Damping Off'],
  },
  'ladies finger': {
    pests: ['Fruit and Shoot Borer', 'Aphids', 'Jassids', 'Whiteflies', 'Mites'],
    diseases: ['Yellow Vein Mosaic Virus', 'Powdery Mildew', 'Wilt', 'Cercospora Leaf Spot'],
  },
  tapioca: {
    pests: ['Spiralling Whitefly', 'Mealybugs', 'Red Spider Mite', 'Scale Insects'],
    diseases: ['Cassava Mosaic Disease', 'Bacterial Blight', 'Cercospora Leaf Spot', 'Root Rot'],
  },
  drumstick: {
    pests: ['Hairy Caterpillar', 'Pod Fly', 'Aphids', 'Thrips'],
    diseases: ['Leaf Spot', 'Powdery Mildew', 'Root Rot'],
  },
  banana: {
    pests: ['Rhizome Weevil', 'Pseudostem Borer', 'Aphids', 'Thrips', 'Nematodes'],
    diseases: [
      'Sigatoka Leaf Spot',
      'Panama Wilt',
      'Bunchy Top Virus',
      'Anthracnose',
      'Rhizome Rot',
    ],
  },
  mango: {
    pests: ['Fruit Fly', 'Mango Hopper', 'Mealybugs', 'Stem Borer'],
    diseases: ['Anthracnose', 'Powdery Mildew', 'Dieback', 'Sooty Mold'],
  },
  guava: {
    pests: ['Fruit Fly', 'Mealybugs', 'Scale Insects', 'Bark Eating Caterpillar'],
    diseases: ['Wilt', 'Anthracnose', 'Canker', 'Leaf Spot'],
  },
  papaya: {
    pests: ['Papaya Mealybug', 'Aphids', 'Whiteflies', 'Mites'],
    diseases: ['Papaya Ringspot Virus', 'Damping Off', 'Anthracnose', 'Root Rot'],
  },
  lemon: {
    pests: ['Citrus Psylla', 'Leaf Miner', 'Aphids', 'Scale Insects'],
    diseases: ['Citrus Canker', 'Gummosis', 'Greening Disease', 'Sooty Mold'],
  },
  coconut: COCONUT_ISSUES,
  jasmine: {
    pests: ['Bud Worm', 'Thrips', 'Mites', 'Aphids'],
    diseases: ['Wilt', 'Leaf Blight', 'Root Rot', 'Rust'],
  },
};

const getTamilNaduPestDiseaseSet = (
  plantType: PlantType | null | undefined,
  plantVariety: string | null | undefined
): { pests: string[]; diseases: string[] } => {
  if (!plantType) return { pests: [], diseases: [] };

  const base = TAMIL_NADU_COMMON_PESTS_DISEASES[plantType] || {
    pests: [],
    diseases: [],
  };

  const canonicalPlantKey = getCanonicalPlantKey(plantVariety);
  const cropSpecific = canonicalPlantKey
    ? TAMIL_NADU_CROP_SPECIFIC_ISSUES[canonicalPlantKey]
    : null;

  if (!cropSpecific) {
    return base;
  }

  return {
    pests: mergeUnique([...cropSpecific.pests, ...base.pests]),
    diseases: mergeUnique([...cropSpecific.diseases, ...base.diseases]),
  };
};

/**
 * Get common pests for a plant type
 */
export function getCommonPests(
  plantType: PlantType | null | undefined,
  plantVariety?: string | null
): string[] {
  return getTamilNaduPestDiseaseSet(plantType, plantVariety).pests;
}

/**
 * The built-in pest or disease list with the ones the farmer linked on the
 * catalog entry appended — case-insensitively de-duplicated, built-in first.
 * Linking a pest in the catalog used to show nowhere but the catalog itself.
 */
export function withLinkedNames(
  builtIn: readonly string[],
  linked: readonly string[] | undefined
): string[] {
  return mergeUnique([...builtIn, ...(linked ?? [])]);
}

/**
 * Get common diseases for a plant type
 */
export function getCommonDiseases(
  plantType: PlantType | null | undefined,
  plantVariety?: string | null
): string[] {
  return getTamilNaduPestDiseaseSet(plantType, plantVariety).diseases;
}

// ---------------------------------------------------------------------------
// Pest / Disease emoji & category grouping
// ---------------------------------------------------------------------------

export interface PestDiseaseGroup {
  category: string;
  emoji: string;
  items: string[];
}

/** Groups names under their registry category, in the order the names came in. */
function groupByCategory(
  items: readonly string[],
  categoryOf: (name: string) => { category: string; emoji: string }
): PestDiseaseGroup[] {
  const groups = new Map<string, PestDiseaseGroup>();
  for (const item of items) {
    const { category, emoji } = categoryOf(item);
    const group = groups.get(category);
    if (group) group.items.push(item);
    else groups.set(category, { category, emoji, items: [item] });
  }
  return [...groups.values()];
}

const pestCategoryOf = (name: string): { category: string; emoji: string } => {
  const pest = getPestByName(name);
  return pest
    ? { category: getPestCategoryLabel(pest.category), emoji: pest.emoji }
    : { category: 'Other Pests', emoji: '🐛' };
};

const diseaseCategoryOf = (name: string): { category: string; emoji: string } => {
  const disease = getDiseaseByName(name);
  return disease
    ? { category: getDiseaseCategoryLabel(disease.category), emoji: disease.emoji }
    : { category: 'Other', emoji: '💊' };
};

/**
 * Get common pests grouped by category with emojis.
 */
export function getGroupedPests(
  plantType: PlantType | null | undefined,
  plantVariety?: string | null
): PestDiseaseGroup[] {
  const pests = getCommonPests(plantType, plantVariety);
  return groupByCategory(pests, pestCategoryOf);
}

/**
 * Get common diseases grouped by category with emojis.
 */
export function getGroupedDiseases(
  plantType: PlantType | null | undefined,
  plantVariety?: string | null
): PestDiseaseGroup[] {
  const diseases = getCommonDiseases(plantType, plantVariety);
  return groupByCategory(diseases, diseaseCategoryOf);
}

// Generic garden defaults, used when an entry has no linked plant (e.g. a
// journal pest/disease log created without linking a plant). Mirrors the `herb`
// baseline in TAMIL_NADU_COMMON_PESTS_DISEASES.
export const DEFAULT_COMMON_PESTS = ['Aphids', 'Whiteflies', 'Thrips', 'Leaf Miner', 'Mites'];
export const DEFAULT_COMMON_DISEASES = [
  'Leaf Spot',
  'Powdery Mildew',
  'Damping Off',
  'Root Rot',
  'Mosaic Virus',
];

/**
 * Grouped generic pest suggestions for when no plant type is available.
 */
export function getDefaultGroupedPests(): PestDiseaseGroup[] {
  return groupByCategory(DEFAULT_COMMON_PESTS, pestCategoryOf);
}

/**
 * Grouped generic disease suggestions for when no plant type is available.
 */
export function getDefaultGroupedDiseases(): PestDiseaseGroup[] {
  return groupByCategory(DEFAULT_COMMON_DISEASES, diseaseCategoryOf);
}

// ---------------------------------------------------------------------------
// Organic Treatment Suggestions (South Tamil Nadu / Kanyakumari)
// ---------------------------------------------------------------------------

export type TreatmentMethod = ControlMethod;

export interface TreatmentInfo {
  name: string;
  method: TreatmentMethod;
  effort: TreatmentEffort;
}

const TREATMENT_METHOD_META: Record<TreatmentMethod, { emoji: string; label: string }> = {
  spray: { emoji: '💨', label: 'Sprays' },
  trap: { emoji: '🪤', label: 'Traps' },
  biocontrol: { emoji: '🐞', label: 'Biocontrol' },
  soil: { emoji: '🌱', label: 'Soil Treatment' },
  manual: { emoji: '✋', label: 'Manual / Physical' },
  cultural: { emoji: '🔄', label: 'Cultural Practice' },
};

export interface TreatmentGroup {
  method: TreatmentMethod;
  emoji: string;
  label: string;
  items: TreatmentInfo[];
}

const EFFORT_ORDER: Record<TreatmentEffort, number> = { easy: 0, moderate: 1, advanced: 2 };

/** The order treatment groups are listed in. */
const TREATMENT_METHOD_ORDER: readonly TreatmentMethod[] = [
  'spray',
  'trap',
  'biocontrol',
  'soil',
  'manual',
  'cultural',
];

/** A name as singular lower-case words, so "Whitefly" and "Whiteflies" agree. */
const issueWords = (name: string): string[] =>
  name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => (word.length > 3 ? word.replace(/ies$/, 'y').replace(/s$/, '') : word));

/**
 * The reference entry a journal entry's pest or disease name means.
 *
 * The name box takes free text, so after the exact name this accepts one that
 * shares whole words: "palm weevil" finds Red Palm Weevil, and "bad thrips"
 * finds Thrips. Matching on letters instead is what offered mite treatments for
 * Termites. When two entries fit equally well ("leaf") it returns neither.
 */
function findIssue(name: string, kind: PestDiseaseKind): PestEntry | DiseaseEntry | undefined {
  const exact = kind === 'pest' ? getPestByName(name) : getDiseaseByName(name);
  if (exact) return exact;

  const typed = issueWords(name);
  if (typed.length === 0) return undefined;
  const entries: readonly (PestEntry | DiseaseEntry)[] =
    kind === 'pest' ? getAllPests() : getAllDiseases();

  let best: PestEntry | DiseaseEntry | undefined;
  let bestGap = Infinity;
  for (const entry of entries) {
    const words = issueWords(entry.name);
    const [shorter, longer] = words.length <= typed.length ? [words, typed] : [typed, words];
    if (!shorter.every((word) => longer.includes(word))) continue;
    const gap = longer.length - shorter.length;
    if (gap < bestGap) {
      best = entry;
      bestGap = gap;
    } else if (gap === bestGap) {
      best = undefined;
    }
  }
  return best;
}

/**
 * Organic treatments for a pest or disease, grouped by method, easiest first.
 * Read from the same reference entry its guide page shows, so the journal can
 * never suggest something the guide does not.
 */
export function getGroupedTreatments(issueName: string, kind: PestDiseaseKind): TreatmentGroup[] {
  const treatments = findIssue(issueName, kind)?.organicTreatments ?? [];
  return TREATMENT_METHOD_ORDER.flatMap((method) => {
    const items = treatments
      .filter((treatment) => treatment.method === method)
      .map(({ name, effort }) => ({ name, method, effort }))
      .sort((a, b) => EFFORT_ORDER[a.effort] - EFFORT_ORDER[b.effort]);
    return items.length > 0 ? [{ method, ...TREATMENT_METHOD_META[method], items }] : [];
  });
}

/**
 * Get default harvest season for a plant (Tamil Nadu-oriented defaults).
 */
export function getDefaultHarvestSeason(
  plantVariety: string | null | undefined,
  plantType: PlantType | null | undefined
): string | null {
  if (!plantType) return null;

  // A long crop's page gives its planting months, which are not its harvest.
  const rule = getLongCropRule({ plant_type: plantType, plant_variety: plantVariety });
  if (rule?.plantingSpans) {
    const spans = usualHarvestSpans(rule);
    if (spans) return monthSpansText(spans);
    // No source gives this tree's months, and the default for trees is a guess.
    return plantType === 'fruit_tree' ? null : DEFAULT_HARVEST_SEASON_BY_TYPE[plantType];
  }

  if (plantVariety) {
    const profile = getPlantCareProfile(plantVariety, plantType);
    if (profile?.growingSeason) {
      const season = normalizeSeasonValue(profile.growingSeason);
      // Months written out are when to sow. The harvest is counted from the
      // planting date, so a carrot sown in August is not "harvested in August".
      const isSeasonName = GROWING_SEASON_OPTIONS.some((option) => option.value === season);
      return isSeasonName || plantType === 'fruit_tree' ? profile.growingSeason : null;
    }
  }

  return DEFAULT_HARVEST_SEASON_BY_TYPE[plantType] ?? null;
}

/**
 * Every plant name in the default catalog — the canonical name list for
 * reference-image tooling.
 *
 * Reads `PLANT_VARIETIES_BY_TYPE` rather than `DEFAULT_PLANT_CATALOG`: the two
 * are kept 1:1 by `plantCatalog.localSuitability.test.ts`, and the leaf list
 * keeps this function out of the service layer. AsyncStorage is not the reason
 * — `scripts/reference/generate-manifest.ts` imports this under `tsx`, which
 * loads `@/services/plantCatalog` and the `@/` alias without complaint. Only
 * `@/lib/firebase` (it throws on missing env at import) and the Metro-only
 * `require('*.webp')` calls in `referenceImages.gen.ts` actually fail there.
 */
export function getKnownPlantNames(): string[] {
  return [...new Set(Object.values(PLANT_VARIETIES_BY_TYPE).flat())];
}

// ── Growth Stage Auto-Progression (Phase B.4) ─────────────────────────

/**
 * Ordered stage progression for walking durations. `dormant` comes AFTER
 * `mature`: the only linear profiles that use both (turmeric, ginger) mature
 * first and then die back to dormancy. Annual fruit-tree cycles are unaffected
 * — they never include `mature`, so their flowering→fruiting→dormant order is
 * preserved by filtering.
 */
export const STAGE_ORDER: GrowthStage[] = [
  'seedling',
  'vegetative',
  'flowering',
  'fruiting',
  'mature',
  'dormant',
];

export interface ComputedGrowthStage {
  stage: GrowthStage;
  daysSinceStageStart: number;
  daysUntilNextStage: number | null;
  percentComplete: number;
}

/**
 * Compute the expected growth stage for a plant based on elapsed days since
 * planting and the per-variety stage durations.
 *
 * Returns null if plantingDate is missing/invalid or no durations provided.
 */
export function computeExpectedGrowthStage(
  plantingDate: string | null | undefined,
  durations: GrowthStageDurations | undefined
): ComputedGrowthStage | null {
  if (!plantingDate || !durations) return null;

  const planted = new Date(plantingDate + 'T12:00:00');
  if (isNaN(planted.getTime())) return null;

  // Anchor "now" to local noon to match the planted-date noon anchor, so the
  // elapsed-day count is a stable calendar-day difference (independent of the
  // time of day the app is opened). Round keeps it whole across DST shifts.
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  const elapsedDays = Math.round((now.getTime() - planted.getTime()) / (24 * 60 * 60 * 1000));
  if (elapsedDays < 0) return null;

  // Walk stages in order, accumulating days
  let accumulated = 0;
  const definedStages = STAGE_ORDER.filter((s) => durations[s] !== undefined && durations[s]! > 0);

  if (definedStages.length === 0) return null;

  for (let i = 0; i < definedStages.length; i++) {
    const stage = definedStages[i]!;
    const stageDuration = durations[stage]!;
    const stageEnd = accumulated + stageDuration;

    if (elapsedDays < stageEnd || i === definedStages.length - 1) {
      const daysSinceStageStart = elapsedDays - accumulated;
      const isLastStage = i === definedStages.length - 1;
      const daysUntilNextStage = isLastStage ? null : Math.max(0, stageEnd - elapsedDays);
      const percentComplete = isLastStage
        ? Math.min(100, Math.round((daysSinceStageStart / stageDuration) * 100))
        : Math.min(100, Math.round((daysSinceStageStart / stageDuration) * 100));

      return {
        stage,
        daysSinceStageStart,
        daysUntilNextStage,
        percentComplete,
      };
    }

    accumulated = stageEnd;
  }

  // Should not reach here, but fallback to last stage
  const lastStage = definedStages[definedStages.length - 1]!;
  return {
    stage: lastStage,
    daysSinceStageStart: elapsedDays - accumulated,
    daysUntilNextStage: null,
    percentComplete: 100,
  };
}

/**
 * Compute the current annual cycle stage for a mature fruit tree.
 *
 * Only applies after `yearsToFirstHarvest` years have passed since planting.
 * Uses `floweringStartMonth` as the cycle start and walks through the
 * annualCycleDurations to determine the current position.
 *
 * Returns null if the tree is too young or data is missing.
 */
export function computeAnnualCycleStage(
  plantingDate: string | null | undefined,
  yearsToFirstHarvest: number | undefined,
  annualCycleDurations: AnnualCycleDurations | undefined,
  floweringStartMonth: number | undefined
): ComputedGrowthStage | null {
  if (
    !plantingDate ||
    !annualCycleDurations ||
    !floweringStartMonth ||
    yearsToFirstHarvest === undefined
  ) {
    return null;
  }

  const planted = new Date(plantingDate + 'T12:00:00');
  if (isNaN(planted.getTime())) return null;

  // Anchor "now" to local noon to match the planted-date noon anchor, so the
  // elapsed-day count is a stable calendar-day difference (independent of the
  // time of day the app is opened). Round keeps it whole across DST shifts.
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  const elapsedDays = Math.round((now.getTime() - planted.getTime()) / (24 * 60 * 60 * 1000));
  const maturityDays = yearsToFirstHarvest * 365;

  // Tree not yet mature enough for annual cycling
  if (elapsedDays < maturityDays) return null;

  // Compute day-of-year offset from floweringStartMonth
  const cycleStartDate = new Date(now.getFullYear(), floweringStartMonth - 1, 1);
  let dayInCycle = Math.floor((now.getTime() - cycleStartDate.getTime()) / (24 * 60 * 60 * 1000));
  // Wrap to positive (handle months before cycle start)
  const totalCycleDays = Object.values(annualCycleDurations).reduce((sum, d) => sum + (d ?? 0), 0);
  if (totalCycleDays <= 0) return null;
  dayInCycle = ((dayInCycle % totalCycleDays) + totalCycleDays) % totalCycleDays;

  // Walk cycle stages
  const cycleStages = STAGE_ORDER.filter(
    (s) => annualCycleDurations[s] !== undefined && annualCycleDurations[s]! > 0
  );
  if (cycleStages.length === 0) return null;

  let accumulated = 0;
  for (let i = 0; i < cycleStages.length; i++) {
    const stage = cycleStages[i]!;
    const stageDuration = annualCycleDurations[stage]!;
    const stageEnd = accumulated + stageDuration;

    if (dayInCycle < stageEnd || i === cycleStages.length - 1) {
      const daysSinceStageStart = dayInCycle - accumulated;
      const isLastStage = i === cycleStages.length - 1;
      const daysUntilNextStage = isLastStage
        ? Math.max(0, totalCycleDays - dayInCycle)
        : Math.max(0, stageEnd - dayInCycle);

      return {
        stage,
        daysSinceStageStart,
        daysUntilNextStage,
        percentComplete: Math.min(100, Math.round((daysSinceStageStart / stageDuration) * 100)),
      };
    }

    accumulated = stageEnd;
  }

  return null;
}

export type GrowthStageSource = 'pinned' | 'coconut' | 'annual_cycle' | 'computed' | 'manual';

/**
 * The only fields needed to resolve a growth stage. Narrower than `Plant` so the
 * edit form — which holds loose form state, not a saved plant — can resolve the
 * same stage the detail screen shows. A full `Plant` satisfies this structurally.
 */
export type StageResolvable = Pick<
  Plant,
  | 'plant_type'
  | 'plant_variety'
  | 'planting_date'
  | 'ratoon_started_on'
  | 'variety'
  | 'growth_stage'
  | 'growth_stage_pinned'
>;

/**
 * The date the crop now standing counts from: the start of its ratoon, else its
 * planting. The plant's own age, for watering or for replacing it, still counts
 * from `planting_date`.
 */
export function cropStartDate(
  plant: Pick<Plant, 'planting_date' | 'ratoon_started_on'>
): string | null {
  return plant.ratoon_started_on || plant.planting_date || null;
}

export interface EffectiveGrowthStage {
  stage: GrowthStage;
  source: GrowthStageSource;
  daysSinceStageStart?: number;
  daysUntilNextStage?: number | null;
  percentComplete?: number;
}

/**
 * Return the effective growth stage for a plant using the priority chain:
 *   1. Pinned override (user set)
 *   2. Coconut age and variety (coconut_tree)
 *   3. Annual cycle (mature fruit trees), fruiting in every sourced harvest month
 *   4. Computed linear progression
 *   5. Manual fallback (plant.growth_stage)
 */
export function getEffectiveGrowthStage(
  plant: StageResolvable,
  careProfile: PlantCareProfile | null | undefined
): EffectiveGrowthStage {
  // 1. Pinned override
  if (plant.growth_stage_pinned) {
    return { stage: plant.growth_stage_pinned, source: 'pinned' };
  }

  // 2. Coconut: a dwarf flowers years before a tall palm, so the variety counts
  if (plant.plant_type === 'coconut_tree' && plant.planting_date) {
    const ageInfo = getCoconutAgeInfo(plant.planting_date, plant.variety);
    if (ageInfo) {
      // Timeline metrics; only attached when they agree with the age-based
      // stage. That one counts farm-calendar days and this one device days, so
      // they can differ by a day right at a threshold.
      const metrics = computeExpectedGrowthStage(
        plant.planting_date,
        getCoconutStageDurations(plant.variety, plant.planting_date)
      );
      if (metrics && metrics.stage === ageInfo.growthStage) {
        return {
          stage: ageInfo.growthStage,
          source: 'coconut',
          daysSinceStageStart: metrics.daysSinceStageStart,
          daysUntilNextStage: metrics.daysUntilNextStage,
          percentComplete: metrics.percentComplete,
        };
      }
      return { stage: ageInfo.growthStage, source: 'coconut' };
    }
  }

  if (careProfile) {
    // 3. Annual cycle for mature fruit trees
    if (careProfile.annualCycleDurations && careProfile.floweringStartMonth) {
      const cycleResult = computeAnnualCycleStage(
        cropStartDate(plant),
        careProfile.yearsToFirstHarvest,
        careProfile.annualCycleDurations,
        careProfile.floweringStartMonth
      );
      // The cycle has one fruiting stretch a year and only an estimated start. A
      // source's harvest months are firmer, and some trees have two seasons.
      if (
        cycleResult &&
        cycleResult.stage !== 'fruiting' &&
        isSourcedHarvestMonth(plant, new Date().getMonth() + 1)
      ) {
        return { stage: 'fruiting', source: 'annual_cycle' };
      }
      if (cycleResult) {
        return {
          stage: cycleResult.stage,
          source: 'annual_cycle',
          daysSinceStageStart: cycleResult.daysSinceStageStart,
          daysUntilNextStage: cycleResult.daysUntilNextStage,
          percentComplete: cycleResult.percentComplete,
        };
      }
    }

    // 4. Computed linear progression
    const linearResult = computeExpectedGrowthStage(
      cropStartDate(plant),
      careProfile.growthStageDurations
    );
    if (linearResult) {
      return {
        stage: linearResult.stage,
        source: 'computed',
        daysSinceStageStart: linearResult.daysSinceStageStart,
        daysUntilNextStage: linearResult.daysUntilNextStage,
        percentComplete: linearResult.percentComplete,
      };
    }
  }

  // 5. Manual fallback
  return {
    stage: plant.growth_stage ?? 'seedling',
    source: 'manual',
  };
}

/**
 * Returns the growth stages that actually apply to a plant, in canonical
 * order: the union of its linear duration stages, its annual-cycle stages,
 * and the coconut lifecycle for coconut trees. Falls back to all stages when
 * no profile data exists. Used to filter the pin-stage picker so users can't
 * pin a stage the plant can never be in (e.g. "fruiting" on a timber tree).
 */
export function getValidStagesForPlant(
  plant: StageResolvable,
  careProfile: PlantCareProfile | null | undefined
): GrowthStage[] {
  const valid = new Set<GrowthStage>();

  const collect = (durations: GrowthStageDurations | AnnualCycleDurations | undefined): void => {
    if (!durations) return;
    for (const stage of STAGE_ORDER) {
      const d = (durations as GrowthStageDurations)[stage];
      if (d !== undefined && d > 0) valid.add(stage);
    }
  };

  if (plant.plant_type === 'coconut_tree') {
    collect(getCoconutStageDurations(plant.variety));
  }
  collect(careProfile?.growthStageDurations);
  collect(careProfile?.annualCycleDurations);

  if (valid.size === 0) return [...STAGE_ORDER];
  return STAGE_ORDER.filter((stage) => valid.has(stage));
}

/**
 * Derives the bed-management lifecycle for a planted instance.
 *
 * The catalog's own `lifecycle` wins: it is stated per plant, reviewed, and
 * finer than anything the type can say. This used to be the other way round —
 * every `fruit_tree`, `timber_tree` and `coconut_tree` was forced to
 * `permanent` before the catalog was consulted, which threw away a correct
 * value for 36 plants and made a banana stand or a pineapple crop
 * indistinguishable from a mango tree. They are not: a banana is ratooned and a
 * pineapple replanted, so they are `perennial`. (Being perennial no longer earns
 * a harvest-leaves task by itself: see `leafHarvest.ts`.)
 *
 * The type is now only a fallback, for a plant the user added that has no care
 * profile. A tree type still defaults to `permanent` there, since an unknown
 * tree is far more likely to be an orchard planting than a bed crop.
 */
export function deriveInstanceLifecycle(
  lifecycle: PlantLifecycle | undefined,
  plantType: PlantType
): PlantLifecycle {
  if (lifecycle) return lifecycle;
  if (plantType === 'coconut_tree' || plantType === 'timber_tree' || plantType === 'fruit_tree') {
    return 'permanent';
  }
  if (plantType === 'herb' || plantType === 'shrub') return 'perennial';
  return 'annual';
}

/** Returns true when the grower has finished this plant — its record is under Past crops. */
export function isPlantArchived(plant: Pick<Plant, 'archived_at'>): boolean {
  return !!plant.archived_at;
}

/**
 * True for a plant that is still growing: neither deleted nor finished.
 *
 * `getAllPlants` returns finished plants too, because rotation, harvest totals
 * and Past crops read them. Every surface about the garden as it stands today
 * filters with this, or a crop pulled out last year still asks for water.
 */
export function isLivePlant(plant: Pick<Plant, 'archived_at' | 'is_deleted'>): boolean {
  return !plant.is_deleted && !isPlantArchived(plant);
}

/**
 * Checks whether the plant's growth stage should auto-advance based on elapsed
 * days since planting. Returns the new stage if advancement is warranted, or
 * null if the current stage is still correct.
 *
 * Only applies to plants with a computed (non-pinned) stage and a valid planting_date.
 */
export function checkAndAdvanceStage(
  plant: Plant,
  careProfile: PlantCareProfile | null | undefined
): GrowthStage | null {
  // Skip pinned stages and archived plants
  if (plant.growth_stage_pinned || isPlantArchived(plant)) return null;
  const startDate = cropStartDate(plant);
  if (!startDate) return null;

  const computed = computeExpectedGrowthStage(startDate, careProfile?.growthStageDurations);
  if (!computed) return null;

  const current = plant.growth_stage ?? careProfile?.initialGrowthStage ?? 'seedling';
  if (computed.stage !== current) return computed.stage;
  return null;
}
