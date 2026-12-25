/**
 * Coconut nutrient deficiencies: how each one looks, and what corrects it
 * without synthetic fertiliser.
 *
 * Symptoms: TNAU, "Physiological disorders, coconut" (major and minor pages)
 *   https://agritech.tnau.ac.in/horticulture/horti_pcrops_coconut_phy_dis_major.html
 *   https://agritech.tnau.ac.in/horticulture/horti_pcrops_coconut_phy_dis_minor.html
 * Amounts: TNAU organic package of practices, coconut
 *   https://agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
 * Zinc and iron amounts: TNAU expert system, coconut nutrient management
 *   https://agritech.tnau.ac.in/expert_system/coconut/coconut/coconut_nutrient_management.html
 *
 * TNAU's pages disagree on borax, from 30-50 g every two years up to 500 g a
 * year. The figure here is the 50 g its protection schedule gives a bearing
 * palm, because too much boron damages the palm. See
 * `docs/tamil-nadu-reference-audit.md`.
 */

export interface CoconutNutrientDeficiency {
  nutrient: string;
  /** Where to look first: the oldest or the newest leaves. */
  symptoms: string[];
  organicCorrection: string[];
  urgency: 'low' | 'medium' | 'high';
}

export const COCONUT_NUTRIENT_DEFICIENCIES: readonly CoconutNutrientDeficiency[] = [
  {
    nutrient: 'Boron (B)',
    urgency: 'high',
    symptoms: [
      'Newest leaves have sharply bent, hook-shaped tips or a zigzag edge',
      'The spear leaf fails to open; in bad cases several stand unopened',
      'Flower bunches and young nuts turn brown and die',
    ],
    organicCorrection: [
      'Bearing tree: 50 g borax in the basin, once a year',
      'Younger trees need less: 5–10 g in the first year, 15–20 g in years 2 and 3',
      'Do not give more without a soil test, as too much boron harms the tree',
    ],
  },
  {
    nutrient: 'Potassium (K)',
    urgency: 'high',
    symptoms: [
      'Oldest leaves show it first, then younger ones',
      'See-through yellow or orange spots on the leaflets',
      'Leaflet edges turn yellow, then the tips dry and curl',
    ],
    organicCorrection: [
      'Wood ash: 5 kg a year in the basin for a grown tree',
      'Give it with the farmyard manure, in the same rounds',
    ],
  },
  {
    nutrient: 'Magnesium (Mg)',
    urgency: 'medium',
    symptoms: [
      'Oldest leaves show it first',
      'Broad yellow bands along the leaflet edges, with the centre still green',
      'In bad cases the tips die and the old leaves turn bronze and dry',
    ],
    organicCorrection: [
      'Dolomite: 1 kg per tree in April–May',
      'No dolomite? Give 1 kg lime in April–May and 500 g magnesium sulphate in August–September',
    ],
  },
  {
    nutrient: 'Nitrogen (N)',
    urgency: 'medium',
    symptoms: [
      'Oldest leaves turn evenly yellow, from the tip towards the base',
      'The yellowing moves up to younger leaves',
      'In bad cases growth stops and leaves fall',
    ],
    organicCorrection: [
      'Give the full yearly manure: 50 kg farmyard manure for a grown tree',
      'Sow cowpea or sunn hemp in the basin in April–May and turn it in during August–September',
    ],
  },
  {
    nutrient: 'Iron (Fe)',
    urgency: 'low',
    symptoms: [
      'New leaves turn yellow between the veins',
      'Later the tips die and leaves stay small',
      'Common in waterlogged soil and where the tree was planted too deep',
    ],
    organicCorrection: [
      'Drain standing water from the basin first',
      'Iron sulphate: 250–500 g per tree, once a year',
    ],
  },
  {
    nutrient: 'Zinc (Zn)',
    urgency: 'low',
    symptoms: [
      'Leaves grow to only about half their normal size',
      'Leaflets are yellow, narrow and short',
      'Flowering is late and buttons drop',
    ],
    organicCorrection: [
      'Zinc sulphate: 75 g per tree mixed with 10 kg farmyard manure, before the rains',
    ],
  },
];
