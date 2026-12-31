/**
 * Organic input recipes for Kanyakumari / Tamil Nadu organic farming.
 *
 * Only Jeevamrutha is spread over land, so only it scales with the farm. The
 * others are made as one batch and diluted, or used on a weight of seed.
 * Sources are in `docs/tamil-nadu-reference-audit.md`.
 */

export interface RecipeIngredient {
  name: string;
  /** For 1 cent of land when the recipe's `basis` is `land`, else for one batch. */
  baseQty: number;
  unit: string;
  notes?: string;
}

export type RecipeId = 'jeevamrutha' | 'beejamrutha' | 'panchagavya' | 'vermiwash';

export interface OrganicInputRecipe {
  id: RecipeId;
  name: string;
  tamilName: string;
  description: string;
  /** `land`: quantities grow with the farm. `batch`: they are given once, as made. */
  basis: 'land' | 'batch';
  /** What one batch makes or treats. Only for `batch` recipes. */
  batchLabel?: string;
  ingredients: RecipeIngredient[];
  preparationSteps: string[];
  whenToApply: string;
  seasonMapping: string[];
  frequencyDays: number;
}

export const ORGANIC_RECIPES: OrganicInputRecipe[] = [
  {
    id: 'jeevamrutha',
    name: 'Jeevamrutha',
    tamilName: 'ஜீவாமிருதம்',
    description:
      'A fermented microbial culture that activates soil biology and provides balanced nutrition.',
    basis: 'land',
    // MANAGE and NITI Aayog, for one acre (100 cents): 10 kg dung, 5-10 L urine,
    // 2 kg jaggery, 2 kg pulse flour, a handful of soil and 200 L water.
    ingredients: [
      { name: 'Desi cow dung', baseQty: 0.1, unit: 'kg', notes: 'Fresh, from local breed' },
      { name: 'Desi cow urine', baseQty: 0.1, unit: 'L' },
      { name: 'Jaggery', baseQty: 0.02, unit: 'kg', notes: 'Or palm jaggery' },
      { name: 'Pulse flour (besan)', baseQty: 0.02, unit: 'kg' },
      {
        name: 'Handful of soil',
        baseQty: 0.005,
        unit: 'kg',
        notes: 'From under a live tree or the field bund. A handful is enough for any size.',
      },
      { name: 'Water', baseQty: 2, unit: 'L' },
    ],
    preparationSteps: [
      'Mix cow dung and cow urine in a large barrel or drum.',
      'Add jaggery and pulse flour, stir well.',
      'Add a handful of soil from under a living tree (contains native microbes).',
      'Add water and stir clockwise for 2–3 minutes.',
      'Cover with a cloth (not airtight) and keep in shade.',
      'Leave it for 48–72 hours, stirring every day. It is then ready.',
      'Give it with the irrigation water or pour it on moist soil: 200 L an acre, which is 2 L a cent.',
    ],
    whenToApply: 'Apply to soil around plant roots in the evening. Avoid midday application.',
    seasonMapping: ['summer', 'sw_monsoon', 'ne_monsoon', 'cool_dry'],
    frequencyDays: 14,
  },
  {
    id: 'beejamrutha',
    name: 'Beejamrutha',
    tamilName: 'பீஜாமிருதம்',
    description:
      'A seed treatment solution that protects seeds and seedlings from soil-borne diseases.',
    basis: 'batch',
    batchLabel: 'For 10 kg of seed',
    // MANAGE, for 100 kg of seed: 5 kg dung, 5 L urine, 50 g lime, 20 L water.
    ingredients: [
      { name: 'Desi cow dung', baseQty: 0.5, unit: 'kg', notes: 'Tied in a cloth' },
      { name: 'Desi cow urine', baseQty: 0.5, unit: 'L' },
      { name: 'Lime powder', baseQty: 0.005, unit: 'kg', notes: 'About a teaspoon' },
      { name: 'Handful of soil', baseQty: 0.01, unit: 'kg', notes: 'From the field bund' },
      { name: 'Water', baseQty: 2, unit: 'L' },
    ],
    preparationSteps: [
      'Tie the cow dung in a cloth and hang it in the water for 12 hours.',
      'Squeeze the cloth into the water, then add the cow urine, lime and soil. Stir well.',
      'Sprinkle it over the seed and turn the seed by hand until every seed is coated. Do not soak the seed.',
      'Dry the seed in shade, then sow.',
      'For seedlings: dip the roots just before transplanting.',
    ],
    whenToApply: 'Apply before sowing or transplanting. Prepare fresh for each sowing batch.',
    seasonMapping: ['summer', 'sw_monsoon', 'ne_monsoon', 'cool_dry'],
    frequencyDays: 0, // Per-event, not recurring
  },
  {
    id: 'panchagavya',
    name: 'Panchagavya',
    tamilName: 'பஞ்சகவ்யா',
    description:
      'A potent growth promoter made from five cow products. Enhances immunity and fruiting.',
    basis: 'batch',
    batchLabel: 'Makes about 30 L',
    // TNAU Agritech Portal, organic farming: Panchagavya.
    ingredients: [
      { name: 'Desi cow dung', baseQty: 7, unit: 'kg' },
      { name: 'Cow ghee', baseQty: 1, unit: 'kg' },
      { name: 'Desi cow urine', baseQty: 10, unit: 'L' },
      { name: 'Water', baseQty: 10, unit: 'L' },
      { name: 'Cow milk', baseQty: 3, unit: 'L' },
      { name: 'Cow curd', baseQty: 2, unit: 'L' },
      { name: 'Tender coconut water', baseQty: 3, unit: 'L' },
      { name: 'Jaggery', baseQty: 3, unit: 'kg' },
      { name: 'Ripe banana', baseQty: 12, unit: 'fruits', notes: 'Poovan, mashed' },
    ],
    preparationSteps: [
      'Day 1: Mix the cow dung and ghee in a wide-mouthed container. Stir morning and evening for 3 days.',
      'Day 4: Add the cow urine and water. Stir morning and evening for 15 days.',
      'Day 19: Add the milk, curd, tender coconut water, jaggery and banana.',
      'Stir twice a day. It is ready 30 days after you started.',
      'Keep it in shade, covered with a wire mesh or cloth so flies cannot lay eggs in it.',
      'Dilute to 3% for spraying: 30 mL in each litre of water.',
    ],
    whenToApply:
      'Foliar spray early morning or evening. Soil drench anytime. Apply every 15 days during active growth.',
    seasonMapping: ['summer', 'sw_monsoon', 'ne_monsoon', 'cool_dry'],
    frequencyDays: 15,
  },
  {
    id: 'vermiwash',
    name: 'Vermiwash',
    tamilName: 'மண்புழு கரைசல்',
    description:
      'The liquid that drains from a drum of working earthworms. It carries nutrients and growth hormones.',
    basis: 'batch',
    batchLabel: 'One 200 L drum',
    // Crop Production Guide, Horticulture Crops 2020: Vermiwash.
    ingredients: [
      { name: 'Drum with a tap at the bottom', baseQty: 1, unit: 'drum', notes: 'Kept in shade' },
      { name: 'Gravel', baseQty: 5, unit: 'cm deep', notes: 'Bottom layer, for drainage' },
      { name: 'Coarse sand', baseQty: 5, unit: 'cm deep', notes: 'On the gravel' },
      {
        name: 'Week-old cow dung or soft kitchen waste',
        baseQty: 35,
        unit: 'cm deep',
        notes: '30–40 cm will do',
      },
      { name: 'Red earthworms', baseQty: 250, unit: 'worms', notes: '200–300 will do' },
    ],
    preparationSteps: [
      'Stand the drum in shade. Lay the gravel, then the coarse sand.',
      'Fill in the week-old dung or soft kitchen waste, and let the worms into it.',
      'Keep it moist for 30 days while the worms work.',
      'Hang a pot with a pin-hole over the drum so water drips in slowly.',
      'After 2–3 days, collect the brown liquid from the tap.',
      'Dilute 1 part to 5 parts water before spraying the leaves.',
      'Change the waste once it has all turned to compost.',
    ],
    whenToApply:
      'Spray fortnightly on the leaves during the vegetative growth phase, morning or evening.',
    seasonMapping: ['summer', 'cool_dry', 'ne_monsoon'],
    frequencyDays: 14,
  },
];

/**
 * Look up a recipe by its ID.
 */
export function getRecipeById(id: string | undefined): OrganicInputRecipe | undefined {
  if (!id) return undefined;
  return ORGANIC_RECIPES.find((r) => r.id === id);
}
