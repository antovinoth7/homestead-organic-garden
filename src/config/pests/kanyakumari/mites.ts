import type { PestEntry } from '@/types/database.types';

export const MITE_PESTS: PestEntry[] = [
  // ── Mites ────────────────────────────────────────────────────────────────
  {
    id: 'mites',
    name: 'Mites',
    tamilName: 'சிறு பூச்சி',
    category: 'mites',
    emoji: '🕷️',
    identification:
      'Microscopic arthropods (<1 mm). Cause fine webbing on leaf undersides. Barely visible without magnification.',
    damageDescription:
      'Stippling and bronzing of leaves, fine webbing, leaf drop in severe cases. Thrive in hot dry conditions.',
    organicPrevention: [
      'Maintain humidity around plants',
      'Spray water on leaf undersides regularly',
    ],
    organicTreatments: [
      {
        name: 'Neem oil spray',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 3–5 ml neem oil + 1 ml liquid soap per litre water. Focus spray on leaf undersides where mites colonise. Ensure complete coverage of all webbing.',
        frequency: 'Every 5 days for 3 applications',
        timing: 'Morning or evening; avoid hot afternoon application above 30°C',
        safetyNotes:
          'Pre-harvest interval: 24 hours. Resistance can develop — rotate with sulfur spray after 3 applications.',
      },
      {
        name: 'Sulfur-based spray',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Dilute wettable sulfur powder at 2–3 g per litre of water. Spray leaf undersides thoroughly, ensuring all mite colonies are covered.',
        frequency: 'Every 7 days; maximum 3 consecutive applications',
        timing:
          'Morning only. NEVER apply above 35°C — severe and irreversible leaf burn will result.',
        safetyNotes:
          'Do NOT apply within 2 weeks of any oil-based spray — sulfur combined with oil causes phytotoxicity. Wear gloves and mask as sulfur is an irritant.',
      },
      {
        name: 'Predatory mite release',
        method: 'biocontrol',
        effort: 'advanced',
        howToApply:
          'Order Phytoseiid predatory mites (e.g. Neoseiulus californicus) from biocontrol suppliers. Release 50–100 per plant directly onto infested leaves.',
        frequency: 'Single release; check effectiveness after 2 weeks',
        timing: 'Cooler part of day when humidity is above 60%',
        safetyNotes:
          'No sulfur or acaricide use for 3 weeks before or after release. High temperatures above 35°C reduce predatory mite survival significantly.',
      },
      {
        name: 'Strong water jet',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Use a garden hose with a strong nozzle to blast water forcefully on leaf undersides, dislodging mites and their webbing.',
        frequency: 'Daily for 1 week to disrupt the mite lifecycle',
        timing: 'Morning to allow foliage to dry before evening',
        safetyNotes:
          'Effective as a knockdown treatment — follow up with neem oil. Avoid on young seedlings as strong water pressure can damage tender growth.',
      },
    ],
    seasonalRisk: { summer: 'high', cool_dry: 'moderate' },
    plantsAffected: ['Chilli', 'Brinjal', 'Ladies Finger', 'Papaya', 'Jasmine'],
  },
  {
    id: 'red_spider_mite',
    name: 'Red Spider Mite',
    tamilName: 'சிவப்பு சிலந்தி',
    category: 'mites',
    emoji: '🕷️',
    identification:
      'Tiny reddish mites visible as moving dots under magnification. Dense webbing on leaf undersides.',
    damageDescription:
      'Severe stippling, bronzing and drying of leaves. Can defoliate plants in hot weather. Causes fruit scarring.',
    organicPrevention: [
      'Overhead irrigation to increase humidity',
      'Avoid dusty conditions near plants',
    ],
    organicTreatments: [
      {
        name: 'Wettable sulfur spray',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Dissolve 3 g wettable sulfur per litre water. Spray thoroughly on both leaf surfaces, especially undersides where colonies are densest.',
        frequency: 'Every 7–10 days for 2–3 applications',
        timing: 'Morning only. NEVER spray above 32°C — risk of severe, irreversible leaf burn.',
        safetyNotes:
          'CRITICAL: Do NOT apply within 2 weeks of any oil spray. Do NOT apply above 32°C. Wear gloves, mask and eye protection — sulfur is a respiratory and skin irritant.',
      },
      {
        name: 'Neem oil spray',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 3–5 ml neem oil + 1 ml liquid soap per litre water. Spray all leaf surfaces with particular focus on undersides. Ensure webbing is penetrated.',
        frequency: 'Every 5 days for 3 applications',
        timing: 'Morning or evening',
        safetyNotes:
          'Pre-harvest interval: 24 hours. Rotate with sulfur spray to prevent resistance. Do not apply both simultaneously.',
      },
      {
        name: 'Predatory mite release',
        method: 'biocontrol',
        effort: 'advanced',
        howToApply:
          'Release Phytoseiulus persimilis or Neoseiulus californicus at 50–100 per plant on infested leaves, following supplier instructions.',
        frequency: 'Single release; reassess after 2 weeks',
        timing: 'Cooler part of day, humidity above 60%',
        safetyNotes:
          'No sulfur or acaricide applications for 3 weeks before or after release. High heat (>35°C) kills predatory mites.',
      },
      {
        name: 'Increase humidity',
        method: 'cultural',
        effort: 'easy',
        howToApply:
          'Mist foliage with water twice daily. Overhead irrigation or placing potted plants on trays with water also helps raise local humidity.',
        frequency: 'Twice daily in dry or hot weather',
        timing: 'Morning and late afternoon',
        safetyNotes:
          'Red spider mites thrive in dry conditions — humidity above 60% suppresses populations significantly. Ensure good air circulation to prevent fungal disease alongside misting.',
      },
    ],
    seasonalRisk: { summer: 'high', cool_dry: 'moderate' },
    plantsAffected: ['Tapioca', 'Brinjal', 'Tomato'],
  },
  {
    // TNAU organic package, coconut: agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
    // Neem and garlic recipe: TNAU crop protection, crop_prot_crop_insect_oil_coconut_2.html
    id: 'eriophyid_mite',
    name: 'Eriophyid Mite',
    aliases: ['Coconut Mite'],
    tamilName: 'ஈரீயோஃபைட் சிலந்தி',
    scientificName: 'Aceria guerreronis',
    category: 'mites',
    emoji: '🕷️',
    identification:
      'Mites too small to see, living under the cap of young nuts. The first sign is a pale yellow triangle below the cap on buttons 2–3 months old.',
    damageDescription:
      'The patches turn brown, then the husk cracks into dark scars. Nuts stay small and misshapen, and many buttons fall.',
    organicPrevention: [
      'Collect and destroy all fallen buttons',
      'Give 50 kg farmyard manure and 5 kg neem cake per tree each year',
      'Keep the tree watered through the dry months',
    ],
    organicTreatments: [
      {
        name: 'Neem oil + garlic spray',
        method: 'spray',
        effort: 'moderate',
        howToApply:
          'For 10 litres: crush and strain 200 g of garlic, add 200 ml of neem oil and 50 g of dissolved bar soap, and make up with water. Spray the 2nd to 7th bunches from the top, wetting the cap of each young nut. A hand sprayer needs 500–750 ml per tree.',
        frequency: 'Three rounds a year: March–April, August–September and December–January',
        timing: 'In dry weather; skip bunches that are still being pollinated',
        safetyNotes: 'Use a long lance or a trained climber. Do not mix with sulphur.',
      },
      {
        name: 'Azadirachtin spray',
        method: 'spray',
        effort: 'moderate',
        howToApply:
          'Mix 4–5 ml of Azadirachtin 1% in each litre of water. Spray the 2nd to 7th bunches from the top, wetting the cap of each young nut. A hand sprayer needs 500–750 ml per tree.',
        frequency: 'Three rounds a year: March–April, August–September and December–January',
        timing: 'In the evening; sunlight breaks it down',
        safetyNotes:
          'Check the strength on the label. A 0.03% product is far weaker and needs its own dose.',
      },
      {
        name: 'Wettable sulfur',
        method: 'spray',
        effort: 'moderate',
        howToApply:
          'Mix 4 g of wettable sulphur in each litre of water. Spray the 2nd to 7th bunches from the top, wetting the cap of each young nut. A hand sprayer needs 500–750 ml per tree.',
        frequency: 'Three rounds a year: March–April, August–September and December–January',
        timing: 'In the cool of the morning',
        safetyNotes:
          'Never mix with neem oil or spray within 2 weeks of it, as the two together burn the tree. Wear gloves and a mask.',
      },
      {
        name: 'Neem cake in the basin',
        method: 'soil',
        effort: 'easy',
        howToApply:
          'Spread 5 kg of neem cake per tree in the basin with the farmyard manure, mix it into the topsoil and water.',
        frequency: '5 kg a year, split over the manure rounds',
        timing: 'With each manure round',
        safetyNotes:
          'This makes the tree stronger against mites. It does not replace the sprays when damage is heavy.',
      },
    ],
    seasonalRisk: { summer: 'high', sw_monsoon: 'moderate', ne_monsoon: 'moderate' },
    plantsAffected: ['Coconut'],
  },
];
