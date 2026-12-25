import type { DiseaseEntry } from '@/types/database.types';

export const FUNGAL_DISEASES_2: DiseaseEntry[] = [
  {
    // TNAU organic package, coconut: agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
    id: 'bud_rot',
    name: 'Bud Rot',
    tamilName: 'குருத்து அழுகல்',
    scientificName: 'Phytophthora palmivora',
    category: 'fungal',
    emoji: '🍄',
    identification:
      'The spear leaf turns pale, breaks at its base and hangs down, or comes off with a gentle pull. The crown rots to a slimy mass with a foul smell.',
    damageDescription:
      'Kills the growing point, and with it the tree, unless it is treated early. Young trees suffer most, in cool, wet monsoon weather.',
    organicPrevention: [
      'Spray the crown with 1% Bordeaux mixture before the monsoon',
      'Control rhinoceros beetle, whose wounds let the rot in',
      'Keep the garden drained and do not crowd the trees',
    ],
    organicTreatments: [
      {
        name: 'Remove infected tissue',
        method: 'manual',
        effort: 'advanced',
        howToApply:
          'Cut out all rotten tissue from the crown until only firm white tissue is left. Cover the cut with Bordeaux paste. For 1 litre of paste: dissolve 100 g of copper sulphate in 500 ml of water and 100 g of quicklime in another 500 ml, then mix the two.',
        frequency: 'Once, as soon as the spear leaf withers',
        timing: 'In dry weather',
        safetyNotes:
          'Burn everything you cut out. Wear gloves and clean the knife. If the bud itself has rotted through, the tree cannot be saved.',
      },
      {
        name: 'Bordeaux mixture on the crown',
        method: 'spray',
        effort: 'moderate',
        howToApply:
          'Spray the spear leaves and crown of the sick tree and of all trees around it. For 10 litres of 1% mixture: dissolve 100 g of copper sulphate in 5 litres of water and 100 g of quicklime in another 5 litres, then pour both together while stirring.',
        frequency: 'Before the monsoon, and again when a tree nearby falls sick',
        timing: 'On a dry day, so that it can dry on the leaf',
        safetyNotes:
          'Use plastic or clay vessels, never iron. Use it the same day, and wear gloves. Dwarf coconut trees are sensitive to copper, so test one leaf first.',
      },
      {
        name: 'Pseudomonas crown drench',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 20 g of Pseudomonas fluorescens powder in each litre of water and pour it into the crown.',
        frequency: 'At the first sign of a pale spear leaf',
        timing: 'In the evening',
        safetyNotes: 'Do not use it together with a copper spray, as copper kills it.',
      },
      {
        name: 'Improve drainage',
        method: 'cultural',
        effort: 'moderate',
        howToApply:
          'Clear the drains around the basin so that water does not stand at the foot of the tree.',
        frequency: 'Before the monsoon, and after each heavy rain',
        timing: 'May',
        safetyNotes: 'Do not cut the main roots while digging.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'high', ne_monsoon: 'high' },
    plantsAffected: ['Coconut'],
  },
  {
    id: 'early_blight',
    name: 'Early Blight',
    tamilName: 'ஆரம்ப கருகல்',
    scientificName: 'Alternaria solani',
    category: 'fungal',
    emoji: '🍂',
    identification:
      'Dark brown spots with concentric rings (target-board pattern) on older leaves. Starts from lower leaves.',
    damageDescription:
      'Progressive defoliation from bottom up. Reduces fruit size and yield. Common in stressed plants.',
    organicPrevention: [
      'Mulch to prevent soil splash',
      'Adequate spacing for air circulation',
      'Avoid overhead irrigation',
    ],
    organicTreatments: [
      {
        name: 'Copper-based fungicide',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 3 g copper hydroxide or copper oxychloride per litre water. Spray on all plant surfaces starting with lower leaves where disease initiates. Coat both leaf surfaces.',
        frequency: 'Every 7–10 days from first symptom appearance',
        timing: 'Morning or evening',
        safetyNotes:
          'Pre-harvest interval: 7 days. Copper is protective — early application stops disease progression. Wear gloves.',
      },
      {
        name: 'Neem oil spray',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 3 ml neem oil + 1 ml liquid soap per litre water. Spray on both leaf surfaces.',
        frequency: 'Every 5–7 days, alternating with copper spray',
        timing: 'Evening or early morning',
        safetyNotes:
          'Pre-harvest interval: 24 hours. Alternating neem and copper reduces copper accumulation in soil while maintaining disease control.',
      },
      {
        name: 'Remove infected leaves',
        method: 'manual',
        effort: 'easy',
        howToApply:
          'Remove all leaves showing target-board spots, beginning with the lowest branches. Bag and burn all removed material.',
        frequency: 'Weekly throughout the growing season',
        timing: 'Any time',
        safetyNotes:
          'Do not compost infected material — Alternaria spores survive in soil on plant debris. Early removal significantly reduces the inoculum load for the current and next season.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'moderate', ne_monsoon: 'moderate' },
    plantsAffected: ['Tomato'],
  },
  {
    id: 'late_blight',
    name: 'Late Blight',
    tamilName: 'பிற்கால கருகல்',
    scientificName: 'Phytophthora infestans',
    category: 'fungal',
    emoji: '🍂',
    identification:
      'Water-soaked dark green/brown lesions on leaves, spreading rapidly. White mold on leaf undersides in humid conditions.',
    damageDescription:
      'Can destroy entire crop within days in cool wet weather. Affects leaves, stems and fruits. Devastating to tomato and potato.',
    organicPrevention: [
      'Use resistant varieties',
      'Avoid overhead irrigation',
      'Increase spacing for air flow',
    ],
    organicTreatments: [
      {
        name: 'Copper-based fungicide',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 4 g copper oxychloride per litre water. Spray preventively before symptoms appear, or at first sign of water-soaked lesions. Cover all plant surfaces thoroughly.',
        frequency: 'Every 5–7 days during cool wet weather (NE Monsoon and Cool Dry season)',
        timing:
          'Morning — Late Blight spreads at night in humid conditions; morning application provides daytime protection',
        safetyNotes:
          'URGENT — Late Blight can destroy an entire crop in 5–7 days. Act immediately at first symptoms. Pre-harvest interval: 7 days. Alert neighbouring farmers.',
      },
      {
        name: 'Remove and burn infected leaves',
        method: 'manual',
        effort: 'easy',
        howToApply:
          'Remove all leaves and stems showing water-soaked dark lesions. Bag removed material immediately — do not leave it in the field or on paths. Burn all removed material that day.',
        frequency: 'Daily removal during active infection',
        timing: 'Act immediately — every hour of delay increases infection spread',
        safetyNotes:
          'Do NOT compost — Phytophthora spores are extremely persistent and can spread to neighbouring gardens. Late Blight spreads via wind-carried sporangia — alert neighbours to protect their crops.',
      },
      {
        name: 'Improve air circulation',
        method: 'cultural',
        effort: 'easy',
        howToApply:
          'Stake and tie tomato plants to create an open, upright canopy. Remove all side suckers. Keep lower leaves off the soil surface. Use drip irrigation instead of overhead watering.',
        frequency: 'Ongoing weekly maintenance throughout the growing season',
        timing: 'Throughout crop season — begin at transplanting',
        safetyNotes:
          'Cool, wet, humid conditions are ideal for Late Blight — improving air circulation is the most important long-term preventive structural measure.',
      },
    ],
    seasonalRisk: { ne_monsoon: 'high', cool_dry: 'moderate' },
    plantsAffected: ['Tomato'],
  },
  {
    id: 'phomopsis_blight',
    name: 'Phomopsis Blight',
    tamilName: 'போமாப்சிஸ் கருகல்',
    category: 'fungal',
    emoji: '🍂',
    identification:
      'Circular pale brown spots on leaves and fruit. Fruit rot starts at blossom end. Pycnidia (tiny dots) visible on lesions.',
    damageDescription:
      'Fruit rot and leaf blight in brinjal. Can cause significant pre- and post-harvest losses.',
    organicPrevention: ['Use healthy seed', 'Remove crop debris after harvest'],
    organicTreatments: [
      {
        name: 'Copper-based fungicide',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 3 g copper oxychloride per litre water. Spray on all plant surfaces including developing fruit, focusing on the blossom end where infection begins.',
        frequency: 'Every 7–10 days during wet season; begin at flowering',
        timing: 'Morning or evening',
        safetyNotes:
          'Pre-harvest interval: 7 days. Start spraying preventively at the flowering stage before fruit set — infection enters through the blossom end.',
      },
      {
        name: 'Remove infected parts',
        method: 'manual',
        effort: 'easy',
        howToApply:
          'Remove spotted leaves and infected fruit showing blossom-end rot. Bag and burn all removed material. Do not leave infected fruit on the plant or on the ground.',
        frequency: 'Weekly throughout the crop season',
        timing: 'Any time',
        safetyNotes:
          'Do not compost infected material. Disinfect pruning tools with dilute bleach between plants.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'moderate', ne_monsoon: 'moderate' },
    plantsAffected: ['Brinjal'],
  },
  {
    id: 'leaf_blight',
    name: 'Leaf Blight',
    tamilName: 'இலைக் கருகல்',
    category: 'fungal',
    emoji: '🍂',
    identification:
      'Large irregular brown lesions starting from leaf tips/margins. Rapid browning and drying of leaf tissue.',
    damageDescription:
      'Large-scale leaf damage that thins the canopy and cuts growth and flowering.',
    organicPrevention: ['Remove and destroy affected leaves', 'Maintain adequate plant nutrition'],
    organicTreatments: [
      {
        name: 'Copper fungicide spray',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 3–4 g copper oxychloride per litre water. Spray on both sides of leaves focusing on tip and marginal lesion areas. Use high-volume sprayer for tree canopy.',
        frequency: 'Every 10–14 days during monsoon season',
        timing: 'Morning or evening',
        safetyNotes:
          'Pre-harvest interval: 7 days. Copper is protective — spray before lesions spread. Thorough coverage of leaf undersides is important.',
      },
      {
        name: 'Remove affected leaves',
        method: 'manual',
        effort: 'easy',
        howToApply:
          'Cut severely affected leaves and shoots and burn them immediately. Avoid dragging them through the healthy canopy.',
        frequency: 'As symptoms appear; do not leave blighted leaves on the plant',
        timing: 'During dry weather when possible',
        safetyNotes:
          'Do not compost blighted leaves — spores survive. Clean pruning tools with dilute bleach solution between plants.',
      },
      {
        name: 'Improve air circulation',
        method: 'cultural',
        effort: 'easy',
        howToApply:
          'Thin the canopy by removing crossing interior branches. Maintain recommended spacing between trees. Remove weeds that trap humidity at the canopy base.',
        frequency: 'Twice per season — before monsoon and after monsoon',
        timing: 'During dry weather before monsoon onset',
        safetyNotes:
          'Dense, humid canopies create persistent leaf wetness — the primary condition for Leaf Blight spread. Open canopy management is essential in high-rainfall areas.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'moderate', ne_monsoon: 'moderate' },
    plantsAffected: ['Jasmine'],
  },
  {
    // TNAU crop protection: agritech.tnau.ac.in/crop_protection/coconut_diseases_3.html
    id: 'coconut_leaf_blight',
    name: 'Coconut Leaf Blight',
    tamilName: 'தென்னை இலைக் கருகல்',
    scientificName: 'Lasiodiplodia theobromae',
    category: 'fungal',
    emoji: '🍂',
    identification:
      'Leaflets of the outer fronds dry from the tip down and look charred. Nuts get dark, wavy-edged patches that start at the end away from the stalk.',
    damageDescription:
      'Fronds dry early and affected nuts shrink or fall. It can take 10–25% of the yield, and is worst in summer.',
    organicPrevention: [
      'Keep trees watered through summer',
      'Give the full yearly manure with 5 kg neem cake',
    ],
    organicTreatments: [
      {
        name: 'Remove and burn affected fronds',
        method: 'manual',
        effort: 'easy',
        howToApply: 'Cut the badly affected outer fronds and burn them.',
        frequency: 'As they appear',
        timing: 'In dry weather',
        safetyNotes:
          'Leave a 120 cm stalk on any frond that is still green, to keep red palm weevil out.',
      },
      {
        name: 'Pseudomonas with manure',
        method: 'soil',
        effort: 'moderate',
        howToApply:
          'Mix 200 g of Pseudomonas fluorescens with 50 kg of farmyard manure and 5 kg of neem cake, and spread it in the basin.',
        frequency: 'Once a year',
        timing: 'When the soil is moist',
        safetyNotes: 'Keep copper out of the basin, as it kills this helpful microbe.',
      },
      {
        name: 'Bordeaux mixture on the fronds',
        method: 'spray',
        effort: 'moderate',
        howToApply:
          'Spray both sides of the fronds. For 10 litres of 1% mixture: dissolve 100 g of copper sulphate in 5 litres of water and 100 g of quicklime in another 5 litres, then pour both together while stirring.',
        frequency: 'Twice, 45 days apart',
        timing: 'In summer',
        safetyNotes:
          'Use plastic or clay vessels, never iron. Use it the same day, and wear gloves. Dwarf coconut trees are sensitive to copper, so test one leaf first.',
      },
    ],
    seasonalRisk: { summer: 'high' },
    plantsAffected: ['Coconut'],
  },
  {
    id: 'dieback',
    name: 'Dieback',
    tamilName: 'நுனிக் கருகல்',
    category: 'fungal',
    emoji: '🍄',
    identification:
      'Progressive drying of twigs from tips backward. Dark discolouration of affected branches. Bark peeling.',
    damageDescription:
      'Branch-by-branch death. Reduces canopy and yield. Can kill young trees. Often associated with Colletotrichum.',
    organicPrevention: ['Prune dead wood promptly', 'Maintain balanced nutrition'],
    organicTreatments: [
      {
        name: 'Prune and burn affected branches',
        method: 'manual',
        effort: 'moderate',
        howToApply:
          'Cut affected branch 10–15 cm below the visible dieback margin, cutting back into firm healthy green wood. Burn all removed material immediately.',
        frequency: 'As soon as dieback is noticed; monitor cut ends for further progression',
        timing: 'During dry weather — avoid pruning in rain to prevent fungal entry',
        safetyNotes:
          'Always cut back to healthy wood — cutting within affected tissue allows disease to continue progressing. Disinfect tools between cuts with 1% bleach solution.',
      },
      {
        name: 'Copper fungicide paste on cuts',
        method: 'spray',
        effort: 'moderate',
        howToApply:
          'Make a thick paste of copper oxychloride (100 g in 200 ml water). Paint directly onto all pruning wounds and exposed wood immediately after cutting, using a brush.',
        frequency: 'Apply immediately after each pruning cut — do not delay',
        timing: 'Immediately after cutting, before spores can enter',
        safetyNotes:
          'Every fresh cut is a fungal entry point — never leave pruning wounds unsealed in dieback-prone areas like mango orchards. Wear gloves.',
      },
      {
        name: 'Balanced nutrition',
        method: 'cultural',
        effort: 'easy',
        howToApply:
          'Apply balanced organic fertiliser (compost + neem cake + bone meal or wood ash) to the root zone. Test soil pH — dieback is worsened by acidic soil or potassium deficiency.',
        frequency: 'Once per season at the start of the growing period',
        timing: 'Pre-monsoon or pre-fruiting stage',
        safetyNotes:
          'Stressed, nutrient-deficient plants are far more susceptible to dieback. Adequate potassium improves plant disease resistance.',
      },
    ],
    seasonalRisk: { summer: 'moderate', cool_dry: 'moderate' },
    plantsAffected: ['Chilli', 'Mango', 'Guava'],
  },
  {
    id: 'gummosis',
    name: 'Gummosis',
    tamilName: 'பிசின் நோய்',
    category: 'fungal',
    emoji: '🍄',
    identification:
      'Oozing of gummy sap from bark cracks on trunk and branches. Dark water-soaked bark lesions.',
    damageDescription:
      'Bark cankers girdle branches causing dieback. Gum exudation weakens tree. Common in citrus during wet weather.',
    organicPrevention: ['Avoid trunk injuries', 'Maintain good drainage around base'],
    organicTreatments: [
      {
        name: 'Bordeaux paste on trunk',
        method: 'spray',
        effort: 'moderate',
        howToApply:
          'Scrape away all loose bark and gummy exudate from the lesion using a clean knife. Apply 1% copper sulfate solution to the wound. Then paint a thick layer of Bordeaux paste (100 g copper sulfate + 100 g lime per litre) onto the scraped wound and the surrounding bark.',
        frequency:
          'Apply after scraping; reapply every 2–3 months or after heavy rain removes paste',
        timing: 'During dry weather so paste adheres and dries before rain',
        safetyNotes:
          'Remove and burn all scraped bark material — it harbours fungal spores. Wear gloves — copper sulfate is toxic. Mark treated trees to monitor healing progress.',
      },
      {
        name: 'Improve drainage',
        method: 'cultural',
        effort: 'moderate',
        howToApply:
          'Create a basin around the trunk that slopes away from the stem. Install drainage channels to divert water away from the trunk base after rain. Avoid mounding soil against the trunk.',
        frequency: 'Permanent cultural practice; inspect and clear channels after each monsoon',
        timing: 'Before monsoon season',
        safetyNotes:
          'Water accumulation at trunk base is the primary cause of gummosis in citrus — ensuring dry bark conditions at the trunk base prevents and controls the disease long-term.',
      },
      {
        name: 'Remove infected bark',
        method: 'manual',
        effort: 'moderate',
        howToApply:
          'Use a clean sharp knife to scrape out all soft, discoloured bark within the lesion. Continue scraping until firm, healthy tissue is reached. Disinfect the exposed area with 1% copper sulfate solution. Apply Bordeaux paste immediately.',
        frequency: 'Single debridement; monitor for re-growth of lesion every 2 months',
        timing: 'During dry weather only',
        safetyNotes:
          'Sterilise knife with bleach between trees. Burn all removed bark. If the lesion has girdled more than 50% of the trunk circumference, the tree may not recover fully.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'high', ne_monsoon: 'moderate' },
    plantsAffected: ['Lemon', 'Citrus'],
  },
  {
    id: 'sooty_mold',
    name: 'Sooty Mold',
    tamilName: 'கரிப்பூசணம்',
    category: 'fungal',
    emoji: '🍄',
    identification:
      'Black powdery coating on leaf surfaces. Easily wiped off unlike other leaf diseases. Grows on honeydew from sap-sucking insects.',
    damageDescription:
      'Blocks sunlight reducing photosynthesis. Cosmetic damage to fruits. Indicates underlying sap-sucking pest infestation.',
    organicPrevention: [
      'Control the underlying pest (aphids, mealybugs, scale)',
      'Wash honeydew off leaves periodically',
    ],
    organicTreatments: [
      {
        name: 'Control sap-sucking insects first',
        method: 'cultural',
        effort: 'moderate',
        howToApply:
          'Identify the pest producing honeydew (aphids, mealybugs, scale insects or whiteflies) and apply the relevant organic treatment from the pest reference section. Sooty mold cannot be controlled without first stopping honeydew production.',
        frequency:
          'Treat the underlying pest per pest-specific schedule — all other sooty mold treatments are secondary',
        timing: 'Treat pests first — do not focus on the mold until the pest is under control',
        safetyNotes:
          'Sooty mold is a symptom of a pest infestation, not a primary disease. Treating only the mold without controlling the pest is completely ineffective.',
      },
      {
        name: 'Wash with soapnut water',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Soak 10 soapnut shells in 1 L water overnight, strain. Dilute 1:3. Use a soft cloth or sponge to gently wipe sooty mold off leaves and fruit surfaces.',
        frequency: 'Every 5–7 days until mold clears (only effective once the pest is controlled)',
        timing: 'Morning so leaves dry during the day',
        safetyNotes:
          'Do not scrub aggressively — leaf surface is delicate under the mold. Once the pest producing honeydew is controlled, sooty mold gradually washes off in rain.',
      },
      {
        name: 'Neem oil spray',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 3 ml neem oil + 1 ml liquid soap per litre water. Spray on mold-covered surfaces — neem helps dissolve the mold and simultaneously controls residual pest insects.',
        frequency: 'Every 5–7 days alongside pest control treatments',
        timing: 'Evening or early morning',
        safetyNotes:
          'Pre-harvest interval: 24 hours. Wash fruit before eating. Neem addresses both the mold and the underlying pest in one application.',
      },
    ],
    seasonalRisk: { summer: 'moderate', sw_monsoon: 'moderate' },
    plantsAffected: ['Mango', 'Lemon', 'Coconut'],
  },
  {
    // TNAU organic package, coconut: agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
    id: 'stem_bleeding',
    name: 'Stem Bleeding',
    tamilName: 'சாறு வடிதல் நோய்',
    scientificName: 'Thielaviopsis paradoxa',
    category: 'fungal',
    emoji: '🍄',
    identification:
      'Reddish-brown fluid oozes from cracks in the trunk, mostly near the base, and dries black. The tissue under it is rotten and yellowish.',
    damageDescription:
      'The rot spreads up the trunk. Fronds get smaller, fewer bunches form and nuts fall. It moves fastest from July to November.',
    organicPrevention: [
      'Do not wound the trunk when climbing or harvesting',
      'Water in summer and drain the basin in the monsoon',
    ],
    organicTreatments: [
      {
        name: 'Cut out and apply Bordeaux paste',
        method: 'manual',
        effort: 'moderate',
        howToApply:
          'Chisel out all the affected tissue and paint the wound with Bordeaux paste. For 1 litre of paste: dissolve 100 g of copper sulphate in 500 ml of water and 100 g of quicklime in another 500 ml, then mix the two.',
        frequency: 'Once; check monthly and repeat if it bleeds again',
        timing: 'In dry weather, so the paste can set',
        safetyNotes: 'Burn the chips, because they carry the fungus. Wear gloves.',
      },
      {
        name: 'Neem cake and Trichoderma in the basin',
        method: 'soil',
        effort: 'easy',
        howToApply:
          'Mix 5 kg of neem cake and 50 g of Trichoderma viride with the yearly farmyard manure. Spread it in the basin and cover with soil.',
        frequency: 'Once a year',
        timing: 'When the soil is moist',
        safetyNotes: 'Do not pour copper into the basin at the same time, as it kills Trichoderma.',
      },
      {
        name: 'Avoid trunk injury',
        method: 'cultural',
        effort: 'easy',
        howToApply:
          'Instruct all tree climbers to use soft rope slings or pole-climbing techniques that do not wound the bark. Seal any accidental wounds immediately with Bordeaux paste on the day of injury.',
        frequency: 'Permanent practice — every person handling the tree must follow this protocol',
        timing: 'Any time bark is accidentally damaged',
        safetyNotes:
          'Trunk wounds are the primary and almost exclusive entry point for Thielaviopsis — preventing injuries is more effective than all curative treatments combined.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'high', ne_monsoon: 'moderate' },
    plantsAffected: ['Coconut'],
  },
  {
    // TNAU organic package, coconut: agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
    // CPCRI Bulletin 91: cpcri.gov.in/filemgr/webfs/publication/2_RWD_of_Coconut.pdf
    id: 'leaf_rot',
    name: 'Leaf Rot',
    tamilName: 'இலை அழுகல் நோய்',
    scientificName: 'Colletotrichum gloeosporioides, Exserohilum rostratum',
    category: 'fungal',
    emoji: '🍂',
    identification:
      'Wet brown spots on the spear leaf. When it opens, the rotten parts dry and blow away, leaving a fan shape.',
    damageDescription:
      'Attacks trees that already have root wilt. In bad cases the spear leaf cannot open. The rot also draws red palm weevil.',
    organicPrevention: [
      'Look at the spear leaf of root-wilt trees each month',
      'Spray the crown in January, April–May and September',
    ],
    organicTreatments: [
      {
        name: 'Cut out the rotten parts',
        method: 'manual',
        effort: 'moderate',
        howToApply:
          'Cut away the rotten parts of the spear leaf and of the two leaves next to it. Burn them.',
        frequency: 'As soon as spots are seen',
        timing: 'In dry weather',
        safetyNotes:
          'Cut only the rotten part and leave the healthy leaf. Clean the knife between trees.',
      },
      {
        name: 'Pseudomonas on the spear leaf',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 50 g of Pseudomonas fluorescens powder in 500 ml of water and pour it around the base of the spear leaf.',
        frequency: 'At the first spots',
        timing: 'After cutting out the rot',
        safetyNotes: 'Do not use it together with a copper spray, as copper kills it.',
      },
      {
        name: 'Bordeaux mixture on the crown',
        method: 'spray',
        effort: 'moderate',
        howToApply:
          'Spray the crown and make sure the spear leaf is wetted. For 10 litres of 1% mixture: dissolve 100 g of copper sulphate in 5 litres of water and 100 g of quicklime in another 5 litres, then pour both together while stirring.',
        frequency: 'Three times a year',
        timing: 'January, April–May and September',
        safetyNotes:
          'Use plastic or clay vessels, never iron. Use it the same day, and wear gloves. Dwarf coconut trees are sensitive to copper, so test one leaf first.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'high', ne_monsoon: 'moderate' },
    plantsAffected: ['Coconut'],
  },
  {
    // TNAU organic package, coconut: agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
    id: 'grey_leaf_spot',
    name: 'Grey Leaf Spot',
    scientificName: 'Pestalotia palmarum',
    category: 'fungal',
    emoji: '🍂',
    identification:
      'Yellow specks with a greyish band on the older, outer fronds. They turn greyish white and join into dry patches.',
    damageDescription:
      'Leaflet tips and edges dry and look burnt. It weakens the tree more than it harms the nuts.',
    organicPrevention: [
      'Give the full yearly manure, with wood ash for potash',
      'Cut and burn badly spotted old fronds',
    ],
    organicTreatments: [
      {
        name: 'Remove old spotted fronds',
        method: 'manual',
        effort: 'easy',
        howToApply: 'Cut the badly affected outer fronds and burn them.',
        frequency: 'At each crown cleaning',
        timing: 'In dry weather',
        safetyNotes:
          'Leave a 120 cm stalk on any frond that is still green, to keep red palm weevil out.',
      },
      {
        name: 'Bordeaux mixture on the fronds',
        method: 'spray',
        effort: 'moderate',
        howToApply:
          'Spray both sides of the fronds. For 10 litres of 1% mixture: dissolve 100 g of copper sulphate in 5 litres of water and 100 g of quicklime in another 5 litres, then pour both together while stirring.',
        frequency: 'Once; repeat if new spots appear',
        timing: 'On a dry day',
        safetyNotes:
          'Use plastic or clay vessels, never iron. Use it the same day, and wear gloves. Dwarf coconut trees are sensitive to copper, so test one leaf first.',
      },
    ],
    plantsAffected: ['Coconut'],
  },
  {
    // TNAU organic package, coconut: agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf
    id: 'fruit_rot_mahali',
    name: 'Fruit Rot (Mahali)',
    scientificName: 'Phytophthora palmivora',
    category: 'fungal',
    emoji: '🥥',
    identification:
      'Female flowers and young nuts fall in the rains. Look for sunken, rotting patches near the stalk end of the fallen nuts.',
    damageDescription:
      'The rot goes through the husk into the kernel. Heavy nut loss in long wet spells.',
    organicPrevention: [
      'Spray the bunches with 1% Bordeaux mixture before the monsoon',
      'Collect and destroy fallen nuts',
    ],
    organicTreatments: [
      {
        name: 'Bordeaux mixture on the crown',
        method: 'spray',
        effort: 'moderate',
        howToApply:
          'Spray the crown and the young bunches. For 10 litres of 1% mixture: dissolve 100 g of copper sulphate in 5 litres of water and 100 g of quicklime in another 5 litres, then pour both together while stirring.',
        frequency: 'Once before the monsoon, then once or twice more, 40 days apart',
        timing: 'In a dry spell',
        safetyNotes:
          'Use plastic or clay vessels, never iron. Use it the same day, and wear gloves. Dwarf coconut trees are sensitive to copper, so test one leaf first.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'high' },
    plantsAffected: ['Coconut'],
  },
  {
    id: 'canker',
    name: 'Canker',
    tamilName: 'புண்',
    category: 'fungal',
    emoji: '🍄',
    identification:
      'Sunken dead areas on bark of stems and branches. May crack and expose inner wood. Dark discolouration.',
    damageDescription:
      'Girdles branches causing dieback above the canker. Entry point for secondary infections. Reduces tree vigour.',
    organicPrevention: ['Protect bark from injuries', 'Apply Bordeaux paste to pruning wounds'],
    organicTreatments: [
      {
        name: 'Copper-based spray',
        method: 'spray',
        effort: 'easy',
        howToApply:
          'Mix 3–4 g copper oxychloride per litre water. Spray on all plant surfaces — stem, branches and leaves — as a protective treatment, particularly after pruning operations.',
        frequency: 'Every 10–14 days during monsoon; after every pruning operation',
        timing: 'Morning or evening',
        safetyNotes:
          'Pre-harvest interval: 7 days. Copper protects healthy tissue around existing cankers but cannot cure established cankers. Pruning is more important than spraying.',
      },
      {
        name: 'Remove and burn infected parts',
        method: 'manual',
        effort: 'easy',
        howToApply:
          'Prune branches with visible cankers at least 15 cm below the lowest canker margin, cutting into healthy wood. Seal all wounds immediately with Bordeaux paste. Burn all removed material.',
        frequency: 'On discovery; monitor for new canker development monthly',
        timing: 'During dry weather for wound healing',
        safetyNotes:
          'Disinfect pruning tools between every cut with 1:10 bleach solution — never transfer canker spores to healthy wood. Do not leave pruned material near the tree.',
      },
    ],
    seasonalRisk: { sw_monsoon: 'moderate' },
    plantsAffected: ['Guava', 'Mango'],
  },

];
