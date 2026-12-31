import { BedType, BedLayer, CropFamily, SunlightLevel } from '@/types/database.types';

export type BenefitTag =
  | 'nematode'
  | 'pest-repel'
  | 'self-seeds'
  | 'chop-drop'
  | 'n-fixer'
  | 'soil-builder';

export interface PlantRow {
  name: string;
  layer: BedLayer;
  spacing_cm: number;
  row_gap_cm?: number; // N-S between-row clearance; defaults to spacing_cm × category multiplier
  crop_family: CropFamily;
  companion_plants: string[];
  needs_good_drainage?: boolean;
  days_to_harvest?: number;
  benefit_tag?: BenefitTag;
  care_tasks?: string[];
  is_companion?: boolean;
  succession_week?: number;
}

export interface ThreeSistersSequence {
  week: number;
  plant: string;
  action: string;
}

export interface GuildTemplate {
  type: BedType;
  label: string;
  description: string;
  low_light_flag: boolean;
  sunlight_requirement: SunlightLevel;
  plant_rows: PlantRow[];
  three_sisters_sequence?: ThreeSistersSequence[];
}

/**
 * Template rows renamed to their catalog names on 31 December 2026. Beds planned
 * before then hold plants saved under the old name, which no catalog row answers.
 */
export const RENAMED_TEMPLATE_ROWS: Readonly<Record<string, string>> = {
  Amaranth: 'Amaranthus',
  Spinach: 'Palak',
  'Black Gram (Urad)': 'Black Gram',
  'Pigeon Pea (Arhar)': 'Pigeon Pea',
};

/** Every row is named after a catalog plant, and its harvest days fall in that plant's range. */
export const GUILD_TEMPLATES: Record<BedType, GuildTemplate> = {
  leafy: {
    type: 'leafy',
    label: 'Leafy Greens Bed',
    description:
      'Amaranthus, palak, fenugreek and other keerai — high-yield short-cycle crops. Tamil Nadu heritage varieties included.',
    low_light_flag: false,
    sunlight_requirement: 'partial_sun',
    plant_rows: [
      {
        name: 'Amaranthus',
        layer: 'ground_cover',
        spacing_cm: 20,
        row_gap_cm: 25,
        crop_family: 'amaranthaceae',
        companion_plants: ['Radish', 'Carrot'],
        days_to_harvest: 25,
        benefit_tag: 'chop-drop',
        care_tasks: ['Weed Day 10', 'Jeevamrutha Day 14'],
        succession_week: 1,
      },
      {
        name: 'Palak',
        layer: 'ground_cover',
        spacing_cm: 15,
        row_gap_cm: 20,
        crop_family: 'amaranthaceae',
        companion_plants: ['Garlic', 'Beans'],
        days_to_harvest: 30,
        care_tasks: ['Thin Day 15'],
        succession_week: 2,
      },
      {
        name: 'Ponnanganni Keerai',
        layer: 'ground_cover',
        spacing_cm: 20,
        row_gap_cm: 25,
        crop_family: 'amaranthaceae',
        companion_plants: ['Radish', 'Carrot'],
        days_to_harvest: 30,
        care_tasks: ['Keep soil moist', 'Cut and come again from Day 30'],
        succession_week: 1,
      },
      {
        name: 'Fenugreek',
        layer: 'ground_cover',
        spacing_cm: 10,
        row_gap_cm: 15,
        crop_family: 'legume',
        companion_plants: ['Palak'],
        days_to_harvest: 25,
        benefit_tag: 'n-fixer',
        succession_week: 1,
      },
      {
        name: 'Pasalai Keerai',
        layer: 'ground_cover',
        spacing_cm: 15,
        row_gap_cm: 20,
        crop_family: 'other',
        companion_plants: ['Radish', 'Turmeric'],
        days_to_harvest: 25,
        care_tasks: ['Harvest young leaves'],
        succession_week: 1,
      },
      {
        name: 'Drumstick',
        layer: 'understory',
        spacing_cm: 100,
        row_gap_cm: 150,
        crop_family: 'other',
        companion_plants: ['Carrot', 'Radish'],
        days_to_harvest: 150,
        care_tasks: ['Prune to 1m height'],
        succession_week: 1,
      },
    ],
  },
  fruiting: {
    type: 'fruiting',
    label: 'Fruiting Vegetables Bed',
    description:
      'Tomato, brinjal, capsicum, ladies finger — heavy feeders needing full sun. Ridge gourd and squash on vertical trellis.',
    low_light_flag: false,
    sunlight_requirement: 'full_sun',
    plant_rows: [
      {
        name: 'Tomato',
        layer: 'understory',
        spacing_cm: 60,
        row_gap_cm: 90,
        crop_family: 'solanaceae',
        companion_plants: ['Basil', 'Marigold'],
        days_to_harvest: 65,
        care_tasks: ['Stake at 30cm', 'Pinch suckers weekly'],
        succession_week: 1,
      },
      {
        name: 'Brinjal',
        layer: 'understory',
        spacing_cm: 60,
        row_gap_cm: 90,
        crop_family: 'solanaceae',
        companion_plants: ['Marigold'],
        days_to_harvest: 60,
        care_tasks: ['Deep water 2× weekly'],
        succession_week: 1,
      },
      {
        name: 'Ladies Finger',
        layer: 'understory',
        spacing_cm: 45,
        row_gap_cm: 60,
        crop_family: 'malvaceae',
        companion_plants: ['Basil', 'Capsicum'],
        days_to_harvest: 50,
        care_tasks: ['Harvest every 3 days'],
        succession_week: 1,
      },
      {
        name: 'Ridge Gourd',
        layer: 'climber',
        spacing_cm: 100,
        row_gap_cm: 120,
        crop_family: 'cucurbit',
        companion_plants: ['Tomato', 'Basil'],
        days_to_harvest: 60,
        care_tasks: ['Train on trellis weekly'],
        succession_week: 2,
      },
      {
        name: 'Marigold',
        layer: 'ground_cover',
        spacing_cm: 30,
        row_gap_cm: 30,
        crop_family: 'flower',
        companion_plants: ['Tomato', 'Brinjal'],
        benefit_tag: 'nematode',
        is_companion: true,
        care_tasks: ['Deadhead fortnightly'],
        succession_week: 1,
      },
    ],
  },
  spice: {
    type: 'spice',
    label: 'Spice & Herb Bed',
    description:
      'Chilli, ginger, turmeric, curry leaf — aromatic crops with insect-repelling properties.',
    low_light_flag: false,
    sunlight_requirement: 'full_sun',
    plant_rows: [
      {
        name: 'Chilli',
        layer: 'understory',
        spacing_cm: 45,
        row_gap_cm: 60,
        crop_family: 'solanaceae',
        companion_plants: ['Basil', 'Carrot'],
        days_to_harvest: 60,
        care_tasks: ['Mulch base', 'Stake when tall'],
        succession_week: 1,
      },
      {
        name: 'Ginger',
        layer: 'root',
        spacing_cm: 20,
        row_gap_cm: 30,
        crop_family: 'zingiberaceae',
        companion_plants: ['Turmeric'],
        needs_good_drainage: true,
        days_to_harvest: 240,
        care_tasks: ['Weed monthly', 'No waterlogging'],
        succession_week: 1,
      },
      {
        name: 'Turmeric',
        layer: 'root',
        spacing_cm: 25,
        row_gap_cm: 30,
        crop_family: 'zingiberaceae',
        companion_plants: ['Ginger'],
        needs_good_drainage: true,
        days_to_harvest: 270,
        care_tasks: ['Mulch heavily', 'Divide clumps year 2'],
        succession_week: 1,
      },
      {
        name: 'Curry Leaf',
        layer: 'understory',
        spacing_cm: 100,
        row_gap_cm: 120,
        crop_family: 'other',
        companion_plants: ['Chilli'],
        days_to_harvest: 365,
        benefit_tag: 'pest-repel',
        care_tasks: ['Prune to shape'],
        succession_week: 1,
      },
    ],
  },
  root_legume: {
    type: 'root_legume',
    label: 'Root & Legume Bed',
    description:
      'Beans, cowpea, carrot, radish — soil-building nitrogen fixers and root crops. Tamil Nadu pulses (urad, pigeon pea) included.',
    low_light_flag: false,
    sunlight_requirement: 'full_sun',
    plant_rows: [
      {
        name: 'Cowpea',
        layer: 'understory',
        spacing_cm: 30,
        row_gap_cm: 45,
        crop_family: 'legume',
        companion_plants: ['Carrot', 'Radish'],
        days_to_harvest: 45,
        benefit_tag: 'n-fixer',
        succession_week: 1,
      },
      {
        name: 'Beans',
        layer: 'understory',
        spacing_cm: 25,
        row_gap_cm: 45,
        crop_family: 'legume',
        companion_plants: ['Carrot', 'Beetroot'],
        days_to_harvest: 50,
        benefit_tag: 'n-fixer',
        care_tasks: ['Stake when 20cm tall'],
        succession_week: 1,
      },
      {
        name: 'Black Gram',
        layer: 'understory',
        spacing_cm: 20,
        row_gap_cm: 30,
        crop_family: 'legume',
        companion_plants: ['Carrot', 'Radish'],
        days_to_harvest: 65,
        benefit_tag: 'n-fixer',
        succession_week: 2,
      },
      {
        name: 'Groundnut',
        layer: 'understory',
        spacing_cm: 25,
        row_gap_cm: 30,
        crop_family: 'legume',
        companion_plants: ['Carrot', 'Radish'],
        needs_good_drainage: true,
        days_to_harvest: 110,
        benefit_tag: 'n-fixer',
        care_tasks: ['Earth up mounds at 30 days'],
        succession_week: 1,
      },
      {
        name: 'Pigeon Pea',
        layer: 'understory',
        spacing_cm: 45,
        row_gap_cm: 60,
        crop_family: 'legume',
        companion_plants: ['Carrot', 'Radish'],
        days_to_harvest: 150,
        benefit_tag: 'n-fixer',
        care_tasks: ['Prune after first harvest'],
        succession_week: 1,
      },
      {
        name: 'Carrot',
        layer: 'root',
        spacing_cm: 8,
        row_gap_cm: 25,
        crop_family: 'apiaceae',
        companion_plants: ['Beans', 'Tomato'],
        needs_good_drainage: true,
        days_to_harvest: 70,
        care_tasks: ['Thin to 8cm at 2 weeks'],
        succession_week: 1,
      },
      {
        name: 'Radish',
        layer: 'root',
        spacing_cm: 10,
        row_gap_cm: 25,
        crop_family: 'brassica',
        companion_plants: ['Carrot', 'Palak'],
        days_to_harvest: 45,
        care_tasks: ['Pull before bolting'],
        succession_week: 2,
      },
    ],
  },
  climber_trellis: {
    type: 'climber_trellis',
    label: 'Climber & Trellis Bed',
    description: 'Bitter gourd, snake gourd, yardlong beans — vertical growing maximises space.',
    low_light_flag: false,
    sunlight_requirement: 'full_sun',
    plant_rows: [
      {
        name: 'Bitter Gourd',
        layer: 'climber',
        spacing_cm: 90,
        row_gap_cm: 120,
        crop_family: 'cucurbit',
        companion_plants: ['Basil'],
        days_to_harvest: 55,
        care_tasks: ['Train on trellis', 'Pollinate manually'],
        succession_week: 1,
      },
      {
        name: 'Snake Gourd',
        layer: 'climber',
        spacing_cm: 100,
        row_gap_cm: 120,
        crop_family: 'cucurbit',
        companion_plants: ['Marigold'],
        days_to_harvest: 60,
        care_tasks: ['Hang weights to straighten gourds'],
        succession_week: 1,
      },
      {
        // Yardlong (pole) cowpea — a Cowpea variety since the catalog merge.
        name: 'Cowpea',
        layer: 'climber',
        spacing_cm: 30,
        row_gap_cm: 45,
        crop_family: 'legume',
        companion_plants: ['Carrot'],
        days_to_harvest: 50,
        benefit_tag: 'n-fixer',
        care_tasks: ['Harvest every 4 days'],
        succession_week: 1,
      },
      {
        name: 'Marigold',
        layer: 'ground_cover',
        spacing_cm: 30,
        row_gap_cm: 30,
        crop_family: 'flower',
        companion_plants: ['Bitter Gourd'],
        benefit_tag: 'nematode',
        is_companion: true,
        care_tasks: ['Deadhead fortnightly'],
        succession_week: 1,
      },
    ],
  },
  three_sisters: {
    type: 'three_sisters',
    label: 'Three Sisters Bed',
    description:
      'Traditional polyculture — corn provides trellis, beans fix nitrogen, squash shades soil.',
    low_light_flag: false,
    sunlight_requirement: 'full_sun',
    plant_rows: [
      {
        name: 'Maize',
        layer: 'canopy',
        spacing_cm: 45,
        row_gap_cm: 60,
        crop_family: 'poaceae',
        companion_plants: ['Beans', 'Pumpkin'],
        days_to_harvest: 80,
        care_tasks: ['Hill up soil at 3 weeks'],
        succession_week: 1,
      },
      {
        name: 'Beans',
        layer: 'climber',
        spacing_cm: 30,
        row_gap_cm: 45,
        crop_family: 'legume',
        companion_plants: ['Maize', 'Pumpkin'],
        days_to_harvest: 60,
        benefit_tag: 'n-fixer',
        care_tasks: ['Train up corn stalks'],
        succession_week: 2,
      },
      {
        name: 'Pumpkin',
        layer: 'ground_cover',
        spacing_cm: 90,
        row_gap_cm: 150,
        crop_family: 'cucurbit',
        companion_plants: ['Maize', 'Beans'],
        days_to_harvest: 90,
        benefit_tag: 'soil-builder',
        care_tasks: ['Pinch runners at 1m'],
        succession_week: 3,
      },
    ],
    three_sisters_sequence: [
      { week: 0, plant: 'Maize', action: 'Sow corn seeds 45 cm apart in rows' },
      { week: 2, plant: 'Beans', action: 'Sow bean seeds at base of each corn stalk' },
      {
        week: 4,
        plant: 'Pumpkin',
        action: 'Transplant or sow pumpkin between rows to cover ground',
      },
    ],
  },
  medicinal_guild: {
    type: 'medicinal_guild',
    label: 'Medicinal Guild Bed',
    description:
      'Drumstick, tulsi, aloe vera, neem — multi-purpose medicinal and pest-repelling plants.',
    low_light_flag: true,
    sunlight_requirement: 'partial_sun',
    plant_rows: [
      {
        name: 'Drumstick',
        layer: 'canopy',
        spacing_cm: 300,
        // A single guild moringa is pruned to ~2m (see care task) and grown as the canopy
        // ABOVE the understory — it needs trellis-scale N–S clearance, not the 3m orchard
        // inter-tree spacing that would otherwise fill an entire 3m bed on its own.
        row_gap_cm: 120,
        crop_family: 'other',
        companion_plants: ['Tulsi', 'Aloe Vera'],
        days_to_harvest: 150,
        benefit_tag: 'chop-drop',
        care_tasks: ['Prune to 2m height', 'Harvest young pods'],
        succession_week: 1,
      },
      {
        name: 'Tulsi',
        layer: 'understory',
        spacing_cm: 45,
        row_gap_cm: 45,
        crop_family: 'lamiaceae',
        companion_plants: ['Drumstick', 'Tomato'],
        benefit_tag: 'pest-repel',
        is_companion: true,
        care_tasks: ['Pinch tulsi buds monthly'],
        succession_week: 1,
      },
      {
        name: 'Aloe Vera',
        layer: 'ground_cover',
        spacing_cm: 60,
        row_gap_cm: 60,
        crop_family: 'other',
        companion_plants: ['Drumstick'],
        days_to_harvest: 365,
        benefit_tag: 'soil-builder',
        care_tasks: ['Divide pups yearly'],
        succession_week: 1,
      },
      {
        name: 'Lemongrass',
        layer: 'ground_cover',
        spacing_cm: 50,
        row_gap_cm: 60,
        crop_family: 'poaceae',
        companion_plants: ['Tulsi'],
        benefit_tag: 'pest-repel',
        is_companion: true,
        care_tasks: ['Divide clumps yearly', 'Cut back seasonally'],
        succession_week: 1,
      },
    ],
  },
};

export function getGuildTemplate(type: BedType): GuildTemplate {
  return GUILD_TEMPLATES[type];
}
