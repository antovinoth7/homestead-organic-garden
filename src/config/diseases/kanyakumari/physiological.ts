import type { DiseaseEntry } from '@/types/database.types';

export const PHYSIOLOGICAL_DISEASES: DiseaseEntry[] = [
  // ── Physiological ────────────────────────────────────────────────────────
  {
    // TNAU organic package, coconut: agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
    // Borax dose: TNAU, horti_pcrops_coconut_phy_dis_major.html
    id: 'nut_fall',
    name: 'Nut Fall',
    tamilName: 'தேங்காய் உதிர்வு',
    category: 'physiological',
    emoji: '🥥',
    identification:
      'Buttons, tender nuts or half-grown nuts drop early. Some button fall is normal, because a tree cannot carry every nut it sets.',
    damageDescription:
      'Direct loss of yield. Causes include dry soil, standing water, poor manuring, low boron or potash, poor pollination, eriophyid mite, coreid bug and fruit rot.',
    organicPrevention: [
      'Never let the basin dry out in summer or stand in water in the rains',
      'Give the full yearly manure with 5 kg wood ash',
      'Pick up fallen nuts and look for the cause under the cap',
    ],
    organicTreatments: [
      {
        name: 'Find the cause first',
        method: 'manual',
        effort: 'easy',
        howToApply:
          'Look at the fallen nuts. A pale or brown triangle below the cap means mites, gum and cracks mean coreid bug, a rotten stalk end means fruit rot, and a gnawed hole means rats.',
        frequency: 'Each time you see more nuts fall than usual',
        timing: 'Any time',
        safetyNotes: 'If the nuts have no marks, check watering, drainage and manure.',
      },
      {
        name: 'Steady water and drainage',
        method: 'cultural',
        effort: 'easy',
        howToApply:
          'Water the basin at the usual interval through the dry months and mulch it. Open the drains before the rains.',
        frequency: 'All through the dry season',
        timing: 'Start before the soil dries out',
        safetyNotes: 'Once you start summer watering, keep it up. A sudden stop makes nuts fall.',
      },
      {
        name: 'Yearly manure',
        method: 'soil',
        effort: 'moderate',
        howToApply:
          'Give each bearing tree 50 kg of farmyard manure and 5 kg of wood ash a year, spread in the basin and covered with soil.',
        frequency: 'In 2 splits if rainfed or 3–4 if irrigated',
        timing: 'When the soil is moist',
        safetyNotes:
          'Wood ash supplies potash. Do not mix it with fresh manure, as nitrogen is lost.',
      },
      {
        name: 'Borax in the basin',
        method: 'soil',
        effort: 'easy',
        howToApply:
          'Mix 50 g of borax with sand or manure, spread it in the basin of a bearing tree and water.',
        frequency: 'Once a year, only if boron is low',
        timing: 'When the soil is moist',
        safetyNotes:
          'Too much boron harms the tree. Signs of low boron are crinkled or hooked leaflets and fronds that fail to open.',
      },
      {
        name: 'Pest control for mites',
        method: 'cultural',
        effort: 'moderate',
        howToApply:
          'If the marks show mites, follow the Eriophyid Mite entry in the Pests section.',
        frequency: 'Three rounds a year',
        timing: 'March–April, August–September and December–January',
        safetyNotes:
          'Use either neem oil or sulphur. Never mix them or spray one within 2 weeks of the other.',
      },
    ],
    seasonalRisk: { summer: 'high' },
    plantsAffected: ['Coconut'],
  },
];
