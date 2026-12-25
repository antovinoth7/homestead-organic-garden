import type { PestEntry } from '@/types/database.types';

export const BEETLE_WEEVIL_PESTS: PestEntry[] = [
  // ── Beetles & Weevils ────────────────────────────────────────────────────
  {
    // TNAU organic package, coconut: agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
    // Trap servicing: CPCRI Bulletin 91, cpcri.gov.in/filemgr/webfs/publication/2_RWD_of_Coconut.pdf
    id: 'red_palm_weevil',
    name: 'Red Palm Weevil',
    tamilName: 'சிவப்பு கூன் வண்டு',
    scientificName: 'Rhynchophorus ferrugineus',
    category: 'beetles_weevils',
    emoji: '🪲',
    identification:
      'Large reddish-brown beetle with a long snout (30–40 mm). Look for trunk holes oozing thick brown fluid and chewed fibre, a wilting central shoot, and a gnawing sound inside the trunk.',
    damageDescription:
      'Grubs tunnel through the trunk and eat the soft tissue. A tree can look healthy until the damage is severe, and many die. The most destructive coconut pest.',
    organicPrevention: [
      'Never cut steps in the trunk or wound it',
      'If a green frond must be cut, leave a 120 cm stalk',
      'Control rhinoceros beetle and leaf rot, which open the tree to weevils',
    ],
    organicTreatments: [
      {
        name: 'Pheromone traps',
        method: 'trap',
        effort: 'moderate',
        howToApply:
          'Hang one bucket trap with a ferrugineol lure for every 1–2 hectares. Add 1 litre of water, 100 g of pineapple or sugarcane pieces and 2 g of yeast as food bait.',
        frequency: 'Empty the trap and renew the food bait every 6 days',
        timing: 'Year-round',
        safetyNotes:
          'Do not hang traps among young coconut trees or beside banana, because they draw weevils in. One trap covers several small plots, so share it with neighbours. Kill every weevil caught.',
      },
      {
        name: 'Sand and neem seed powder in leaf axils',
        method: 'manual',
        effort: 'easy',
        howToApply:
          'Mix 2 parts of sand with 1 part of neem seed powder and fill the top three leaf axils.',
        frequency: 'Once in three months',
        timing: 'Before the rains, and again after them',
        safetyNotes: 'This keeps weevils out. It does not kill grubs already inside the trunk.',
      },
      {
        name: 'Close holes and wounds in the trunk',
        method: 'manual',
        effort: 'moderate',
        howToApply:
          'Fill old holes and wounds in the trunk with cement so beetles cannot lay eggs in them.',
        frequency: 'As soon as you see a hole or a wound',
        timing: 'In dry weather',
        safetyNotes:
          'Fresh brown fluid or chewed fibre means grubs are still inside. Get help from the agriculture office before you close such a hole.',
      },
      {
        name: 'Remove and burn trees that are lost',
        method: 'manual',
        effort: 'advanced',
        howToApply:
          'When the crown has wilted or toppled, cut the tree down, split the trunk and burn it.',
        frequency: 'As soon as the crown collapses',
        timing: 'Any time; do not wait',
        safetyNotes:
          'Grubs left in a dead trunk become the next beetles. Have a trained person fell the tree.',
      },
      {
        name: 'Entomopathogenic nematodes',
        method: 'biocontrol',
        effort: 'advanced',
        howToApply:
          'Apply Steinernema or Heterorhabditis nematodes at 5 million nematodes per litre. Pour into the weevil’s bore holes or drench into crown base and root zone at dusk.',
        frequency: 'Two applications 2 weeks apart',
        timing:
          'Evening — nematodes are UV-sensitive and die in direct sunlight. Apply when temperature is below 30°C.',
        safetyNotes:
          'Keep nematode sachets refrigerated (4–8°C) until use. Apply immediately after dilution — viability drops rapidly. Use rainwater or settled water — chlorinated tap water kills nematodes.',
      },
      {
        name: 'Clean crown regularly',
        method: 'manual',
        effort: 'moderate',
        howToApply: 'Remove dry fronds, old flower bunches and debris from the crown.',
        frequency: 'Before the rains and again after them',
        timing: 'In dry weather',
        safetyNotes: 'Leave no fresh wounds. Weevils are drawn to the smell of cut coconut tissue.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'high', ne_monsoon: 'high', summer: 'moderate' },
    plantsAffected: ['Coconut'],
  },
  {
    // TNAU organic package, coconut: agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
    // Peak months and manure heap dose: TNAU crop protection, crop_prot_crop_insect_oil_coconut_1.html
    id: 'rhinoceros_beetle',
    name: 'Rhinoceros Beetle',
    tamilName: 'காண்டாமிருக வண்டு',
    scientificName: 'Oryctes rhinoceros',
    category: 'beetles_weevils',
    emoji: '🪲',
    identification:
      'Large black beetle (30–50 mm) with a horn on its head. Opened fronds show triangular or V-shaped cuts, and chewed fibre sticks out of the crown.',
    damageDescription:
      'Bores into the unopened fronds and flower bunches at night. Most active from June to September. The wounds let in red palm weevil and bud rot.',
    organicPrevention: [
      'Clear dead trees, rotting logs and old manure heaps, where it breeds',
      'Fill the top leaf axils with neem cake and sand twice a year',
    ],
    organicTreatments: [
      {
        name: 'Neem cake and sand in leaf axils',
        method: 'manual',
        effort: 'easy',
        howToApply:
          'Mix 250 g of neem cake with an equal amount of sand and fill the innermost 2–3 leaf axils. Or use 250 g of sand with 100 g of neem seed powder.',
        frequency: 'Twice a year',
        timing: 'April–May before the monsoon, and September–October after it',
        safetyNotes:
          'Climb or reach the crown safely. On young trees you can do this from the ground.',
      },
      {
        name: 'Hook out adults from crown',
        method: 'manual',
        effort: 'moderate',
        howToApply:
          'Push a long metal hook into the bore hole in the crown and pull the beetle out. Kill it.',
        frequency: 'Check the crown weekly from June to September',
        timing: 'By day, when the beetle rests inside the hole',
        safetyNotes:
          'Do not damage the spear leaf. Fill the leaf axils with neem cake and sand afterwards.',
      },
      {
        name: 'Rhinolure pheromone trap',
        method: 'trap',
        effort: 'moderate',
        howToApply: 'Hang one bucket trap with a Rhinolure lure for every 2 hectares.',
        frequency: 'Empty it every week; change the lure when the packet says so',
        timing: 'Year-round; most useful from June to September',
        safetyNotes:
          'One trap covers several small plots, so share it with neighbours. Kill every beetle caught.',
      },
      {
        name: 'Metarhizium anisopliae (fungal biocontrol)',
        method: 'biocontrol',
        effort: 'advanced',
        howToApply:
          'Mix 250 ml of Metarhizium culture with 750 ml of water and spray it into each cubic metre of manure heap.',
        frequency: 'Once for every new manure heap',
        timing: 'In the evening, on a moist heap',
        safetyNotes:
          'Do not mix with fungicide. The fungus kills the grubs slowly, over some weeks.',
      },
      {
        name: 'Treat manure pits',
        method: 'soil',
        effort: 'easy',
        howToApply:
          'Dust the pit walls with lime powder and plaster them with cow dung. Mix in peruvalam (Clerodendrum) plants, 1 part to 10 parts of cow dung.',
        frequency: 'Each time you fill the pit',
        timing: 'While filling the pit',
        safetyNotes:
          'Turn the manure and kill any fat white grubs you find. They are the young of this beetle.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'high', ne_monsoon: 'moderate' },
    plantsAffected: ['Coconut'],
  },
  {
    // TNAU organic package, coconut: agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
    id: 'white_grub',
    name: 'White Grub',
    tamilName: 'சாம்பல் நிற வண்டு',
    scientificName: 'Leucopholis coneophora',
    category: 'beetles_weevils',
    emoji: '🪲',
    identification:
      'Fat white C-shaped grubs in the soil around the roots. The adults are brown beetles that fly at dusk when the monsoon starts. Common in sandy soil.',
    damageDescription:
      'Grubs eat the roots. The tree turns pale yellow, flowers late, drops young nuts and yields much less.',
    organicPrevention: [
      'Dig or plough the basin with the pre-monsoon showers to bring grubs up',
      'Check the soil when a tree turns pale for no clear reason',
    ],
    organicTreatments: [
      {
        name: 'Collect adult beetles',
        method: 'manual',
        effort: 'easy',
        howToApply: 'Shake beetles off nearby neem and other trees and drop them into soapy water.',
        frequency: 'Every evening while they are flying',
        timing: 'Evenings, from the first monsoon showers',
        safetyNotes: 'Each female killed now means fewer grubs in the soil later.',
      },
      {
        name: 'Dig or plough the soil',
        method: 'cultural',
        effort: 'moderate',
        howToApply:
          'Dig or plough the infested soil and leave the grubs in the open for birds and hens.',
        frequency: 'Once a year',
        timing: 'With the pre-monsoon showers',
        safetyNotes: 'Go shallow near the trunk so you do not cut the main roots.',
      },
      {
        name: 'Light trap',
        method: 'trap',
        effort: 'easy',
        howToApply: 'Hang a light over a tub of soapy water. One trap is enough for a hectare.',
        frequency: 'Nightly while beetles are flying',
        timing: 'After the first monsoon showers',
        safetyNotes:
          'Switch it off once the beetles stop coming, as it also draws harmless insects.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'high' },
    plantsAffected: ['Coconut'],
  },
  {
    id: 'epilachna_beetle',
    name: 'Epilachna Beetle',
    tamilName: 'எபிலாக்னா வண்டு',
    category: 'beetles_weevils',
    emoji: '🪲',
    identification:
      'Yellowish-brown ladybird-like beetle (6–8 mm) with dark spots. Both adults and grubs feed on leaves.',
    damageDescription:
      'Scrapes leaf surface leaving only veins (skeletonisation). Grubs are more damaging than adults. Major pest of brinjal.',
    organicPrevention: ['Handpick adults and egg masses', 'Remove alternate weed hosts'],
    organicTreatments: [
      {
        name: 'Neem oil spray',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 3 ml neem oil + 1 ml liquid soap per litre water. Spray on both leaf surfaces covering all feeding areas. Ensure egg masses on leaf undersides are also contacted.',
        frequency: 'Every 5–7 days for 3–4 applications',
        timing: 'Morning or evening',
        safetyNotes:
          'Also spray yellow egg clusters visible on leaf undersides. Pre-harvest interval: 24 hours.',
      },
      {
        name: 'Handpicking',
        method: 'manual',
        effort: 'easy',
        howToApply:
          'Inspect plants in early morning. Collect adults, grubs and yellow egg clusters from both leaf surfaces. Drop into a bucket of soapy water.',
        frequency: 'Daily until infestation is controlled',
        timing: 'Early morning when beetles are less active and easier to collect',
        safetyNotes:
          'Wear gloves. Check leaf undersides carefully — eggs are bright yellow and laid in neat clusters. Remove egg masses before they hatch.',
      },
      {
        name: 'Bt spray',
        method: 'spray',
        effort: 'easy',
        howToApply: 'Mix 2 g Bt kurstaki per litre water. Spray both leaf surfaces thoroughly.',
        frequency: 'Every 7 days',
        timing: 'Evening',
        safetyNotes:
          'Bt is effective only on larvae (grubs), not adult beetles — combine with handpicking of adults for complete control.',
      },
    ],
    seasonalRisk: { summer: 'moderate', sw_monsoon: 'moderate' },
    plantsAffected: ['Brinjal', 'Bitter gourd'],
  },
  {
    id: 'rhizome_weevil',
    name: 'Rhizome Weevil',
    tamilName: 'கிழங்கு வண்டு',
    category: 'beetles_weevils',
    emoji: '🪲',
    identification:
      'Dark brown weevil (10–15 mm). Larvae feed inside banana rhizome. Wilting and yellowing of outer leaves.',
    damageDescription:
      'Larvae tunnel through rhizome destroying root system. Causes toppling, reduced bunch size. Spreads through infested suckers.',
    organicPrevention: [
      'Use healthy pest-free suckers for planting',
      'Pare and treat rhizome before planting',
    ],
    organicTreatments: [
      {
        name: 'Trap with pseudostems',
        method: 'trap',
        effort: 'moderate',
        howToApply:
          'Cut fresh pseudostem sections (50 cm long) lengthwise to expose the moist interior. Place flat-side-down on soil near plants as attractant traps. Collect and destroy all weevils found underneath every 3 days.',
        frequency: 'Replace trap pieces every 7–10 days; inspect every 3 days',
        timing: 'Place traps at planting time and maintain throughout the growing season',
        safetyNotes:
          'Trap pieces MUST be removed and replaced regularly — neglected pseudostem traps become breeding sites rather than traps.',
      },
      {
        name: 'Neem cake in soil',
        method: 'soil',
        effort: 'easy',
        howToApply:
          'Mix 250 g neem cake per planting hole at establishment. For established plants, broadcast 1 kg per m² in the root zone and incorporate into the top 10 cm of soil.',
        frequency: 'At planting and every 3 months thereafter',
        timing:
          'Apply before planting or during regular soil amendment; water thoroughly after application',
        safetyNotes:
          'Neem cake is also an organic nitrogen source — it improves soil fertility while suppressing pests.',
      },
      {
        name: 'Beauveria bassiana',
        method: 'biocontrol',
        effort: 'advanced',
        howToApply:
          'Mix Beauveria bassiana WP at 5 g per litre water. Drench soil around the rhizome zone, applying 500 ml per plant.',
        frequency: 'Twice per season — at planting and again 3 months later',
        timing: 'Evening or early morning in humid conditions for best fungal spore establishment',
        safetyNotes:
          'Do NOT apply in direct sunlight — UV radiation kills spores. Do NOT mix with fungicides. Keep product refrigerated until use. Results take 1–3 weeks as fungus must infect and kill weevils.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'moderate', ne_monsoon: 'moderate' },
    plantsAffected: ['Banana'],
  },

];
