import { PlantType } from '@/types/database.types';

import { buildProfileKey } from './profileKey';

// ---------------------------------------------------------------------------
// Pruning Techniques — static, plant-aware tips; user overrides take priority
// ---------------------------------------------------------------------------

export interface PruningInfo {
  tips: string[];
  shapePruning?: { tip: string; months: string };
  flowerPruning?: { tip: string; months: string };
}

const PRUNING_INFO_BY_TYPE: Record<PlantType, PruningInfo> = {
  vegetable: {
    tips: [
      'Remove yellowing lower leaves',
      'Pinch tips to encourage branching',
      'Cut diseased stems at the base',
    ],
  },
  herb: {
    tips: [
      'Harvest from the top, not the base',
      'Cut above a leaf node',
      'Remove flower buds to extend leaf growth',
    ],
  },
  flower: {
    tips: ['Deadhead spent blooms regularly', 'Remove crossing branches for airflow'],
  },
  fruit_tree: {
    tips: ['Thin crowded inner branches', 'Remove dead or crossing wood'],
  },
  timber_tree: {
    tips: [
      'Remove lower side branches early',
      'Prune dead wood only',
      'Avoid topping — prune for clear trunk',
    ],
  },
  coconut_tree: {
    tips: [
      'Remove only dried fronds',
      'If a green frond must go, leave a 120 cm stalk to keep weevils out',
      'Inspect crown for pests during climbing',
    ],
  },
  shrub: {
    tips: ['Remove dead or weak inner branches'],
  },
  spinach: {
    tips: [
      'Harvest leaves regularly to encourage growth',
      'Remove yellow or damaged leaves',
      'Pinch flowering tips to extend leaf harvest',
    ],
  },
};

const PRUNING_INFO_BY_VARIETY: Record<string, PruningInfo> = {
  // Vegetables
  [buildProfileKey('vegetable', 'Tomato')]: {
    tips: [
      'Remove suckers below first flower cluster',
      'Pinch growing tip after 5–6 clusters',
      'Prune lower leaves touching soil',
    ],
    flowerPruning: {
      tip: "Remove late flowers that won't set fruit",
      months: 'When plant is mature',
    },
  },
  [buildProfileKey('vegetable', 'Brinjal')]: {
    tips: [
      'Remove suckers below main fork',
      'Cut off wilting lower leaves',
      'Thin fruits — keep 3–4 per branch',
    ],
    shapePruning: { tip: 'Keep 3–4 main branches from fork', months: 'After 45 days' },
  },
  [buildProfileKey('vegetable', 'Chilli')]: {
    tips: [
      'Pinch growing tip at 6 inches for bushiness',
      'Remove leaves below first fork',
      'Pick ripe fruits to encourage new ones',
    ],
    shapePruning: { tip: 'Pinch top for bushy shape', months: 'When 6 inches tall' },
  },
  [buildProfileKey('vegetable', 'Ladies Finger')]: {
    tips: [
      'Remove lower leaves as plant grows tall',
      'Cut off damaged or pest-affected leaves',
      'No heavy pruning — harvest regularly',
    ],
  },
  // TNAU annual moringa: pinch seedlings "when they are about 75 cm in height",
  // and "cut back the trees at 90 cm from ground level after the harvest is
  // over" for a ratoon crop 4–5 months later. The source dates the cut-back to
  // the end of harvest, not to calendar months, so no months are claimed.
  [buildProfileKey('vegetable', 'Drumstick')]: {
    tips: [
      'Pinch the seedling at about 75 cm to force side branches',
      'Cut back to about 90 cm (3 ft) once the harvest is over',
      'Remove weak inner branches',
    ],
    shapePruning: {
      tip: 'Cut back to 90 cm for a ratoon crop in 4–5 months',
      months: 'After the harvest is over',
    },
  },
  // TNAU Organic POP: "Retain two shoots on each plant in opposite directions
  // and remove excess shoots about 30 days after planting." A one-off, so the
  // profile carries no recurring pruning interval.
  [buildProfileKey('vegetable', 'Tapioca')]: {
    tips: [
      'Keep two shoots per plant, growing in opposite directions',
      'Remove the extra shoots about 30 days after planting',
      'No other pruning — the leaves feed the tubers',
    ],
    shapePruning: { tip: 'Thin to two shoots per plant', months: '30 days after planting' },
  },
  [buildProfileKey('vegetable', 'Bitter Gourd')]: {
    tips: [
      'Pinch lateral shoots to control spread',
      'Remove yellowing leaves from vine base',
      'Train main vine on trellis',
    ],
    flowerPruning: { tip: 'Remove excess male flowers', months: 'During flowering' },
  },
  [buildProfileKey('vegetable', 'Snake Gourd')]: {
    tips: [
      'Train on overhead pandal/trellis',
      'Remove side shoots below 4 ft',
      'Tie hanging fruits with cloth sling if heavy',
    ],
  },
  [buildProfileKey('vegetable', 'Cucumber')]: {
    tips: [
      'Pinch laterals after 2 leaves',
      'Remove lower leaves for airflow',
      'Train main stem on vertical support',
    ],
    flowerPruning: {
      tip: 'Remove early female flowers for stronger vine',
      months: 'First 2 weeks',
    },
  },
  // Cowpea, Lablab and Winged Bean — TNAU Organic POP: "Pruning excessive
  // vegetative growth is advantageous for increased flowering and fruiting",
  // and trail pole/yard-long types "as soon as they start vining".
  [buildProfileKey('vegetable', 'Cowpea')]: {
    tips: [
      'Prune back excess leafy growth — it improves flowering and pod set',
      'Give yard-long types a trellis or pandal as soon as they start vining',
      'Harvest pods young to keep producing',
    ],
  },
  [buildProfileKey('vegetable', 'Lablab Bean')]: {
    tips: [
      'Trail pole types over a pandal, trellis or stakes as they start vining',
      'Prune back excess leafy growth — it improves flowering and pod set',
      'Pick pods young to keep the vine bearing',
    ],
  },
  [buildProfileKey('vegetable', 'Winged Bean')]: {
    tips: [
      'Give the vine a pandal or trellis as soon as it starts vining',
      'Prune back excess leafy growth — it improves flowering and pod set',
      'Pick pods young, before they turn fibrous',
    ],
  },
  [buildProfileKey('vegetable', 'Pumpkin')]: {
    tips: [
      'Pinch vine tips after 3–4 fruits set',
      'Remove small late-forming fruits',
      'Trim dead leaves to prevent fungus',
    ],
    flowerPruning: {
      tip: 'Remove excess male flowers after pollination',
      months: 'During fruiting',
    },
  },
  // TNAU Organic POP: "For bittergourd, snakegourd, littlegourd and ridgegourd,
  // erect pandals when the plants start vining. For cucumber, watermelon,
  // bottlegourd, pumpkin and ashgourd, spread dried twigs on the ground for
  // trailing." These three were on the generic "pinch tips" vegetable default.
  [buildProfileKey('vegetable', 'Ridge Gourd')]: {
    tips: [
      'Erect a pandal when the vines start running and train them onto it',
      'Remove yellowing leaves from the vine base',
      'Cut off damaged or diseased leaves',
    ],
  },
  [buildProfileKey('vegetable', 'Bottle Gourd')]: {
    tips: [
      'Spread dried twigs on the ground for the vine to trail on',
      'Remove yellowing leaves from the vine base',
      'Cut off damaged or diseased leaves',
    ],
  },
  [buildProfileKey('vegetable', 'Ash Gourd')]: {
    tips: [
      'Spread dried twigs on the ground for the vine to trail on',
      'Remove yellowing leaves from the vine base',
      'Cut off damaged or diseased leaves',
    ],
  },
  [buildProfileKey('vegetable', 'Watermelon')]: {
    tips: [
      'Spread dried twigs on the ground for the vine to trail on',
      'Remove yellowing leaves from the vine base',
      'Cut off damaged or diseased leaves',
    ],
  },

  // Tubers. TNAU Organic POP names a growing-season operation for each, and none
  // of them is pinching — the generic tip these inherited.
  [buildProfileKey('vegetable', 'Taro')]: {
    tips: [
      'No pruning — earth up and weed at 30–45 and 60–75 days instead',
      'Smother the leafy tops about a month before harvest to fill the corms',
    ],
  },
  [buildProfileKey('vegetable', 'Sweet Potato')]: {
    tips: [
      'No pruning — the vines feed the tubers',
      'Turn the vines now and then so they do not root and set small tubers at the nodes',
    ],
  },
  [buildProfileKey('vegetable', 'Yam')]: {
    tips: [
      'No pruning — trail the vines instead',
      'Trail onto a coir rope and support within 15 days of sprouting',
      'Keep training side shoots up as they form, so the leaves get sun',
    ],
  },
  [buildProfileKey('vegetable', 'Elephant Yam')]: {
    tips: [
      'No pruning — the single leaf feeds the corm',
      'Keep the pit mulched and weeded; earth up after weeding',
    ],
  },
  [buildProfileKey('vegetable', 'Groundnut')]: {
    tips: [
      'No pruning — earth up about a month after sowing',
      'Once pods start forming (40–45 days), do not disturb the soil',
    ],
  },
  [buildProfileKey('vegetable', 'Cluster Beans')]: {
    tips: ['No pruning — hoe to keep the soil loose around the roots'],
  },

  // Bulb, root, head and grain crops. No TNAU source covers pruning them, and
  // none is pruned: these only replace the generic vegetable default, whose
  // "pinch tips to encourage branching" is wrong for every one of them.
  [buildProfileKey('vegetable', 'Onion')]: {
    tips: ['No pruning — leave the green tops; they feed the bulb'],
  },
  [buildProfileKey('vegetable', 'Shallot')]: {
    tips: ['No pruning — leave the green tops; they feed the bulbs'],
  },
  [buildProfileKey('vegetable', 'Garlic')]: {
    tips: ['No pruning — leave the green tops; they feed the bulb'],
  },
  [buildProfileKey('vegetable', 'Carrot')]: {
    tips: ['No pruning — thin seedlings to their final spacing instead'],
  },
  [buildProfileKey('vegetable', 'Radish')]: {
    tips: ['No pruning — thin seedlings to their final spacing instead'],
  },
  [buildProfileKey('vegetable', 'Beetroot')]: {
    tips: ['No pruning — thin seedlings to their final spacing instead'],
  },
  [buildProfileKey('vegetable', 'Potato')]: {
    tips: ['No pruning — earth up the rows to keep tubers covered'],
  },
  [buildProfileKey('vegetable', 'Cabbage')]: {
    tips: ['No pruning — remove only yellowing outer leaves'],
  },
  [buildProfileKey('vegetable', 'Cauliflower')]: {
    tips: ['No pruning — remove only yellowing outer leaves'],
  },
  [buildProfileKey('vegetable', 'Broccoli')]: {
    tips: ['No pruning — remove only yellowing outer leaves'],
  },
  [buildProfileKey('vegetable', 'Knol Khol')]: {
    tips: ['No pruning — remove only yellowing outer leaves'],
  },
  [buildProfileKey('vegetable', 'Maize')]: {
    tips: ['No pruning — remove only dead or diseased leaves'],
  },
  [buildProfileKey('vegetable', 'Black Gram')]: {
    tips: ['No pruning — a short crop harvested whole'],
  },
  [buildProfileKey('vegetable', 'Lotus Stem')]: {
    tips: ['No pruning — remove only dead or yellowing leaves'],
  },

  // Herbs
  // TNAU curry leaf: "After attaining 1 m height, the terminal bud is cut off to
  // encourage basal branching. In total 5-6 branches are maintained per bush",
  // and leaf is harvested by cutting every 3–4 months. The old "hard prune in
  // Jun–Jul" and monthly pinching had no source.
  [buildProfileKey('herb', 'Curry Leaf')]: {
    tips: [
      'Keep 5–6 main branches per bush',
      'Harvest by cutting leafy shoots every 3–4 months once established',
      'Remove flowers to boost leaf production',
    ],
    shapePruning: {
      tip: 'Cut off the terminal bud to force basal branches',
      months: 'When the bush reaches 1 m',
    },
    flowerPruning: { tip: 'Remove flower clusters to boost leaves', months: 'Apr–May' },
  },
  // TNAU tulsi: cut "at 15 cm from ground level to ensure good regeneration",
  // first at 90 days after planting and then "at every 75 days interval".
  [buildProfileKey('herb', 'Tulsi')]: {
    tips: [
      'Cut the whole plant back to 15 cm above ground to regenerate it',
      'Between cuts, pick the top two pairs of leaves often',
    ],
    shapePruning: { tip: 'Cut back to 15 cm', months: 'Every 75 days, first at 90 days' },
    flowerPruning: { tip: 'Pinch flower spikes weekly', months: 'Year-round' },
  },
  [buildProfileKey('herb', 'Mint')]: {
    tips: ['Cut stems to ground level monthly', 'Thin runners to prevent overcrowding'],
    flowerPruning: { tip: 'Remove flower buds immediately', months: 'Year-round' },
  },
  [buildProfileKey('herb', 'Coriander')]: {
    tips: ['Harvest outer leaves first', 'No heavy pruning — short-lived crop'],
    flowerPruning: { tip: 'Pinch flower stalks to delay bolting', months: 'When bolting starts' },
  },
  [buildProfileKey('herb', 'Basil')]: {
    tips: ['Pinch above 3rd leaf node regularly', 'Harvest from top to keep compact'],
    shapePruning: { tip: 'Pinch top for bushy dome shape', months: 'Every 2 weeks' },
    flowerPruning: { tip: 'Remove all flower spikes', months: 'Year-round' },
  },
  // TNAU Organic POP: "Harvesting is done by cutting the grass 10 cm above
  // ground level", first at about 90 days and then every 40–50 days.
  [buildProfileKey('herb', 'Lemongrass')]: {
    tips: [
      'Cut the grass about 10 cm above ground when harvesting',
      'Cut every 40–50 days once the first harvest (about 90 days) is in',
      'Remove dead outer leaves',
      'Divide clumps every 2 years',
    ],
  },
  // TNAU Organic POP: trashing — "removing senile and dried shoots of plants
  // once in a year with the onset of monsoon", from the second year. Cardamom
  // had fallen to the herb default, whose "remove flower buds to extend leaf
  // growth" would strip the panicles the capsules form on.
  [buildProfileKey('herb', 'Cardamom')]: {
    tips: [
      'Trash senile and dried shoots once a year, from the second year',
      'Heap the trashed leaves between rows to decay, or compost them',
      'Leave the panicles alone — the capsules form on them',
    ],
    shapePruning: {
      tip: 'Trash senile and dried shoots',
      months: 'At the onset of the monsoon',
    },
  },
  // TNAU aloe: leaves are usable from the second year, and "three harvests are
  // taken in a year by removing three to four leaves per plant". The herb
  // default ("cut above a leaf node") does not apply to a rosette.
  [buildProfileKey('herb', 'Aloe Vera')]: {
    tips: [
      'Harvest 3–4 outer leaves per plant, cutting at the base',
      'Take about three harvests a year, from the second year',
      'Remove dead or damaged leaves and offsets crowding the clump',
    ],
  },
  // Ashwagandha is grown for its root, lifted whole by cutting the stem 1–2 cm
  // above ground (TNAU). Nothing is pruned in the growing season.
  [buildProfileKey('herb', 'Ashwagandha')]: {
    tips: ['No pruning — the crop is the root, lifted whole at maturity'],
  },
  [buildProfileKey('herb', 'Turmeric')]: {
    tips: [
      'No pruning — let leaves grow fully',
      'Remove yellowing leaves late in season',
      'Cut foliage after it dies back naturally',
    ],
  },
  [buildProfileKey('herb', 'Ginger')]: {
    tips: [
      'No pruning needed during growth',
      'Remove yellowing stems in late season',
      'Cut back all foliage after harvest',
    ],
  },
  // A pepper vine is trained more than it is cut, and the twice-yearly lopping
  // of the shade standard is what its `pruningFrequencyDays: 180` tracks.
  // De-spiking applies to years 1–2 only, so it carries that qualifier: the
  // generic herb fallback ('Remove flower buds to extend leaf growth') would
  // tell the owner of a bearing vine to destroy the crop.
  [buildProfileKey('herb', 'Black Pepper')]: {
    tips: [
      'Tie runner shoots to the standard every 2–3 weeks',
      'Cut off runner shoots trailing on the ground monthly',
      'Remove dead and diseased laterals after harvest',
    ],
    shapePruning: {
      tip: 'Top the vine at the head of the standard; lop the shade tree',
      months: 'May–Jun & Sep–Oct',
    },
    flowerPruning: {
      tip: 'Remove spikes to build the frame — first two years only',
      months: 'May–Jul, years 1–2 only',
    },
  },

  // Flowers
  [buildProfileKey('flower', 'Rose')]: {
    tips: ['Cut above outward-facing 5-leaf node', 'Remove dead/crossing canes yearly'],
    shapePruning: { tip: 'Shape to open vase form', months: 'Dec–Jan' },
    flowerPruning: { tip: 'Deadhead after each bloom cycle', months: 'Year-round' },
  },
  [buildProfileKey('flower', 'Hibiscus')]: {
    tips: ['Remove inward-growing branches', 'Pinch tips for more blooms'],
    shapePruning: { tip: 'Prune 1/3 of growth for compact shape', months: 'Jan–Feb' },
    flowerPruning: { tip: 'Remove faded flowers to promote new buds', months: 'Year-round' },
  },
  // TNAU Organic POP: "Pruning is essential and is done at a height of 45cm from
  // the ground level during mid December-January." The old Sep–Oct window had
  // no source and fell in the peak flowering season (March–October).
  [buildProfileKey('flower', 'Jasmine')]: {
    tips: [
      'Prune once a year to 45 cm above ground',
      'Remove dead wood and tangles',
      'Trim spent flower clusters after each flush',
    ],
    shapePruning: { tip: 'Prune back to 45 cm from the ground', months: 'Dec–Jan' },
    flowerPruning: { tip: 'Trim spent flower clusters', months: 'After each flush' },
  },
  // TNAU Organic POP: pinching "consists of removing terminal portion of the
  // plant 30-45 days after transplanting".
  [buildProfileKey('flower', 'Marigold')]: {
    tips: [
      'Pinch out the growing tip 30–45 days after transplanting',
      'Remove entire plant after season ends',
    ],
    shapePruning: { tip: 'Pinch out the terminal shoot', months: '30–45 days after transplanting' },
    flowerPruning: { tip: 'Deadhead spent flowers weekly', months: 'During bloom season' },
  },
  [buildProfileKey('flower', 'Crossandra')]: {
    tips: ['Pinch tips for bushy growth'],
    shapePruning: { tip: 'Light trim to maintain shape', months: 'Oct–Nov' },
    flowerPruning: { tip: 'Remove faded flower spikes at base', months: 'Year-round' },
  },
  // TNAU commercial chrysanthemum: a single pinch at about four weeks after
  // planting (the cut-flower guide pinches twice, at three and five weeks).
  // Neither supports the old "three times".
  [buildProfileKey('flower', 'Chrysanthemum')]: {
    tips: ['Remove side buds for large single bloom', 'Cut back after flowering ends'],
    shapePruning: {
      tip: 'Pinch out the growing tip once for bushier plants',
      months: 'About 4 weeks after planting',
    },
    flowerPruning: { tip: 'Disbud side buds for show blooms', months: 'Oct–Nov' },
  },
  // A single-stemmed annual: the flower default ("remove crossing branches") has
  // nothing to act on.
  [buildProfileKey('flower', 'Sunflower')]: {
    tips: ['No pruning — a single-stemmed annual', 'Stake tall plants before the heads get heavy'],
  },

  // Fruit trees
  // TNAU Organic POP: remove rootstock sprouts and low-lying branches; "for
  // internal branches, pruning may be done during August- September, once in
  // three years"; "weak shoots are trimmed to retain two healthy shoots during
  // August- September annually"; "Flowering should not be allowed upto three
  // years." The old Jan–Feb shaping window had no source.
  [buildProfileKey('fruit_tree', 'Mango')]: {
    tips: [
      'Remove rootstock sprouts and low-lying branches',
      'Thin the internal branches once every three years',
      'Remove overlapping, crossing, diseased and dried branches',
      'Remove all flowers for the first three years',
    ],
    shapePruning: {
      tip: 'Trim crowded terminal shoots, keeping two healthy ones',
      months: 'Aug–Sep',
    },
    flowerPruning: { tip: 'Thin excess flower panicles for bigger fruits', months: 'Jan–Mar' },
  },
  [buildProfileKey('fruit_tree', 'Guava')]: {
    tips: ['Remove crossing branches inside canopy', 'Tip-prune for new fruit-bearing shoots'],
    shapePruning: { tip: 'Prune to control height after harvest', months: 'Jun–Jul' },
    flowerPruning: {
      tip: 'Remove Apr–May flowers to target Mrig-bahar (monsoon) crop',
      months: 'Apr–May',
    },
  },
  [buildProfileKey('fruit_tree', 'Papaya')]: {
    tips: [
      'Remove lower dried leaves only',
      'No branch pruning — single trunk',
      'Cut off deformed or excess fruits early',
    ],
    flowerPruning: { tip: 'Thin excess flower/fruit clusters', months: 'Year-round' },
  },
  [buildProfileKey('fruit_tree', 'Banana')]: {
    tips: ['Remove dried outer leaf sheaths', 'Cut off suckers — keep only 1 follower'],
    flowerPruning: { tip: 'Remove male flower bud after last hand opens', months: 'When fruiting' },
  },
  // Citrus — TNAU Organic POP: "a yearly pruning is essential to maintain light
  // and air penetration … maintain the tree height at no more than twice the
  // planting distance in the row."
  [buildProfileKey('fruit_tree', 'Lemon')]: {
    tips: [
      'Remove thorny water sprouts',
      'Thin dense inner canopy for sunlight',
      'Keep the tree no taller than twice the in-row spacing',
    ],
    shapePruning: { tip: 'Shape after main harvest', months: 'Feb–Mar' },
    flowerPruning: { tip: 'Thin excess blooms for larger fruits', months: 'Mar–Apr' },
  },
  [buildProfileKey('fruit_tree', 'Pomegranate')]: {
    tips: [
      'Remove suckers from rootstock',
      'Prune after harvest for new wood',
      'Choose one bahar (flowering season) and remove flowers in other seasons',
    ],
    shapePruning: { tip: 'Train to 3–4 main stems from base', months: 'Jan–Feb' },
    flowerPruning: {
      tip: 'Keep Mrig-bahar (Jun–Jul) or Ambe-bahar (Jan–Feb) flowers; remove the rest',
      months: 'Year-round',
    },
  },
  [buildProfileKey('fruit_tree', 'Jackfruit')]: {
    tips: ['Minimal pruning — remove dead branches', 'Thin fruits if overloaded on trunk'],
    shapePruning: { tip: 'Shape young tree to open canopy', months: 'Jan–Feb' },
  },
  [buildProfileKey('fruit_tree', 'Amla')]: {
    tips: ['Remove dead/crossing branches', 'No heavy pruning — slow to recover'],
    shapePruning: { tip: 'Light shape pruning only', months: 'Jan–Feb' },
  },

  // Coconut
  // TNAU Organic POP, rhinoceros beetle control: "Clean the crown periodically
  // before and after rain" — the twice-yearly cleaning the 180-day task tracks.
  [buildProfileKey('coconut_tree', 'Coconut')]: {
    tips: [
      'Remove only fully dried fronds',
      'If a green frond must go, leave a 120 cm stalk to keep weevils out',
      'Clean the crown before and after the rains',
      'Inspect for rhinoceros beetle during climbing',
    ],
  },

  // Bamboo is a clump grass, not a timber tree: the timber default's "remove
  // lower side branches" and "avoid topping" do not apply. TNAU bamboo: clean
  // dead and malformed culms in February–March; prune in "December and
  // January", mildly in years 2–3 and intensively from year 4; thin from the
  // third year; "culms less than 2 years of age should not be cut" and "at
  // least 6 mature culms are to be retained", cut "15cm above ground level".
  [buildProfileKey('timber_tree', 'Bamboo')]: {
    tips: [
      'Never cut culms under two years old',
      'Keep at least six mature culms in every clump',
      'Cut culms about 15 cm above ground, just above a node',
      'Clear out dead and malformed culms in February–March',
    ],
    shapePruning: {
      tip: 'Thin congested culms — lightly in years 2–3, harder from year 4',
      months: 'Dec–Jan',
    },
  },

  // Shrubs
  [buildProfileKey('shrub', 'Bougainvillea')]: {
    tips: ['Remove green reversions at base'],
    shapePruning: { tip: 'Hard prune for compact form', months: 'Jan–Feb' },
    flowerPruning: { tip: 'Tip-prune new growth for more blooms', months: 'After each flush' },
  },

  // Tamil Nadu medicinals, hedge and temple plants. These are woody, but each
  // is filed under the harvest it is cut for, and neither type-level default
  // then fits: the herb tip ("remove flower buds to extend leaf growth") is
  // wrong for Nithyakalyani, Aavaram and Arali, which are grown for the
  // flowers, and the flower tip is wrong for Maruthani and Nochi, which are
  // stripped for leaf. Arali needs its own tips for a third reason — the
  // generic advice is actively unsafe around its sap, and Castor for a
  // fourth — the herb tip would have the grower pinch off the spikes its
  // seed, and so its pest cake, comes from.
  [buildProfileKey('herb', 'Adathodai')]: {
    tips: ['Cut leafy shoots above a node; the stump reshoots readily'],
    shapePruning: { tip: 'Cut back to knee height to renew a leggy bush', months: 'Jan–Feb' },
  },
  [buildProfileKey('herb', 'Nithyakalyani')]: {
    tips: ['Pinch tips on young plants to stop it going lanky'],
    flowerPruning: { tip: 'Shear spent blooms to limit self-seeding', months: 'Year-round' },
  },
  [buildProfileKey('herb', 'Maruthani')]: {
    tips: ['Harvest by clipping whole leafy shoots, not single leaves'],
    shapePruning: { tip: 'Clip the hedge to shape; it tolerates hard cuts', months: 'Feb–Mar' },
  },
  [buildProfileKey('flower', 'Aavaram')]: {
    tips: ['Pick flowers in the morning as they open', 'Cut back spent flowering wood'],
    shapePruning: { tip: 'Cut back by a third to keep it bushy', months: 'Jan–Feb' },
  },
  [buildProfileKey('herb', 'Nochi')]: {
    tips: ['Cut leafy branches for grain storage and leaf-extract sprays'],
    shapePruning: { tip: 'Coppice hard to keep it a shrub, not a small tree', months: 'Jan–Feb' },
  },
  [buildProfileKey('herb', 'Castor')]: {
    tips: [
      'Cut leafy branches for chop-and-drop and leaf-extract sprays',
      'Leave the flower spikes to set — the seed is what the cake is pressed from',
      'Keep the spiny seed capsules away from children and livestock; the seed is toxic',
    ],
    shapePruning: {
      tip: 'Cut back hard after the seed harvest to force fresh low growth',
      months: 'Jan–Feb',
    },
  },
  [buildProfileKey('herb', 'Thoothuvalai')]: {
    tips: ['Wear gloves — the stems and leaf veins are thorny', 'Trim to keep it on its support'],
    shapePruning: { tip: 'Cut back sprawling growth after the rains', months: 'Jan–Feb' },
  },
  [buildProfileKey('flower', 'Nandiyavattai')]: {
    tips: ['Wear gloves — the cut stems bleed a milky sap that irritates skin'],
    // Was Oct–Nov, the middle of Kanyakumari's NE monsoon, contradicting its own
    // "after the rains". TNAU's shrub rule: those not flowering in winter are
    // "pruned at the end of winter season".
    shapePruning: {
      tip: 'Cut back after the rains; it flowers hard on new wood',
      months: 'Jan–Feb',
    },
  },
  // The `spinach` default would have this pinched back at the first flower
  // bud. Agathi poo is a harvest in its own right, so that tip is dropped.
  [buildProfileKey('spinach', 'Agathi')]: {
    tips: [
      'Strip leafy side shoots for keerai; the stem reshoots from the cut',
      'Leave the flower buds — agathi poo is picked and cooked like the leaves',
    ],
    shapePruning: {
      tip: 'Pollard at shoulder height to keep the leaves and flowers in reach',
      months: 'Jan–Feb',
    },
  },
  [buildProfileKey('flower', 'Arali')]: {
    tips: [
      'Wear gloves and long sleeves — the milky sap irritates skin',
      'Never burn the prunings; the smoke is toxic',
      'Bag the trimmings for disposal rather than composting them',
    ],
    shapePruning: { tip: 'Thin old stems at the base to renew the bush', months: 'Jan–Feb' },
  },
  [buildProfileKey('herb', 'Karpooravalli')]: {
    tips: ['Pick outer leaves and pinch tips to keep the plant compact'],
    flowerPruning: { tip: 'Remove flower spikes to keep the leaves thick', months: 'Year-round' },
  },

  // Tamil Nadu edibles. Written per variety because the type-level defaults are
  // wrong for most of these: the generic herb tip "remove flower buds to extend
  // leaf growth" would cost a spice tree its crop, and "thin crowded inner
  // branches" is meaningless on a palm that has no branches to thin.
  [buildProfileKey('vegetable', 'Ivy Gourd')]: {
    tips: [
      'Train the leaders along the pandal and let laterals hang',
      'Cut back the whole vine to a short framework after the main flush',
      'Clear old woody growth from the pandal so light reaches new shoots',
    ],
    shapePruning: {
      tip: 'Hard-prune to a 1 m framework to force new fruiting wood',
      months: 'Feb–Mar',
    },
  },
  [buildProfileKey('vegetable', 'Turkey Berry')]: {
    tips: [
      'Head the bush back annually to keep berries within reach',
      'Remove old grey wood — berries come on newer shoots',
      'Take out suckers crowding the base',
    ],
    shapePruning: { tip: 'Cut back to knee height after the main crop', months: 'Feb–Mar' },
  },
  [buildProfileKey('herb', 'Mango Ginger')]: {
    tips: [
      'No pruning — the crop is the rhizome, so let the leaves feed it',
      'Remove yellowing leaves only late in the season',
      'Cut the foliage back once it dies down, then lift',
    ],
  },
  [buildProfileKey('vegetable', 'Sesame')]: {
    tips: [
      'No pruning — the crop is a short annual cut whole at maturity',
      'Pinch the tip once at about 30 days if you want more branches',
      'Cut and stook the plants when the lowest capsules yellow, before they shatter',
    ],
  },
  [buildProfileKey('herb', 'Adamant Creeper')]: {
    tips: [
      'Wear gloves — the raw sap irritates skin and mouth',
      'Harvest by cutting tender square tips, not by stripping the vine',
      'Keep the vine off the ground so the nodes do not root everywhere',
    ],
  },
  [buildProfileKey('herb', 'Clove')]: {
    tips: [
      'Prune lightly — a clove tree resents hard cutting',
      'Remove only dead, crossing, or storm-damaged wood',
      'Never remove flower buds: they are the crop',
    ],
    shapePruning: { tip: 'Keep a single clear leader while young', months: 'Jun–Jul' },
  },
  // TNAU cinnamon: coppicing from the second or third year; shoots are cut for
  // bark "once in May and again in November", and "cutting for bark peeling
  // begins as soon as the rains stop". The old Sep–Oct window fell in the run-up
  // to Kanyakumari's NE monsoon.
  [buildProfileKey('herb', 'Cinnamon')]: {
    tips: [
      'Coppice the stool to about 15 cm from the second or third year',
      'Peel bark from straight re-shoots at pencil-to-thumb thickness',
      'Keep four to six shoots per stool and cut the rest out',
    ],
    shapePruning: {
      tip: 'Cut mature shoots for bark as soon as the rains stop',
      months: 'May & Nov',
    },
  },
  [buildProfileKey('fruit_tree', 'Tamarind')]: {
    tips: [
      'Remove dead and crossing wood only — the canopy is the point',
      'Lift the lower branches for clearance beneath',
      'Avoid heavy cuts on an old tree; large wounds rot slowly',
    ],
    shapePruning: { tip: 'Train a clear trunk for the first three years', months: 'Feb–Mar' },
  },
  [buildProfileKey('fruit_tree', 'Jamun')]: {
    tips: [
      'Thin the canopy for airflow after fruiting',
      'Remove water shoots from the trunk and main limbs',
      'Keep the head low enough to pick without climbing',
    ],
    shapePruning: { tip: 'Open the centre once the framework is set', months: 'Aug–Sep' },
  },
  // TNAU Organic POP: train "a single stem up to 0.75-1.00 m from ground level"
  // by removing side shoots from the second year; remove the panicles in years
  // 1–2 ("deblossoming"); in older trees remove "dried or dead wood, criss-cross
  // branches, water shoots etc. … at least once in 2-3 years … during May / June".
  [buildProfileKey('fruit_tree', 'Cashew')]: {
    tips: [
      'Remove rootstock sprouts below the graft joint through the first year',
      'Remove dead wood, criss-cross branches and water shoots',
      'Keep the trunk clear to about a metre',
    ],
    shapePruning: {
      tip: 'Keep a single stem to 0.75–1 m, removing side shoots from the second year',
      months: 'May–Jun',
    },
    flowerPruning: {
      tip: 'Remove flower panicles so the young graft grows',
      months: 'Years 1–2 only',
    },
  },
  [buildProfileKey('fruit_tree', 'Wood Apple')]: {
    tips: [
      'Prune sparingly — growth is slow and wounds close slowly',
      'Watch for spines when working in the canopy',
      'Remove dead and rubbing wood only',
    ],
  },
  [buildProfileKey('fruit_tree', 'Indian Jujube')]: {
    tips: [
      'Cut back hard each year — fruit comes on the current season’s growth',
      'Leave a short framework of main limbs after the cutback',
      'Remove suckers from the rootstock of a grafted tree',
    ],
    shapePruning: { tip: 'Cut back to a low framework once the crop is off', months: 'Apr–May' },
  },
  [buildProfileKey('fruit_tree', 'Palm Tree')]: {
    tips: [
      'Remove only fully dried fronds — never cut green ones',
      'Never top a palm: the single growing point does not regrow',
      'Leave the crown alone entirely during tapping season',
    ],
  },
  // TNAU Organic POP (pineapple ratoon): "chopping the side leaves of the mother
  // plant … The suckers retained should be limited to one or two per mother
  // plant. Excess suckers if any should be removed." No branches to thin, so
  // the fruit-tree default did not apply.
  [buildProfileKey('fruit_tree', 'Pineapple')]: {
    tips: [
      'After harvest, chop the side leaves of the mother plant',
      'Keep one or two suckers per mother plant for the ratoon crop',
      'Remove the excess suckers, then earth up',
    ],
  },
  // TNAU Organic POP: keep one tier at a convenient height by nipping the fan
  // branches and letting one chupon grow on; then "further vertical growth is
  // arrested through periodical removal of chupons".
  [buildProfileKey('fruit_tree', 'Cocoa')]: {
    tips: [
      'Keep a single tier of fan branches just above head height',
      'Remove new upright shoots (chupons) regularly to stop it growing taller',
      'Shape fan-shoot plants slowly — drastic early pruning checks growth',
    ],
  },
  [buildProfileKey('fruit_tree', 'Sweet Lime')]: {
    tips: [
      'Remove thorny water shoots and any growth below the graft union',
      'Open the centre so light reaches the inner fruit',
      'Cut out dead twigs after each harvest',
    ],
    shapePruning: { tip: 'Keep an open vase of three or four limbs', months: 'Feb–Mar' },
  },
};

/**
 * Get pruning info for a plant.
 * Priority: user override → variety-specific static → type-level static.
 */
export function getPruningTechniques(
  plantType: PlantType,
  plantVariety?: string,
  userOverride?: {
    pruningTips?: string[];
    shapePruningTip?: string;
    shapePruningMonths?: string;
    flowerPruningTip?: string;
    flowerPruningMonths?: string;
  }
): PruningInfo {
  // If user has any pruning overrides, build PruningInfo from them
  if (userOverride) {
    const hasTips = userOverride.pruningTips && userOverride.pruningTips.length > 0;
    const hasShape = userOverride.shapePruningTip;
    const hasFlower = userOverride.flowerPruningTip;

    if (hasTips || hasShape || hasFlower) {
      const info: PruningInfo = {
        tips: userOverride.pruningTips ?? [],
      };
      if (userOverride.shapePruningTip) {
        info.shapePruning = {
          tip: userOverride.shapePruningTip,
          months: userOverride.shapePruningMonths ?? '',
        };
      }
      if (userOverride.flowerPruningTip) {
        info.flowerPruning = {
          tip: userOverride.flowerPruningTip,
          months: userOverride.flowerPruningMonths ?? '',
        };
      }
      return info;
    }
  }

  // Fall back to static data
  if (plantVariety) {
    const key = buildProfileKey(plantType, plantVariety);
    if (PRUNING_INFO_BY_VARIETY[key]) {
      return PRUNING_INFO_BY_VARIETY[key];
    }
  }
  return PRUNING_INFO_BY_TYPE[plantType] || { tips: [] };
}

/**
 * Get static pruning defaults (ignores user overrides).
 * Used to pre-fill the editing form in the catalog screen.
 */
export function getStaticPruningDefaults(plantType: PlantType, plantVariety?: string): PruningInfo {
  if (plantVariety) {
    const key = buildProfileKey(plantType, plantVariety);
    if (PRUNING_INFO_BY_VARIETY[key]) {
      return PRUNING_INFO_BY_VARIETY[key];
    }
  }
  return PRUNING_INFO_BY_TYPE[plantType] || { tips: [] };
}
