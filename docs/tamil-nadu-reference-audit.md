# Tamil Nadu pest, disease, and organic-input audit

**Audit date:** 3 August 2026  
**Geographic scope:** Tamil Nadu, with the current risk calendar specifically tuned to the
Kanyakumari/high-rainfall zone.

## Executive result

The reference is a useful **first-response garden guide**, not an exhaustive crop-protection
manual. It currently contains 36 pest entries, 36 disease/disorder entries, and 12 organic
inputs. Application-label cross-checking against the 146 rows in the default plant catalog
finds at least one pest reference for 118 rows (80.8%) and at least one disease reference for
83 rows (56.8%). These figures are measured from `getPlantReferenceCoverage()`; the previously
recorded 145/114/87 had gone stale against the catalog. A broad label such as `Vegetables` counts
as coverage; therefore these figures measure discoverability, not proof that every listed treatment
is suitable for every cultivar.

The application audit is implemented in `referencePlantCoverage.ts`. It recognises deliberate
groups (`Vegetables`, `Fruit trees`, `Coconut`, `Flower crops`, and `Timber trees`), and separately
allows reviewed regional hosts that are not selectable catalog plants. Unknown labels now fail a
test rather than silently drifting away from the plant catalog.

## Corrections made

1. Panama wilt and Thanjavur wilt were moved from bacterial to fungal diseases. Their own causal
   organism fields identify *Fusarium oxysporum* f. sp. *cubense* and *Ganoderma lucidum*.
2. Citrus greening was moved from viral to bacterial; the entry identifies *Candidatus
   Liberibacter asiaticus*.
3. Coconut root wilt and brinjal little leaf were separated into a phytoplasma category instead
   of presenting phytoplasmas as bacteria or viruses.
4. Pongamia's Tamil label was corrected from `ஊமத்தை` (Datura) to `புங்க எண்ணெய்`.
5. Neem oil and 5% neem-seed-kernel extract are no longer presented as the same concentration.
   The guide now gives 3–5 mL/L for neem oil, distinguishes 5% kernel extract, removes the
   absolute “non-toxic” claim, and adds label, pollinator, scorch, and patch-test precautions.
6. Elemental sulphur no longer recommends a blanket 500 kg–2 t/ha range or blueberries for this
   Tamil Nadu catalog. Its soil application is explicitly conditional on a soil-test-calculated
   requirement.
7. Farmyard manure no longer lists poultry waste as a defining ingredient or treats four to six
   weeks as universal proof of maturity. Beejamrutha no longer tells users to soak every seed
   overnight.
8. Placeholder spinach rows such as `Hybrid Leafy`, `Local Green`, and the inappropriate
   frost-oriented `Winter Spinach` were replaced with actual warm-humid and Tamil leafy crops:
   Malabar spinach, water spinach, amaranth greens, ponnanganni, manathakkali, mustard greens,
   and vallarai. Palak remains, but is explicitly described as a short cool-season crop.
9. Turnip, knol khol, green peas, lablab bean, winged bean, sword bean, watermelon, and muskmelon
   were added with Tamil names, useful cultivars, and Kanyakumari season or drainage cautions.
10. Coconut choices now name Chowghat dwarf cultivars, West Coast and other tall cultivars, and
    the VHC 1–3 Tamil Nadu hybrids. King coconut remains available but is clearly identified as
    less standard locally than Tamil Nadu-released material.

## Important remaining gaps

### Plant coverage

The largest uncovered areas are herbs/spices, medicinal plants, ornamentals, and several fruit
trees. Examples include coriander, mint, curry leaf, tulsi, basil, black pepper, cardamom,
brahmi, ashwagandha, aloe vera, rose, marigold, pomegranate, jackfruit, arecanut, cocoa, and
nutmeg. These should be filled crop by crop; assigning a generic disease to all of them merely
to reach 100% would be unsafe.

High-priority Tamil Nadu additions for a later, source-backed content pass include:

- fall armyworm and maize stem borer;
- cucurbit fruit fly, pumpkin beetles, and downy mildew by host crop;
- onion thrips and purple blotch;
- turmeric/ginger shoot borer, rhizome scale, and soft rot;
- black pepper pollu beetle (*Longitarsus nigripennis*), top shoot borer, scale and root
  mealybug; quick wilt/foot rot (*Phytophthora capsici*), slow decline, and anthracnose;
- banana scarring beetle and burrowing nematode;
- arecanut spindle bug, fruit rot/mahali, and yellow leaf disease;
- groundnut leaf miner, tikka leaf spots, rust, and bud-necrosis disease;
- jasmine budworm/blossom midge and phyllody; and
- papaya damping-off/foot rot and powdery mildew.

These are a prioritisation list, **not yet application advice**. Each new record still needs a
current host, life-stage, season, formulation, legal-label, pre-harvest, and beneficial-organism
review.

### Organic inputs

The 12 inputs cover basic composts, fermented preparations, pH amendments, and two botanical
products, but they do not cover the major biological-control toolkit. Candidate additions are
neem cake, *Trichoderma* spp., *Pseudomonas fluorescens*, *Bacillus thuringiensis*, NPV products,
entomopathogenic fungi, phosphate-solubilising and nitrogen-fixing inoculants, green manures,
wood ash (with pH cautions), and crop-specific oil-cake guidance.

“Organic” must not be treated as synonymous with harmless. Product registration and label
directions, certification-standard acceptance, personal protection, re-entry/pre-harvest
intervals, pollinator timing, water-body protection, and patch testing remain product-specific.

## Black Pepper profile correction — 6 September 2026

This is a catalog-profile correction, not a treatment-reference change; no pest, disease, or
organic-input record was added. The `herb:Black Pepper` entry in
`plantCareDefaults/overrides/herbsSpices.ts` was checked field by field:

- `daysToHarvest` was the 180–270 day spike-to-ripe-berry window, but the field means
  planting-to-first-crop, so the app promised a first harvest ~225 days after planting. A vine
  bears from year 3 and stabilises around year 7; corrected to 1095–1460 days, with
  `yearsToFirstHarvest: 3` and `growthStageDurations` widened to match.
- `spacingCm` 200 → 270 (standards go in at 2.7 m × 2.7 m); `plantingDepthCm` 3 → 15 (vines are
  established from 2–3 node rooted cuttings with two nodes buried, not surface-sown).
- `soilType` `potting_mix` → `red_laterite`; `waterloggingTolerance: 'low'` added, since quick
  wilt follows water standing at the collar through the southwest monsoon.
- `wateringFrequencyDays` (2) and `feedingIntensity` (`medium`) were left alone: both are
  defensible for a young home-garden vine and both change generated task cadence, so they need
  their own review rather than a correction pass.
- Confirmed correct and unchanged: *Piper nigrum*/Piperaceae, `கருமிளகு`, `partial_sun`,
  pH 5.5–6.5, `droughtTolerance: 'low'`, 2–10 m height, `pruningFrequencyDays: 180`, and the
  Panniyur 1 / Karimunda cultivars.

Separately, the plant had no `PRUNING_INFO_BY_VARIETY` entry and inherited the generic herb
tips, including *“Remove flower buds to extend leaf growth”* — right only for a vine's first
two years, and crop-destroying advice on a bearing vine. It now carries pepper-specific
guidance: tying in runner shoots, removing ground-trailing runners, topping at the head of the
standard, the twice-yearly lopping the 180-day cadence tracks, and de-spiking qualified to
years 1–2.

**Still open:** black pepper remains absent from every pest and disease registry (see the
high-priority list above). Nothing in this pass changes that.

## Shrub category review — 6 September 2026

Prompted by a reference-image gap: five catalog rows had no bundled photo, and four of them were
shrubs. The cause was tooling, not staging — `getKnownPlantNames()` returned the keys of
`PLANT_EMOJI_MAP` (97 names) rather than the catalog (137), so a plant nobody gave an emoji got
neither a generated prompt nor a usable image slot. It now reads `PLANT_VARIETIES_BY_TYPE`, and
`referenceAssets.test.ts` fails if a catalog plant ever loses its reference-image name again.

Reviewing the shrub category against what a Kanyakumari homestead actually keeps found it stocked
almost entirely with ornamentals.

### Corrections

- **`shrub:Coleus` scientific name** was *Plectranthus amboinicus* — that is Karpooravalli /
  Omavalli, the thick-leaved kitchen medicinal, not the ornamental the row's own description
  ("shade-tolerant shrub used as living mulch") describes. Corrected to *Plectranthus
  scutellarioides*; Karpooravalli was added as its own entry.
- **Lantana** (*Lantana camara*) is a declared invasive weed in India and is actively cleared by
  the forest department; its foliage and unripe berries are toxic to livestock. The entry
  previously read as an unqualified recommendation ("thrives on neglect"). Kept — removing it
  would strand stored user profiles — but the catalog and care descriptions now say to contain it
  in a pot or clipped hedge, deadhead before the berries ripen, and keep it away from bunds and
  scrub.
- **Gardenia** wants acidic, humus-rich soil and shelter; it is not a Tamil Nadu open-ground
  hedge. Both descriptions now frame it as a sheltered container plant.
- **Ixora's Tamil name** differed between its two category rows — `இட்லிப்பூ` under `shrub`,
  `வெட்சி` under `flower`. Both now read `வெட்சி`. Hibiscus, Jasmine and Crossandra are also
  dual-listed and were checked; those three already agreed.

### Additions

Eight Tamil Nadu homestead shrubs, each with Tamil name, cultivars where they are meaningful, a
full care profile in `plantCareDefaults/overrides/tamilNaduShrubs.ts`, and pruning guidance:

| Name | Tamil | Species | Why it belongs |
| --- | --- | --- | --- |
| Adathodai | ஆடாதொடை | *Justicia adhatoda* | Cough medicinal; also cut as green-leaf manure |
| Nithyakalyani | நித்தியகல்யாணி | *Catharanthus roseus* | Year-round bloom on poor soil |
| Maruthani | மருதாணி | *Lawsonia inermis* | Henna; the standard boundary hedge |
| Aavaram | ஆவாரம் | *Senna auriculata* | Aavarampoo; nitrogen-fixing, holds bunds |
| Nochi | நொச்சி | *Vitex negundo* | Grain-storage and leaf-extract pest repellent |
| Thoothuvalai | தூதுவளை | *Solanum trilobatum* | Kitchen-doorway cough remedy |
| Arali | அரளி | *Nerium oleander* | Temple flower; `petToxicity: true`, sap and smoke warnings |
| Karpooravalli | கற்பூரவல்லி | *Plectranthus amboinicus* | Ubiquitous kitchen-door medicinal |

`daysToHarvest` on each is planting-to-first-usable-harvest, not season length — the distinction
the Black Pepper correction above turned on. Shrubs take the midpoint rule, so a season-length
figure here would promise a first cutting far too early.

Pruning was written per variety rather than left on the type-level default ("remove dead or weak
inner branches"), which is useless for a shrub cut for leaf and unsafe for Arali, whose sap
irritates skin and whose burning trimmings are toxic. This is the same failure mode as the generic
herb tip *"Remove flower buds to extend leaf growth"* on a bearing pepper vine.

Alias coverage was extended at the same time. **Betel Leaf had no aliases at all** — "Vetrilai"
existed only as a variety string, so a user typing the romanised name found nothing and was
offered a duplicate entry instead. Added `vetrilai`/`vettrilai`/`betel vine`/`paan`, the
Arecanut set (`pakku`, `betel nut`, `supari`), `sembaruthi`, `kanakambaram`, `malli`/`mullai`,
and romanised names for all eight new shrubs.

**Still open:** none of the eight has any pest or disease reference entry, and neither did the
three shrubs added in the earlier `newShrubs.ts` pass. Consistent with the position stated above,
no generic treatment was assigned to them to raise the coverage figure. *Costus igneus* (Insulin
Plant) is a herb-category candidate, not a shrub, and was deliberately left for a later pass.

## Category relevance pass — shrub, herb and flower — 6 September 2026

A follow-up to the section above, prompted by browsing the Shrub tab: it held plants that are not
shrubs, and plants with no Tamil Nadu connection. Two rules came out of it and now decide where a
plant is filed.

**Habit does not decide the category; use does.** `herb` already held Curry Leaf (described in
its own row as a "tree"), Black Pepper (a "vine"), Ashwagandha (a "shrub") and Brahmi (a
"creeper"). A plant harvested for its leaves is a herb whatever its woodiness, and `shrub` is
for woody perennials grown for the plant itself — hedges, boundaries and companions.

**A transliterated Tamil name is a reliable tell.** Where the "Tamil name" is only the English
word respelled — `கொல்லியஸ்` Coleus, `டேலியா` Dahlia, `ஆர்க்கிட்` Orchid, `ரோஸ்மேரி`
Rosemary, `தைம்` Thyme, `ஓரிகானோ` Oregano — nobody here calls the plant that, because it is
not grown here.

### Moved from shrub to herb

Adathodai, Nithyakalyani, Thoothuvalai and Karpooravalli. Karpooravalli (30–100 cm) is a succulent
herb and Thoothuvalai a scrambling climber; neither is a shrub on any reading. All four are
harvested for leaves or flowers. They had not shipped — they were added in the same uncommitted
change — so no migration was needed.

### Removed

| Plant | Category | Reason |
| --- | --- | --- |
| Lantana | shrub | A declared invasive weed in India, cleared by the forest department, toxic to livestock. The previous pass added a caution, but a caution on a "plant this" row is still a recommendation. |
| Gardenia | shrub | Exotic; wants acidic humus-rich soil and shelter. Its own profile (pH 5.0–6.0, "Mar–Sep") was already out of step with the rest of the catalog. |
| Coleus | shrub | Ornamental *Plectranthus scutellarioides*; exotic, 30–80 cm so not a shrub either. See the Koorka note below. |
| Parsley, Rosemary, Thyme, Oregano, Sage | herb | Mediterranean; none survives a Kanyakumari summer on the plains. |
| Dahlia, Orchid | flower | Hill-station and commercial-glasshouse crops, not homestead plants. |

**Basil and Dill were kept.** Both carry Tamil names in genuine use — `திருநீற்றுப்பச்சிலை` and
`சதகுப்பை`, and sathakuppai keerai is a Tamil Nadu crop — which is exactly what the five removed
herbs lack.

Removed plants keep their bundled reference photos, which move to
`EXTRA_REFERENCE_PLANT_NAMES` so the image map does not orphan them.

### De-duplication: Hibiscus, Ixora, Jasmine, Crossandra

Each existed as a row under **both** `flower` and `shrub`, with separate care profiles that had
already drifted — Ixora carried `வெட்சி` on one side and `இட்லிப்பூ` on the other. `flower`
wins: those rows came first, the reference images and alias targets already resolve there, and all
four are grown for their blooms.

These have shipped, so **migration 008** (`recategorise_shrub_flowers`, `LATEST_SCHEMA_VERSION`
7 → 8) re-types existing garden plants from `shrub` to `flower` and moves stored catalog
overrides across. It follows 007's shape but rewrites `plant_type` rather than `plant_variety`,
which 007 never did. Without it, `getPlantNamesForType` would promote each user's stored override
to a "user-added" plant and the duplicate row would survive under Shrub — the exact thing being
removed.

### Existing user plants of removed varieties are left alone

No data migration deletes them. `getPlantCareProfile` degrades to the category default and never
returns null for a valid type, so someone who planted Rosemary keeps the plant, its history and its
tasks; only the care cadence becomes generic. Deleting their records to tidy the catalog would be
the worse trade.

A related bug was fixed in passing: `getHiddenPlantNames` filtered only on `isDeleted`, so a
tombstone could outlive the catalog row it hid and the restore UI would offer to bring back a plant
that no longer exists — `restorePlantProfile` then removed the tombstone and produced nothing. It
now cross-checks the current defaults.

### Guards added

Nothing enforced that `PLANT_VARIETIES_BY_TYPE` — a second copy of the catalog's plant names, and
the one the whole care registry and the reference-image tooling actually read — agreed with
`DEFAULT_PLANT_CATALOG`. A comment added in the previous pass claimed `localSuitability` kept
them 1:1; it did not. Two tests now do:

- every catalog plant appears in `PLANT_VARIETIES_BY_TYPE` for the same category, and
- no `PLANT_CARE_OVERRIDES` key lacks a matching catalog row. An orphan key still lands in the
  registry through `Object.assign`, and `getPlantingCandidates()` enumerates every key — so a
  leftover would have the dashboard suggesting a plant the catalog no longer offers.

### Notes and still open

- ~~**Agathi stays in `shrub` despite being tree-scale**~~ — moved to `spinach` in the pass
  below. The worry that its `DYNAMIC_ACCUMULATORS` entry, `medicinal_guild` membership and two
  `rotationRules` advice strings would have to move with it was unfounded: all three match the
  plant by name, not by category, so none of them needed touching.
- **Koorka (Chinese potato, *Plectranthus rotundifolius*) is absent from the catalog** while
  Coleus carried the description "living mulch in coconut intercrop systems" — which describes
  Koorka, a real Tamil Nadu coconut intercrop, not an ornamental. Worth adding as a vegetable in a
  later pass.
- *Costus igneus* (Insulin Plant) remains a herb-category candidate, still deferred.
- None of the new medicinals has a pest or disease reference entry, unchanged from the section
  above.

## Vegetable category review — 6 September 2026

Prompted by two questions: what separates "Peas" from "Green Peas", and whether lettuce grows here.

### Peas and Green Peas were never two catalog rows

Only **Green Peas** is browsable (`vegetable`, பச்சைப் பட்டாணி, Arkel/Bonneville). "Peas" survived
only as the image filename — `PLANT_IMAGE_ALIASES` mapped `green_peas → peas` — plus leftover
keys from the May project scaffold. Nothing was duplicated in the plant list; one crop answered to
two names in two different layers.

That split was quietly costing something. `PLANT_EMOJI_MAP.Peas` (🫛), `COMPANION_PLANTS.Peas`
and `INCOMPATIBLE_PLANTS.Peas` were **dead code**: the browsable row is called "Green Peas" and
matched none of them, so it showed the generic 🌱 and offered no companion or antagonist advice.
The image is now `green_peas.webp`, the alias is gone, and the companion data is re-keyed onto the
name that exists.

Green Peas also had **no care profile at all**, so it resolved to bare vegetable defaults with no
species, season or harvest window — while item 9 above claims these crops were added "with
Kanyakumari season or drainage cautions". It now carries a *Pisum sativum* profile with the
Oct–Feb window and `heatTolerance: 'low'`.

### Removed as unsuited to Tamil Nadu

| Plant | Reason |
| --- | --- |
| Lettuce | `heatTolerance: 'low'`, germinates at 15–22 °C — unreachable here, where the coolest month sits near 25–27 °C. Bolts before it heads. |
| Strawberry | Same temperature profile, cultivar list reads `'Local Hill'`, and it is a fruit that was filed under vegetable. |
| Squash | *Cucurbita pepo* — climatically fine but not a Tamil homestead crop; named only by transliteration (ஸ்குவாஷ்). |
| Turnip | Cool-season and transliterated (டர்னிப்). **This reverses item 9 above**, which added it in August; the seasonal caution it shipped with is not enough to make it a homestead crop here. |

Both Lettuce and Strawberry are genuinely grown in Tamil Nadu — in the Nilgiris and Kodaikanal.
The catalog is scoped to the Kanyakumari/plains zone, so they do not belong in it.

Removing Turnip also removed its September–October sowing prompt from the Tamil Nadu planting
calendar, and Lettuce and Strawberry had to come out of the Leafy Greens guild template and the
leafy bed's recommended list. Ponnanganni Keerai took Lettuce's ground-cover slot in the guild.

### Two more one-crop-two-rows duplicates

The same fault as the shrub/flower pass, this time across `vegetable` ↔ `spinach`, with identical
cultivar lists on both sides:

| Crop | Kept | Dropped |
| --- | --- | --- |
| *Amaranthus tricolor* | **Amaranthus** (`vegetable`, அரைக்கீரை) | Amaranth Greens (`spinach`) |
| *Basella alba* | **Pasalai Keerai** (`vegetable`, பசளைக்கீரை) | Malabar Spinach (`spinach`, பசலை கீரை — the same name) |

The vegetable rows won because they carry the care profiles; the two spinach rows had none and fell
back to category defaults. The `keerai → amaranthus` alias already pointed at the vegetable row.
Both dropped names stay in `EXTRA_REFERENCE_PLANT_NAMES` so anyone who already planted one keeps
its photo.

### Purslane moved to spinach

பொட்டுக்கீரை is a keerai that sat in `vegetable` while every other keerai was in `spinach`. It
joins migration 008 (renamed `recategorise_plants`, since it now covers two category pairs rather
than shrub→flower alone).

### Pepper no longer shows a Chilli photo

`PLANT_IMAGE_ALIASES` mapped `pepper → chilli`, but Pepper is குடைமிளகாய் (capsicum) and Chilli is
மிளகாய் — different crops, and that map is only for names of the *same* crop. The alias is gone, so
Pepper now needs a bell-pepper photo of its own and appears in the missing-prompt list.

### Still open

- `PLANT_EMOJI_MAP` and `COMPANION_PLANTS` carry keys for plants that were never catalog rows —
  Spinach, Lily, Tulip, Coconut, Elephant Foot Yam — inherited from the May scaffold.
  They are harmless (both maps fall back) but dead. The keys this pass and the last one made dead
  were removed; these predate both and were left alone. (Broccoli was on this list; it became
  a catalog row in migration 018.)
- Companion advice still names things outside the catalog (Roses, Ferns, "Most vegetables"). That
  is deliberate — advice may reference plants the app does not offer.
- **Koorka** (Chinese potato, *Plectranthus rotundifolius*) is still absent, as noted above.

## Keerai moved into a "Greens" category — 6 September 2026

The pass above resolved the Amaranthus/Amaranth Greens and Pasalai Keerai/Malabar Spinach
duplicates by keeping the `vegetable` rows, because those carried the care profiles. That fixed
the duplication but left two keerai filed as vegetables. Both now move to `spinach`, along with
**Fenugreek** — வெந்தயம் is vendhaya keerai, already an alias for it, though it stays a dual-purpose
crop grown for seed as well as leaf.

The category now holds nine rows of which only Palak is actually spinach (*Spinacia oleracea*), so
the tab is relabelled **Greens** in `plantLabels.ts`. That is display-only — the `PlantType` key
stays `spinach`, so nothing stored on a device or in Firestore changes.

Existing garden plants are re-typed by migration 008 (`recategorise_plants`), which now carries
eight names across two category pairs. It is still unreleased, so extending it was correct; had it
shipped, this would have needed a version 9, because `runPendingMigrations` short-circuits on a
cached `schema_version` at or above the latest.

### Two things that would have broken silently

- **`direct()` in `tamilNaduPlantingCalendar.ts` defaults `plantType` to `'vegetable'`.** The two
  Amaranthus rules and the Fenugreek rule relied on that default, so without an explicit
  `{ plantType: 'spinach' }` the Today screen would have kept emitting sow prompts for a
  `vegetable:Amaranthus` pair the catalog no longer has. Only the Palak rule had ever opted out.
- **`NAME_TYPE_ALIASES` in `plantTypeFromName.ts` hardcoded `amaranth: 'vegetable'`.** The Leafy
  Greens guild template row is literally named "Amaranth" (the catalog row is "Amaranthus"), so
  every bed-wizard plant created from that row would have been written with the wrong
  `plant_type` indefinitely.

Amaranthus also carries a second, partial override in `todayRecommendationCrops.ts`. Had only the
base key in `vegetables1.ts` been re-keyed, that correction would have been **silently discarded** —
it has too few fields to satisfy the create branch in `overrides/index.ts`, and there would have
been no key left to correct. Amaranthus would have quietly reverted to `daysToHarvest` 25–40 and
"Year Round" instead of the TNAU 25–30 and February–March / July–August. The orphan-override guard
does not catch this, because the discarded entry never becomes an orphan.

### An improvement that comes free

`TAMIL_NADU_COMMON_PESTS_DISEASES` and `PRUNING_INFO_BY_TYPE` are keyed by plant type, so all
three crops now inherit the greens lists instead of the fruiting-vegetable ones. They lose Fruit
Borer, Thrips, Mealybugs, Bacterial Wilt, Early Blight and Mosaic Virus and gain Flea Beetles,
Downy Mildew and Root Rot; the pruning tips change from "pinch tips to encourage branching" to
"harvest leaves regularly / pinch flowering tips to extend leaf harvest". Fruit borer on a leaf
crop was meaningless and downy mildew is the real amaranth problem, so this is the right list
arriving by the right route. Care cadence is unchanged — `getPlantCareProfile` returns a complete
override outright, so the `spinach` type defaults never apply to these three.

### Watermelon stays in `vegetable`

Asked whether Watermelon belongs under Fruit. Botanically yes, but `fruit_tree` is not a label —
the key carries tree semantics:

- `calculateExpectedHarvestDate` uses `yearsToFirstHarvest × 365` for `fruit_tree` and ignores
  `daysToHarvest`. Neither melon has `yearsToFirstHarvest`, so both would show **no harvest date**.
- `deriveInstanceLifecycle` forces `fruit_tree` → `'permanent'` regardless of the catalog
  lifecycle, so an 80-day annual melon would be recorded as a permanent planting that never
  completes and never clears its bed.

Pineapple and Passion Fruit sit in `fruit_tree` without being trees, but both are perennials
carrying `yearsToFirstHarvest`. The category means *perennial fruit crop*, not *tree*. Annual
cucurbits belong with Pumpkin and Ash Gourd, so Watermelon and Muskmelon stay put.

Both did, however, have **no care profile at all** — the same gap Green Peas had — and now carry
*Citrullus lanatus* and *Cucumis melo* profiles with a January–March window, sandy free-draining
soil and `waterloggingTolerance: 'low'`.

### Still open

- `fruit_tree` would need `calculateExpectedHarvestDate` and `deriveInstanceLifecycle` to respect
  an annual lifecycle before any annual fruit could live there. Not attempted; it changes behaviour
  for every fruit row.
- `transplant()` in the planting calendar does not accept a `plantType` option at all, so a
  transplanted non-vegetable would silently take the `'vegetable'` default. No current rule hits
  this, but the next one might.

## Tamil Nadu edible staples added — 14 September 2026

Prompted by browsing the Vegetable tab: Ivy Gourd (கோவைக்காய்) and Turkey Berry (சுண்டைக்காய்)
were both absent, and checking outward from those two found the same hole across the rest of what
a Kanyakumari homestead eats. The catalog carried Rambutan, Mangosteen and Avocado but not
Tamarind, and 46 vegetables without the perennial gourd that grows on half the pandals in the
district.

Eighteen plants were added. This pass is additive — nothing was removed and no existing row
changed category — apart from one Tamil-name correction the additions forced (below).

### Vegetables

| Name | Tamil | Species | Why it belongs |
| --- | --- | --- | --- |
| Ivy Gourd | கோவைக்காய் | *Coccinia grandis* | Perennial pandal vine; crops for years from a cutting |
| Turkey Berry | சுண்டைக்காய் | *Solanum torvum* | Sundakkai vathal; also the standard brinjal rootstock |
| Chinese Potato | கூர்க்கன் கிழங்கு | *Plectranthus rotundifolius* | Coconut intercrop tuber — see below |
| Sesame | எள்ளு | *Sesamum indicum* | Gingelly oil and ellu urundai; joins the other field-crop rows |

**Chinese Potato closes a gap this document opened twice.** The shrub review flagged it as "worth adding
as a vegetable in a later pass" after finding that `shrub:Coleus` carried the description "living
mulch in coconut intercrop systems" — which describes koorka, not an ornamental *Plectranthus
scutellarioides*. The category relevance pass then repeated it under "Notes and still open", and
the vegetable review repeated it again. It is now in the catalog.

### Greens

| Name | Tamil | Species |
| --- | --- | --- |
| Roselle | புளிச்சக்கீரை | *Hibiscus sabdariffa* |
| False Daisy | கரிசலாங்கண்ணி | *Eclipta prostrata* |
| Madras Pea Pumpkin | முசுமுசுக்கை | *Mukia maderaspatana* |

Named **Roselle**, not Gongura or Pulicha Keerai — see the naming rule below. Gongura is the Telugu
name and புளிச்சக்கீரை the Tamil one; both are aliases, and the Tamil name is what the row displays
alongside the English once the Phase G toggle ships.

### Spices and medicinals, filed under `herb`

| Name | Tamil | Species | Note |
| --- | --- | --- | --- |
| Adamant Creeper | பிரண்டை | *Cissus quadrangularis* | Thuvaiyal and pickle climber; pirandai |
| Clove | கிராம்பு | *Syzygium aromaticum* | Kanyakumari hill spice |
| Cinnamon | கருவாப்பட்டை | *Cinnamomum verum* | Coppiced for bark |
| Mango Ginger | மாஇஞ்சி | *Curcuma amada* | Grown exactly like Turmeric |

Clove and Cinnamon are trees, which does not decide the category — `herb` is the spice tab and
already holds Curry Leaf (a tree), Black Pepper (a vine) and Cardamom. Both follow the **Black
Pepper pattern**: `daysToHarvest` stated as planting-to-first-crop in days (2190–2920 for Clove,
1095–1460 for Cinnamon) with a matching `yearsToFirstHarvest`, so neither promises a first-season
harvest the way the uncorrected pepper profile did.

*Considered and rejected:* filing them in `fruit_tree` next to Nutmeg and Cocoa, which were added
as "coconut intercrop trees". `fruit_tree` forces `deriveInstanceLifecycle` → `permanent` and
ignores `daysToHarvest` entirely, and Cardamom is the closer precedent.

### Fruit trees

| Name | Tamil | Species | Note |
| --- | --- | --- | --- |
| Tamarind | புளி | *Tamarindus indica* | Grafted PKM 1 bears from year 4, seedling not before 8 |
| Jamun | நாவல் | *Syzygium cumini* | Tolerates seasonally wet ground; planted on tank bunds |
| Cashew | முந்திரி | *Anacardium occidentale* | Major Kanyakumari crop on poor sandy ground |
| Wood Apple | விளாம்பழம் | *Limonia acidissima* | Spiny; slow |
| Indian Jujube | இலந்தை | *Ziziphus mauritiana* | Fruits on current-season growth — wants a hard annual cutback |
| Palm Tree (was Palmyra) | பனை | *Borassus flabellifer* | The state tree; nungu, padaneer, karupatti |
| Sweet Lime | சாத்துக்குடி | *Citrus limetta* | |

`fruit_tree` means *perennial fruit crop*, not literally a tree — the same reading that put
Pineapple and Passion Fruit there.

### Naming rule: the row name is English where a real English name exists

Seven of the eighteen first landed under their Tamil names and were renamed before this pass
shipped. The rule that settled it:

**A catalog row is named in English where the plant has a genuine English common name. The Tamil
name always survives — in `tamilName`, which is what the Phase G toggle will show, and as a search
alias, so typing the Tamil name still finds the row.**

| First named | Renamed to | Why |
| --- | --- | --- |
| Koorka | **Chinese Potato** | Koorka is *Malayalam* (കൂർക്ക), not Tamil — it reached the catalog because Kanyakumari borders Kerala. It was also the only non-English name among 49 vegetables. |
| Naval | **Jamun** | நாவல் is Tamil. Jamun is the name used in Indian English, the same footing as the existing Chikoo and Amla rows. |
| Ilanthai | **Indian Jujube** | இலந்தை is Tamil; Indian Jujube is the horticultural English name. |
| Pirandai | **Adamant Creeper** | |
| Pulicha Keerai | **Roselle** | |
| Karisalankanni Keerai | **False Daisy** | |
| Musumusukkai | **Madras Pea Pumpkin** | |

The other eleven were already accurate English common names and were left alone: Ivy Gourd
(*Coccinia grandis*), Turkey Berry (*Solanum torvum*), Sesame, Clove, Cinnamon, Mango Ginger,
Tamarind, Cashew, Wood Apple (*Limonia acidissima*, the standard name for that species), Palmyra (since renamed Palm Tree, the name it goes by across Tamil Nadu)
and Sweet Lime.

No migration was needed. All seven rows were added on this branch and had never shipped, so no
stored garden plant referenced them — the same reasoning the shrub→herb moves used above. That is
precisely why this was worth doing now rather than later.

**This rule is applied only to the rows this pass added, and it leaves the catalog inconsistent.**
Roselle, False Daisy and Madras Pea Pumpkin now sit beside Ponnanganni Keerai, Manathakkali Keerai,
Vallarai Keerai and Pasalai Keerai; Adamant Creeper beside Adathodai, Thoothuvalai, Karpooravalli,
Maruthani and Nochi; and the fruit tab still carries Chikoo and Amla rather than Sapodilla and
Indian Gooseberry. Roughly 22 rows are in this position.

Finishing the job is a separate decision, and a more expensive one: those rows **have shipped**, so
renaming them needs a migration on the 007 `MERGED_PLANT_NAMES` pattern to rewrite `plant_variety`
on every stored garden plant, or a user who planted Vallarai Keerai loses the link to it.

Two honest caveats on the seven:

- **Madras Pea Pumpkin is the weakest of them.** *Mukia maderaspatana* has no English name in
  everyday use — the alternatives are "Rough Bryony" and the Latin — so this is the one rename that
  arguably makes the row less recognisable to the people who grow it, not more.
- **Chinese Potato keeps கூர்க்கன் கிழங்கு as its Tamil name**, which is itself the Malayalam word
  in Tamil script. It is what Kanyakumari actually says; the standard Tamil சிறுகிழங்கு is carried
  as an alias.

### Water Apple was carrying Jamun's Tamil name

`fruit_tree:Water Apple` gave its Tamil name as **நாவல்** in both the catalog and its care profile.
நாவல் is *Syzygium cumini* — Jamun. The row's own `scientificName` is *Syzygium aqueum*: a
different species in the same genus. Adding Jamun would have put two different fruits under one
Tamil name, so the row now reads **ஜாம்பு**.

Correcting the bundled value is not enough on its own. `getProfileEntry` returns `stored ?? DEFAULT`
— a whole-entry replacement, never a field merge — and migration 003 wrote a full stored entry,
Tamil name included, for every plant belonging to any user who had a stored `plantCatalog`. The
corrected default would never have reached an existing install.

**Migration 011** (`repair_stale_tamil_names`, `LATEST_SCHEMA_VERSION` 10 → 11) repairs the stored
copy. It rewrites the field **only when the stored value still equals the stale bundled string**,
so a name the user set themselves is never clobbered — this repairs the app's mistake, not theirs.
Simpler than 008 and 010: a garden plant row records `plant_variety` and `plant_type`, never a
Tamil name, so there is no `plants`-collection pass. Keyed by plant name like `MERGED_PLANT_NAMES` and
`RECATEGORISED_PLANTS`, so the next such correction extends the map rather than adding a migration.

### Pruning was written per variety, again

Three of the eighteen resolved to the type-level defaults on the first pass, and one of them was
the failure this document already has a name for: **Mango Ginger inherited the generic herb tip
*"Remove flower buds to extend leaf growth"*** — the same wrong-by-default advice the Black Pepper
correction called out, this time on a crop grown for its rhizome. Chinese Potato and Sesame were quietly
inheriting "remove yellowing lower leaves" too. All three now carry their own guidance, as do the
other fifteen.

The type defaults are wrong for most of this set in the same way: "thin crowded inner branches" is
meaningless on **Palmyra**, which has no branches and one growing point that does not regrow if
topped, and actively harmful on **Clove**, whose crop *is* the flower buds. **Indian Jujube** needs the
opposite of the fruit-tree default — a hard annual cutback, because it fruits on the current
season's growth. **Adamant Creeper** leads with a safety line: the raw sap irritates skin and mouth.

### Aliases

Romanised Tamil for all eighteen (`kovakkai`, `sundakkai`, `puli`, `nungu`, `jamun`, `mosambi`,
`kirambu`, `maa inji` and the rest), plus two **pre-existing** gaps found while checking: only the
bare `avarai` resolved to Lablab Bean, so `avarakkai`, `avaraikkai`, `mochai` and `mochakottai`
now do too. `Thandu Keerai` was added to the Amaranthus variety list.

Two rules in `plantAliases.test.ts` constrain this and caught a mistake during the pass: every
alias must resolve to a real catalog row, and no alias may itself be a catalog plant name. That
second rule is what makes a rename a *flip* rather than an edit — when `Naval` became `Jamun`, the
existing `jamun → naval` alias had to be deleted, its siblings re-pointed, and `naval` added as an
alias in the other direction.

### Reference images

Cashew ships with a photo at no bundle cost: `cashew_nut.webp` was already bundled under
`EXTRA_REFERENCE_PLANT_NAMES` from an earlier removal, and a `cashew → cashew_nut` entry in
`PLANT_IMAGE_ALIASES` points the new row at it. The other seventeen fall back to the themed
semantic icon, which `docs/REFERENCE_IMAGES.md` documents as safe and which twelve existing rows
already do. `npm run reference:manifest` now lists 29 missing prompts — the twelve that predate
this pass plus these seventeen. The bundled asset count is unchanged at 225.

**Follow-up (19 September 2026):** photos for 28 of those 29 were generated and ingested, raising
the bundled count to 253 (169 plants). The 29th, Chinese Potato, was dropped from the catalog
instead (see below), so no plant row now falls back to the icon. `clove.webp` needed the ingest's
encoder effort raised to 6 to fit the 160 KB cap at q60.

### Considered and rejected

| Plant | Reason |
| --- | --- |
| Chow Chow (Chayote) | A Kodaikanal/Nilgiris hill crop. Same case as Lettuce and Strawberry, removed in the September relevance pass, and named here only by transliteration (ஸ்கௌ ஸ்கௌ). Widely *eaten* in Tamil Nadu; not grown on the plains. |
| Banana Stem | Vazhaithandu is a part of Banana, which is already a row — not a plant to select and grow. |
| Agathi Keerai | Agathi already exists and is what the keerai comes from — and the realignment pass that landed alongside this one moved it into `spinach` for exactly that reason. A second row would recreate the one-crop-two-rows duplication earlier passes spent two migrations undoing. |
| Sponge Gourd | *Luffa cylindrica*, a near-duplicate of the Ridge Gourd (*L. acutangula*) row that is the common Tamil Nadu crop. Not worth the ambiguity. |
| Kodukkapuli | *Pithecellobium dulce* — a wayside and fodder tree more than a homestead fruit. |

### Still open

- **None of the eighteen has a pest or disease reference entry.** Consistent with the position
  stated at the top of this document, no generic treatment was assigned to raise the coverage
  figure. Cashew (tea mosquito bug, stem and root borer), Tamarind and the two hill spices are the
  obvious candidates for a sourced content pass.
- **No planting-calendar rules were added.** Every rule in `tamilNaduPlantingCalendar.ts` is gated
  on a `TODAY_AGRONOMY_EVIDENCE` id with a `validUntil` and a TNAU citation, and
  `agronomyEvidenceDocs.test.ts` fails if the registry and this document drift apart. Sow windows
  for eighteen crops need a sourced review, not a guess.
- **`Yam` (கிழங்கு) remains a vague row** alongside `Elephant Yam` (கருணைக்கிழங்கு). கிழங்கு just
  means "tuber". Not touched here — it predates this pass and resolving it would mean deciding
  whether it is *Dioscorea* and, if it is a duplicate, another migration.
- **Chinese Potato (Koorka, *Plectranthus rotundifolius*) was removed again on 19 September 2026**,
  five days after it was added, so the gap this pass closed is open once more. Its catalog row,
  care override, pruning entry and aliases all went. No migration: the row post-dates migration
  003's profile seeding, so a stored copy can only be a user edit or a garden plant, and migration
  013's guards leave both of those alone anyway.

## Validation method and limitations

- Names were normalised case-insensitively and checked against the default catalog.
- Broad application groups are explicit and type-based; external hosts are kept in a reviewed
  allow-list.
- Causal-organism classifications were checked against the scientific names and causal text
  already stored in each entry, then aligned with standard plant-pathology groupings.
- Rates were made less prescriptive where soil test, formulation, crop label, or local product
  registration is required.
- Seasonal risk remains Kanyakumari-specific and must not be read as uniform for Tamil Nadu's
  other agro-climatic zones.
- Coverage percentages do not validate efficacy. Field diagnosis can confuse nutrient stress,
  pesticide injury, mites, viruses, phytoplasmas, and fungal/bacterial symptoms. Laboratory or
  local extension confirmation is appropriate for destructive action or persistent outbreaks.

## Primary references for the next content review

Use current crop-specific recommendations and registered product labels before expanding or
operationalising the guide:

- [Tamil Nadu Agricultural University Agritech crop-protection portal](https://agritech.tnau.ac.in/crop_protection/crop_prot.html)
- [Tamil Nadu Agricultural University Agritech organic-farming portal](https://agritech.tnau.ac.in/org_farm/orgfarm_index.html)
- [TNAU Crop Protection department](https://tnau.ac.in/site/cp/)
- [ICAR–National Research Centre for Banana](https://nrcb.icar.gov.in/)
- [ICAR–Central Plantation Crops Research Institute](https://cpcri.icar.gov.in/)
- [Coconut Development Board](https://coconutboard.gov.in/)
- [Central Insecticides Board and Registration Committee](https://ppqs.gov.in/divisions/cib-rc/about-cibrc)

Because recommendations and registrations change, source title, URL, access date, crop,
formulation, dose, and jurisdiction should be stored with every future treatment-level update.

## Today seasonal guidance audit — 16 August 2026

This audit is separate from the treatment reference above. It covers only the seasonal footer
assembled by `TodayScreen` and the catalog profiles linked from its crop tiles.

- All 38 saved Tamil Nadu districts resolve to one of the eight TNAU operational advisory zones.
  An unresolved district receives setup guidance; it never inherits Kanyakumari.
- The header uses IMD meteorological seasons. For 16 August 2026 it reports SW Monsoon, day 77
  of 122, week 11 of 18, with 45 days remaining.
- The planting registry uses only home-garden start windows stated in the reviewed TNAU material.
  August crops are Amaranthus (direct sow), Brinjal (transplant), Chilli (transplant), Cluster
  Beans (direct sow), and Radish (direct sow). Crop windows and pattam labels remain distinct
  from the meteorological season.
- Each rule stores its geographic scope, establishment action, conditions, evidence IDs, review
  date, and action-specific maturity. Rules are withheld after the evidence review expires.
- Linked Today crop profiles carry source scope and review information. User overrides are
  labelled user-supplied, and bundled images are labelled illustrative rather than diagnostic.
- Seasonal risk is non-diagnostic and requires a zone/season/active-host match. It is not an
  observed-pest alert and contains no treatment rate.

### Reviewed inputs

The table below mirrors `TODAY_AGRONOMY_EVIDENCE` in `src/config/tamilNaduPlantingCalendar.ts`,
which remains the source of truth: `validUntil` is what withholds expired guidance at runtime, so
the registry cannot be replaced by this document. The Today season card does not print these
citations — they are recorded here and shown in the app on the catalog plant detail screen, which
every Today crop tile opens. `src/__tests__/policy/agronomyEvidenceDocs.test.ts` fails if the two
drift apart.

These four are published by Tamil Nadu Agricultural University, accessed and reviewed on
2026-08-16, and valid until 2027-08-16.

| `id` | Title | URL | Published | Scope |
| --- | --- | --- | --- | --- |
| `tnau_zone_crop_planning` | Tamil Nadu agrometeorological advisory zone bulletin | <https://agritech.tnau.ac.in/agrometeorologicaladvisory/pdf/State%20comp%20AAS%20Bltn%20dtd.%2011.02.25.pdf> | 2025-02-11 | Tamil Nadu agrometeorological advisory zones |
| `tnau_home_garden` | Home and roof garden crop selection and raising | <https://agritech.tnau.ac.in/horticulture/horti_Landscaping_types%20of%20garden.html> | undated | Tamil Nadu home and roof gardens |
| `tnau_kitchen_garden` | Kitchen gardening | <https://agritech.tnau.ac.in/horticulture/horti_Landscaping_kitchengarden.html> | undated | Tamil Nadu kitchen gardens |
| `tnau_horticulture_guide` | Crop Production Guide — Horticulture | <https://www.agritech.tnau.ac.in/pdf/HORTICULTURE.pdf> | undated | Tamil Nadu horticultural crops |

These four are also published by Tamil Nadu Agricultural University, accessed and reviewed on
2026-12-30, and valid until 2027-12-30. They support the long-crop rules described at the end of
this document.

| `id` | Title | URL | Published | Scope |
| --- | --- | --- | --- | --- |
| `tnau_banana_organic` | Organic banana cultivation project report | <https://agritech.tnau.ac.in/banking/pdf/Banana.pdf> | undated | Organic banana farms in Maharashtra |
| `tnau_brinjal` | Brinjal: harvest and yield | <https://agritech.tnau.ac.in/horticulture/horti_vegetables_brinjal_yield.html> | undated | Tamil Nadu brinjal crops |
| `tnau_cocoa` | Plantation crops: cocoa | <https://agritech.tnau.ac.in/horticulture/horti_plantation%20crops_cocoa.html> | undated | Tamil Nadu cocoa crops |
| `tnau_turmeric` | Spice crops: turmeric | <https://agritech.tnau.ac.in/horticulture/horti_spice%20crops_turmeric.html> | undated | Tamil Nadu turmeric crops |

One more is published by the National Horticulture Board, accessed and reviewed on 2026-12-31, and valid
until 2027-12-31. It supports the days to first okra harvest.

| `id` | Title | URL | Published | Scope |
| --- | --- | --- | --- | --- |
| `nhb_okra` | Okra: package of practices | <https://www.nhb.gov.in/pdf/vegetable/okra/okr003.pdf> | undated | Okra across India; gives no separate figure for Tamil Nadu |

The code records this as `source_reviewed`, not as an agronomist's approval. A Tamil Nadu
agronomist or TNAU/KVK-equivalent reviewer must still sign off before the content is represented
as expert-approved or guaranteed for production use.

## Applying the rule to the rows it was written for — 9 September 2026

The pass above stated the rule — *habit does not decide the category; use does* — and applied it
to the four plants it moved out of `shrub`. It did not apply it to the eight rows it left in, and
those rows break it. The catalog's own descriptions are the evidence:

| Row | What its description says it is grown for | Filed | Now |
| --- | --- | --- | --- |
| Nandiyavattai | "Fragrant white-flowered shrub sacred in Tamil temple gardens" | shrub | `flower` |
| Aavaram | "grown for its yellow aavarampoo flowers" | shrub | `flower` |
| Arali | "Temple flowering shrub… long-blooming" | shrub | `flower` |
| Maruthani | "leaves ground for henna" | shrub | `herb` |
| Nochi | "leaves… layered into stored grain and steeped as a leaf-extract pest spray" | shrub | `herb` |
| Agathi | "edible leaves and flowers" — this is agathi keerai | shrub | `spinach` |

Agathi goes to `spinach` rather than `herb` because every other edible-leaf crop is there and the
Herb tab is aromatics and medicinals — the same reasoning that put the four keerai there in the
`vegetable` → `spinach` pass.

That leaves `shrub` holding Bougainvillea and Castor: the two rows where nothing is harvested and
the plant itself is the point. The category is kept rather than retired — removing a `PlantType`
value is a breaking union change plus a migration for any user-added shrubs, which is not worth it
for two rows.

### Two duplicate rows had been dropped with no merge path

`Malabar Spinach` and `Pasalai Keerai` are both *Basella alba* — the surviving row's own
description says "Malabar spinach". `Amaranth Greens` and `Amaranthus` are likewise one plant.
The relevance pass dropped one of each without adding it to `MERGED_PLANT_NAMES` or
`PLANT_NAME_ALIASES`, so search for the dropped name returned nothing and a user whose garden
plant sat on it was stranded on a row that no longer existed — `plantTypeFromName` then defaulted
it to `vegetable`. Migration 007 had done exactly this job for Methi, Eggplant, Moringa and
Colocasia; the precedent simply was not applied.

### Migration 009 (`realign_catalog`, `LATEST_SCHEMA_VERSION` 8 → 9)

Renames garden plants off the two dropped names, then re-types the six moved rows, then applies
both plans to the stored catalog overrides and the AsyncStorage copy. Rename runs first: a plant
arriving as `Malabar Spinach` has to be `Pasalai Keerai` before anything reasons about its
category. Idempotent, like 007 and 008.

007's `MERGED_PLANT_NAMES` and 008's `RECATEGORISED_PLANTS` are frozen and 009 carries its own
maps in `catalogRealignmentLogic.ts`. An account already at schema v8 never runs those migrations
again, so anything appended to their maps would silently never reach it. The four planning
functions now take the map as an argument instead of closing over a module constant.

### Fixed in passing

- **`shrub:Nandiyavattai` was an orphaned care-override key** — the override lived in
  `timberCoconutShrubs.ts` while every other new shrub's lived in `tamilNaduPlants.ts`, so it was
  missed. `localSuitability`'s orphan check caught it. The only two `shrub:` override keys left
  are Bougainvillea and Castor, which is now a check in itself.
- **Agathi would have inherited the `spinach` pruning default**, whose third tip is "Pinch
  flowering tips to extend leaf harvest". Agathi poo is a harvest in its own right, so that advice
  costs the farmer a crop; Agathi and Nandiyavattai both got their own pruning entries.
- **`resolvePlantType` never consulted `PLANT_NAME_ALIASES`**, so "Agathi Keerai" and every other
  alias fell through to the `vegetable` default. It now falls back to the shared table after an
  exact catalog miss.
- **`BED_PLANT_CATALOG.leafy` recommended `Amaranth` and `Spinach`**, neither of which is a
  catalog row, so the leafy bed offered two crops the user could not then add. Now `Amaranthus`
  and `Palak`.
- **The tab order and the form order were two separate lists that had drifted** — `spinach` was
  eighth in `plantCatalog.ts` and third in `plantLabels.ts`, and the tabs read the eighth-place
  one, so Greens was the tab you scrolled furthest to reach. Both now read
  `src/utils/plantCategories.ts`, with Greens third.
- **`useUserCareProfiles` did not typecheck** — its state was typed `PlantCareProfiles` while
  `getPlantProfiles()` returns `PlantProfiles`. `npm run typecheck` was failing on the branch.

### Still open

- `malabar_spinach.webp` and `pasalai_keerai.webp` are now two bundled photos of one plant. Both
  names stay in `EXTRA_REFERENCE_PLANT_NAMES` so neither WebP is orphaned; collapsing them is a
  size-budget cleanup for a later pass (`docs/REFERENCE_IMAGES.md`).
- Black Pepper, Cardamom and Betel Leaf sit under Herb, and Arecanut, Cocoa and Nutmeg under
  Fruit. For a Kanyakumari farmer these are the plantation and intercrop block. A `spice`
  category was considered and rejected for now: it means a `PlantType` union change,
  `PlantProfiles`, labels, icons and a further migration. Aliases and row subtitles carry them
  instead.

## Watering and pruning schedules: vegetables, 13 December 2026

Batch 1 of the plant-by-plant schedule audit (the logic was checked first; see
`docs/DOMAIN_LOGIC.md` → Care schedules). These changes affect new plants and Rebuild Care
Schedule only. A plant already saved keeps the interval stored on it, and no migration is needed
because the interval fields are optional and may hold the farmer's own edits.

### Source and conversion rule

The source is TNAU's hosted *Organic Package of Practices — Horticultural Crops* (National Centre
for Organic and Natural Farming;
[PDF](https://agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf)), plus TNAU's
[annual moringa page](https://agritech.tnau.ac.in/horticulture/horti_vegetables_annualmoringa.html).
The package is written for Kerala, whose laterite soil and two-monsoon climate match
Kanyakumari's. TNAU's conventional crop guide gives weekly *furrow* intervals and its precision
guide gives *daily drip* runs. Neither matches hand watering in an organic home garden, so neither
was used for the figures below.

`wateringFrequencyDays` is the Winter (1.0×) base. Kanyakumari's pre-monsoon multiplier is ×0.6
for beds and ground, so each base was set so that `round(base × 0.6)` lands on TNAU's
*summer* figure. The user chose this rule. Under the old 2-day bases these crops were watered
daily all summer, more often than TNAU advises: "Irrigation at 15 mm CPE (approximately at 3 days
interval for sandy loam soils) is more economical than irrigating once in two days."

### Watering

| Plant | Old → new base | Summer / Winter | TNAU wording |
| --- | --- | --- | --- |
| Tomato, Brinjal, Chilli | 2 → 3 | 2 / 3 days | "Irrigate at two or three days interval during summer" |
| Ladies Finger | 2 → 3 | 2 / 3 days | "During summer, irrigate the crop at intervals of 2 to 3 days" |
| Bitter, Snake, Ridge, Bottle and Ash Gourd; Pumpkin; Cucumber | 2 → 3 | 2 / 3 days | "irrigate at 2-3 days interval and on alternate days during flowering or fruiting" |
| Drumstick | 4 → 12 | 7 / 12 days | "Irrigate the crop once in a week during summer … Avoid irrigation during the pre-bearing periods" |
| Sweet Potato | 3 → 12 | 7 / 12 days | "once in 2 days for a period of 10 days after planting and thereafter once in 7-10 days" |
| Taro | 1 → 20 | 12 / 20 days | "Subsequent irrigation may be given at 12-15 days intervals" |
| Tapioca | 3 → 30 | 18 / 30 days | Rain-fed, "irrigation is not necessary" with well-distributed rain; field irrigation "once in 24 days" (deep water table) to "36 days". Capped at the integrity limit of 30. |

Watermelon, Muskmelon and Ivy Gourd were already on 3, which matches the cucurbit figure.

### Pruning

- **Tapioca**: `pruningFrequencyDays: 90` removed. TNAU thins once: "Retain two shoots on each
  plant in opposite directions and remove excess shoots about 30 days after planting." That is
  now the tip and the shape window. The old tip "No heavy pruning needed" contradicted it.
- **Drumstick**: added the seedling pinch ("when they are about 75 cm in height") and set the
  cut-back to TNAU's 90 cm "after the harvest is over". The old window claimed May–Jun, which no
  source supports. The 120-day interval was left: no source gives one.
- **Cowpea, Lablab Bean, Winged Bean**: TNAU's "Pruning excessive vegetative growth is
  advantageous for increased flowering and fruiting", plus trailing "as soon as they start
  vining". Lablab and Winged Bean had been on the generic vegetable tips.
- **Ridge Gourd** (pandal), **Bottle Gourd, Ash Gourd, Watermelon** (dried twigs to trail on):
  TNAU's training instruction replaces the generic "pinch tips to encourage branching".
- **Taro, Sweet Potato, Yam, Elephant Yam, Groundnut, Cluster Beans**: the generic tips were
  replaced with the operation TNAU actually names: earthing up, smothering taro tops a month
  before harvest, turning sweet-potato vines, trailing yams within 15 days of sprouting, and
  leaving groundnut soil undisturbed once pods form at 40–45 days.
- **Onion, Shallot, Garlic, Carrot, Radish, Beetroot, Potato, Cabbage, Cauliflower, Broccoli,
  Knol Khol, Maize, Black Gram, Lotus Stem**: no TNAU source covers pruning them, and none is
  pruned. Their generic "pinch tips to encourage branching" was simply wrong, so each now says
  "No pruning" with a one-line reason. None has a pruning interval.

### Gaps (left unchanged, no source found)

- **Watering, not covered by the organic package**: Onion, Shallot, Garlic, Carrot, Radish,
  Beetroot, Potato, Cabbage, Cauliflower, Broccoli, Knol Khol, Capsicum (its "Capsicum" row is
  chilli), Beans, Green Peas, Maize, Groundnut, Pigeon Pea, Sword Bean, Muskmelon, Lotus Stem and
  Turkey Berry.
- **Watering, covered but without an interval**: Cowpea, Lablab, Winged Bean and Cluster Bean
  ("ensure steady supply of water"); Elephant Yam and the yams (grown rain-fed). Lotus Stem's
  daily watering makes no sense for a pond plant, but no source gives a better figure.
- **Pruning**: Capsicum, Beans, Green Peas, Pigeon Pea and Sword Bean keep the generic vegetable
  tips and their intervals. The drumstick and gourd intervals have no source either way.
- **Taro's `waterRequirement: 'high'`** now sits beside a 20-day interval. The label was not
  part of this audit.

## Watering and pruning schedules: greens, 13 December 2026

Batch 2 of the schedule audit. Same source and conversion rule as the vegetable batch above.
Where TNAU's organic package is silent and only a *conventional* TNAU page gives an interval,
the user chose to record that figure here as a gap and keep the app value. Conventional figures
are for field furrow irrigation (TNAU puts tomato at weekly there, against the organic package's
2–3 days), so applying them to hand-watered beds would under-water.

### Changed

| Plant | Old → new base | Summer / Winter | TNAU wording |
| --- | --- | --- | --- |
| Amaranthus | 1 → 3 | 2 / 3 days | Organic POP: "During summer, irrigate at intervals of 2 to 3 days" |

Amaranthus had been watered daily all year.

### Gaps (left unchanged)

- **Fenugreek** (base 1, daily): only TNAU's conventional
  [fenugreek page](https://agritech.tnau.ac.in/horticulture/horti_spice%20crops_fenugreek.html)
  gives an interval: "First irrigation is given immediately after sowing, second on the third day
  and subsequently at 7 - 10 days intervals." By the rule above it is not applied. Daily watering
  is still more often than any TNAU figure.
- **Pasalai Keerai** (Basella): the 2020 crop production guide's Basella entry sits near a line on
  "protective irrigation in basins during December - May at 10 days interval", but the PDF's
  layout does not show which crop that line belongs to, and the guide is conventional anyway.
- **Agathi**: TNAU mentions it only as a living standard for betel vine, "topped off" at 4 m. That
  does not bear on pollarding it for keerai, so its pruning entry stands.
- **No TNAU source at all**: Palak, Water Spinach, Ponnanganni Keerai, Manathakkali Keerai,
  Mustard Greens, Vallarai Keerai, Purslane, Roselle, False Daisy, Madras Pea Pumpkin. Their
  watering, and the recurring cut-back intervals on Palak (14), Water Spinach (25), Ponnanganni
  (30) and Vallarai (60), have no source either way.
- **Pruning tips**: the shared greens tips ("pinch flowering tips to extend leaf harvest") were
  checked against each crop and left. Nothing in the sources contradicts them for leaf-harvested
  greens. Roselle grown for its calyces is the exception: there, pinching flowers costs the crop.
  The catalog files it as a leaf green, so the tip stands.

## Watering and pruning schedules: herbs and spices, 13 December 2026

Batch 3 of the schedule audit. The organic package covers Cardamom, Ginger, Turmeric and
Lemongrass, but gives none of them a watering interval (all are grown rain-fed, with mulching).
So **no herb watering changed**. The conventional-figure rule from the greens batch is about
*watering* intervals, which depend on irrigation method. Pruning practice does not, so TNAU's
conventional crop pages were used for pruning.

### Changed

| Plant | Field | Old → new | TNAU wording |
| --- | --- | --- | --- |
| Cardamom | pruning interval | 180 → 365 | Organic POP: trashing "senile and dried shoots of plants once in a year with the onset of monsoon" |
| Cinnamon | pruning interval; window | 365 → 180; Sep–Oct → May & Nov | [Cinnamon](https://agritech.tnau.ac.in/horticulture/horti_spice%20crops_cinnamon.html): shoots cut "once in May and again in November"; "as soon as the rains stop" |
| Curry Leaf | pruning interval; shaping | 60 → 90; "hard prune Jun–Jul" → top at 1 m | [Curry leaf](https://agritech.tnau.ac.in/horticulture/horti_vegetables_curry%20leaf.html): "After attaining 1 m height, the terminal bud is cut off … 5-6 branches are maintained per bush"; harvest "once in 3 months" once established |
| Tulsi | pruning interval | 21 → 75 | [Tulsi](https://agritech.tnau.ac.in/horticulture/horti_medicinal%20crops_tulsi.html): cut "at 15 cm from ground level", "at every 75 days interval" after the first at 90 days |
| Lemongrass | tip | "at ground level" → 10 cm | Organic POP: "cutting the grass 10 cm above ground level"; every 40–50 days |
| Aloe Vera | tips | herb default → own entry | [Aloe](https://agritech.tnau.ac.in/farm_enterprises/Farm%20enterprises_%20aloevera.html): "three harvests are taken in a year by removing three to four leaves per plant" |
| Ashwagandha | tips | herb default → "No pruning" | [Ashwagandha](https://agritech.tnau.ac.in/farm_enterprises/Farm%20enterprises_%20Ashwagantha.html): a root crop, lifted by cutting the stem 1–2 cm above ground |

Cardamom and Aloe had fallen to the generic herb tips. For cardamom that meant "remove flower buds
to extend leaf growth", which would strip the panicles the capsules form on. Cinnamon's old
Sep–Oct window is the one flagged during the logic audit as running into Kanyakumari's NE
monsoon.

### Gaps (left unchanged)

- **Watering, every herb**: no organic-package interval. Conventional TNAU pages exist for some
  (coriander, mint, turmeric, ginger), but by the batch-2 rule they are not applied.
- **Mint**: two TNAU pages conflict: [mint](https://agritech.tnau.ac.in/horticulture/horti_aromatic%20crops_mint.html)
  says "first cutting … 5 months after planting and subsequently at 3 months interval", while the
  minor-vegetables table (*Mentha viridis*) says "harvest one month after planting and continues
  through out the year". The 21-day cut stays.
- **Tulsi flowers**: TNAU harvests tulsi "at full bloom" for herbage and oil yield. The weekly
  flower-pinching tip suits a home plant picked for leaves, so it stays. That is a judgement,
  not a source.
- **Black Pepper**: TNAU's [pepper page](https://agritech.tnau.ac.in/horticulture/horti_spice%20crops_pepper.html)
  limits standards to about 6 m, lops them for light, and removes "dried, diseased and criss-cross
  branches during … April - May". None of that contradicts the existing entry.
- **No pruning source**: Clove, Betel Leaf (no lowering interval found), Coriander (pulled whole
  at 30–40 days, so no pruning to check), Basil, Brahmi, Adathodai, Thoothuvalai, Maruthani,
  Nochi, Castor, Karpooravalli, Adamant Creeper. TNAU's Nithyakalyani (periwinkle) pruning lines
  could not be tied to that crop in the PDF layout, so they were not used.
- **Dill, Fennel, Ajwain** keep the herb tip "remove flower buds to extend leaf growth". That is
  right for leaf use and wrong if they are grown for seed, and no source here settles which.

## Watering and pruning schedules: flowers, 13 December 2026

Batch 4 of the schedule audit. Same sources and rules as the batches above.

### Changed

| Plant | Field | Old → new | TNAU wording |
| --- | --- | --- | --- |
| Jasmine | watering base | 2 → 6 (summer 4, winter 6) | Organic POP: "During summer, irrigate twice in a week"; after flowering "the water supply can be cut off" |
| Jasmine | pruning interval; window | 60 → 365; Sep–Oct → Dec–Jan | Organic POP: "Pruning is essential and is done at a height of 45cm from the ground level during mid December-January" |
| Marigold | watering base | 2 → 6 (summer 4, winter 6) | Organic POP: "Irrigate once in 4-6 days depending upon soil moisture and weather conditions" |
| Marigold | pinch timing | "at 6 inches" → 30–45 days after transplanting | Organic POP: pinching "consists of removing terminal portion of the plant 30-45 days after transplanting" |
| Chrysanthemum | pinch | "3 times, Aug–Sep" → once, ~4 weeks after planting | [Commercial chrysanthemum](https://agritech.tnau.ac.in/horticulture/horti_flower%20crops_commercial%20chrysanthemum.html): a single pinch at about four weeks ([cut chrysanthemum](https://agritech.tnau.ac.in/horticulture/horti_flower%20crops_cut%20chrysanthemum.html): two, at three and five weeks) |
| Nandiyavattai | window | Oct–Nov → Jan–Feb | [Floriculture FAQ](https://agritech.tnau.ac.in/horticulture/horti_faqs_floriculture%20and%20landscaping.html): shrubs not flowering in winter are "pruned at the end of winter season". Oct–Nov also contradicted the entry's own "after the rains" in Kanyakumari. |
| Sunflower | tips | flower default → "No pruning" | A single-stemmed annual; "remove crossing branches" had nothing to act on |

Marigold's "4–6 days" is not tied to a season, so the base was set so that both summer (4) and
winter (6) fall inside TNAU's range.

### Gaps (left unchanged)

- **Rose**: two TNAU pages disagree on the window. The
  [commercial rose](https://agritech.tnau.ac.in/horticulture/horti_flower%20crops_commercial%20rose.html)
  page says to cut shoots back by half "during October to December", while the
  [cut rose](https://agritech.tnau.ac.in/horticulture/horti_flower%20crops_cut%20rose.html) page
  and the FAQ say March and October. The app's Dec–Jan falls partly outside both, but with no
  single TNAU window it was left.
- **Arali** (Nerium): a December–January annual pruning appears in the 2020 crop guide, but as
  with Basella and periwinkle, the PDF layout does not tie the line to the crop. The Jan–Feb entry
  stands.
- **Hibiscus**: the FAQ shrub rule (end of winter) agrees with the existing Jan–Feb, so it is
  unchanged.
- **No source**: Crossandra (the FAQ covers yield and nematodes only), Ixora ("stands frequent
  pruning", no schedule), Aavaram, and watering for every flower except Jasmine and Marigold.

## Watering and pruning schedules: fruit trees, 13 December 2026

Batch 5 of the schedule audit. The organic package covers Mango, Banana, Pineapple, Citrus,
Cashew and Cocoa. Its mango guidance is age-dependent, and the user chose to build age-aware
watering rather than pick one age: see `docs/DOMAIN_LOGIC.md` → Care schedules → Young trees.

### Changed

| Plant | Field | Old → new | TNAU Organic POP wording |
| --- | --- | --- | --- |
| Mango | watering base | 7 → 17 (summer 10) | "Irrigating the grown up trees after fruit set at 10-days interval increases their yield" |
| Mango | young-tree watering | none → every day for 2 years | "young plants upto 2 years should be watered regularly. The newly planted grafts need about 25-30 l of water every day" |
| Mango | pruning window; tips | Jan–Feb → Aug–Sep | "weak shoots are trimmed to retain two healthy shoots during August- September annually"; internal branches "once in three years"; "Flowering should not be allowed upto three years"; remove rootstock sprouts and low branches |
| Banana | watering base | 2 → 5 (summer 3) | "During summer months, irrigate once in three days" |
| Pineapple | watering base | 7 → 23 (summer 14) | "providing irrigation in summer months at two weeks intervals" |
| Pineapple | tips | fruit-tree default → ratoon practice | "chopping the side leaves of the mother plant … suckers retained should be limited to one or two per mother plant. Excess suckers … should be removed" |
| Lemon, Sweet Lime, Citron | pruning interval | 180 → 365 | Citrus: "a yearly pruning is essential to maintain light and air penetration"; height "no more than twice the planting distance in the row" (added as a Lemon tip) |
| Cashew | shaping; window | three or four limbs, Jun–Jul → single stem to 0.75–1 m, May–Jun | "maintaining a single stem up to 0.75-1.00 m"; general pruning "at least once in 2-3 years … during May / June"; panicles removed in years 1–2 |
| Cocoa | tips | fruit-tree default → single-tier chupon control | one tier at a convenient height, then "further vertical growth is arrested through periodical removal of chupons" |

"Daily" is the only figure TNAU gives for young mango; "regularly" for the rest of the first two
years has no number, so the daily figure covers the whole period. The season multiplier still
applies to it (three days in a ground bed in the NE monsoon).

Cashew's "once in 2–3 years" is longer than the integrity limit of 365 days, and "at least" makes
yearly acceptable, so its interval stays at 365.

### Gaps (left unchanged)

- **Watering, no organic figure**: every other fruit tree, including Citrus ("regular, moderate
  irrigation"), Cashew, Cocoa, Nutmeg and Arecanut. Guava, Papaya, Jackfruit, Sapota, Jamun,
  Tamarind and the rest have no organic-package section at all.
- **Young-tree schedules for other trees**: only mango has a TNAU establishment figure here, so
  no other profile carries one yet.
- **Pruning, no source**: Guava, Papaya ("no branch pruning" with a 180-day interval for dried
  leaves), Jackfruit, Amla, Pomegranate and the other trees without a section.
- **The edit form** shows only the bearing interval in its watering stepper. The add form's care
  plan and the Care Plan card both show the young-tree schedule.

## Watering and pruning schedules: coconut, timber trees and shrubs, 13 December 2026

Batch 6, the last of the schedule audit.

### Changed

| Plant | Field | Old → new | TNAU wording |
| --- | --- | --- | --- |
| Coconut | watering base | 7 → 8 (summer 5) | Organic POP, Table 05: summer basin irrigation every 5 days on sandy loam (3–4 on sandy, 7–8 on loam, 9 on silty clay) |
| Coconut | young-palm watering | none → base 7 (summer 4) for 2 years | Organic POP: "For the first two years from planting, irrigate @ 45 litres of water per seedling, once in 4 days, during dry summer months" |
| Coconut | tip | + crown cleaning | Organic POP (rhinoceros beetle): "Clean the crown periodically before and after rain" |
| Bamboo | pruning interval; tips | 180 → 365; timber default → clump management | [Bamboo FAQ](https://agritech.tnau.ac.in/forestry/forestry_faq_bamboo.html) and [industrial pulpwood](https://agritech.tnau.ac.in/forestry/forest_industrial_pulpwood_bamboo.html): prune in "December and January", clean dead and malformed culms in February–March, "culms less than 2 years of age should not be cut", "at least 6 mature culms are to be retained", cut "15cm above ground level" |

The coconut table gives the interval by soil texture, and the app does not yet vary watering by
soil. The sandy-loam row was used because red sandy loam is one of the Kanyakumari zone's listed
soils (`highRainfall.ts`). On coastal sand, palms need water every 3–4 days in summer, so the
farmer should shorten the interval. TNAU also gives a "most economical" alternative for sandy
loam: 500 litres every 15 days. The young-palm schedule uses the age-aware watering added in the
fruit-tree batch.

### Gaps (left unchanged)

- **Teak**: TNAU's [teak guide](https://agritech.tnau.ac.in/forestry/pdf/tct.pdf) says "watering
  until two years is essential" but gives "weekly" in one place and "daily" in another. Those are
  conflicting conventional figures, so neither is applied, and no young-tree schedule is added.
  Its pruning ("side branches … between first and second years and second and third years")
  agrees with the timber tips.
- **No source**: Neem, Mahogany, Rosewood, Sandalwood, Wild Jack and Bougainvillea, for both
  watering and pruning.
- **Watering by soil texture**: coconut shows the interval should depend on soil, as it likely
  does for other crops, but care profiles carry one interval. A soil-aware schedule would be a
  feature, not a data fix.

## Coconut: care, bearing age, pests and diseases, 25 December 2026

A check of everything the app does for coconut against TNAU's organic package of practices (POP)
and CPCRI's bulletins. The POP wins where sources differ, as elsewhere in this file.

### Sources

- TNAU, [Organic Package of Practices, coconut](https://agritech.tnau.ac.in/org_farm/pdf/Horticulture5_231009_094153.pdf) (POP)
- CPCRI, [Bulletin 87, varieties](https://cpcri.gov.in/filemgr/webfs/publication/CPCRI_Tech_Bull_No_87.pdf),
  [Bulletin 91, root wilt](https://cpcri.gov.in/filemgr/webfs/publication/2_RWD_of_Coconut.pdf)
  and the [variety page](https://cpcri.gov.in/page/article/Coconut_Varieties)
- TNAU, [rugose spiralling whitefly, April 2025](https://agritech.tnau.ac.in/crop_protection/pdf/RSW%20in%20coocnut%2017.04.2025-English.pdf)
- TNAU coconut pages: [manuring](https://agritech.tnau.ac.in/horticulture/horti_pcrops_coconut_manuring.html),
  [harvest](https://agritech.tnau.ac.in/horticulture/horti_pcrops_coconut_harvest.html),
  [major disorders](https://agritech.tnau.ac.in/horticulture/horti_pcrops_coconut_phy_dis_major.html),
  [diseases](https://agritech.tnau.ac.in/horticulture/horti_pcrops_coconut_dis_mgnt.html),
  [pests](https://agritech.tnau.ac.in/crop_protection/crop_prot_crop_insect_oil_coconut.html)

Each cultivar row in `src/config/coconutCultivars.ts` carries its own source link, and an `origin`
line saying where it comes from. The variety picker and the palm page both show that line.

### Added: varieties

Eleven, in two groups. The CPCRI ones come from Kerala and are here mainly for root wilt, which is
found in parts of Kanyakumari; the TNAU ones are Tamil Nadu's own releases.

| Variety | Released by | From | First flowers | Nuts a year |
| --- | --- | --- | --- | --- |
| VPM 3 | [TNAU Veppankulam](https://tnau.ac.in/site/research-crs-veppankulam/?p=15), 1994 | Andaman Ordinary Tall | 63 months | 92 |
| VPM 4 | TNAU Veppankulam, 2009 | West Coast Tall | [58 months](https://agritech.tnau.ac.in/horticulture/coconut_varieties/coconut_tall_VPM-4.html) | 140 |
| VPM 5 | TNAU Veppankulam, 2015 | Laccadive Ordinary Tall × Cochin China Tall | 45 months | 161 |
| VPM 6 | TNAU Veppankulam, 2023 | [Adirampattinam local](https://agritech.tnau.ac.in/pdf/TNAU-SVRC%202024-Salient%20Features%20of%20Crop%20Varieties%20(ENGLISH)-03.02.2024.pdf) | not published; tall figure, 72 | 120–173 |
| ALR 2 | [TNAU Aliyar Nagar](https://tnau.ac.in/site/crs-aliyarnagar/varieties-released/), 2010 | Tiptur Tall | 54 months, from [bearing at 5½ years](https://agritech.tnau.ac.in/horticulture/horti_TNAU_varieties_plantationcrops.html) | 109 |
| ALR 3 | TNAU Aliyar Nagar, 2012 | Kenthali Dwarf | [29 months](https://doi.org/10.29321/MAJ.10.000484) | 86 |
| ALR 4 | TNAU Aliyar Nagar, 2025 | Palms at Madhusudhanapuram, Kanyakumari district | 56 months | 137 |
| Kalpa Haritha | CPCRI | Palms collected at Kulasekharam | 45 months | 118 |
| Kalpasree | CPCRI Kayamkulam | Chowghat Green Dwarf | 30 months | none shown |
| Kalparaksha | CPCRI Kayamkulam | Malayan Green Dwarf | 55 months | 88 |
| Kalpa Sankara | CPCRI | Chowghat Green Dwarf × West Coast Tall | 36 months | 84–112 |

East Coast Tall now has [its own figures](https://agritech.tnau.ac.in/horticulture/coconut_varieties/coconut_tall_eastcoast.html):
70 nuts, not the 80–100 average for tall palms.

### Changed: schedule and bearing age

| What | Old → new | Why |
| --- | --- | --- |
| Care intervals | an age table (2/30 to 10/90) competing with the care profile → the profile alone: water 8 (7 for two years), manure 90, crown 180 | Whichever filled the form last won, and an interval saved for a seedling stayed for life |
| Coconut type default | 5/75 → 8/90, with the young-palm schedule | Same figures as the profile |
| Bearing age | 3 years for every palm → by variety: first flowers, plus 12 months for the nuts to ripen | CPCRI flowering ages; TNAU harvests nuts at 12 months |
| Harvest interval | by age, 30–60 days → 45 days, or the grower's own | TNAU: "at the interval of 30-45 days", eight harvests a year on average |
| Days to harvest | 60–90 → 330–365 | From flower bunch to ripe nut. The old range was a gap between harvests |
| Years to first harvest | 6 → 7 | Tall palms, the default |
| Planting depth | 20 → 60 cm | POP: pits "filled up with topsoil to a height 60 cm below the ground" |
| Soil pH | 5.5–7.0 → 5.0–8.0 | POP: "a wide range of pH from 5.0-8.0" |
| Pruning tip | "never cut green or yellowing fronds" → cut dry fronds; leave a 120 cm stalk on a green one | The POP itself allows the lowest 3–5 leaves to be cut in a drought |

### Changed: pest and disease records

| Record | Change |
| --- | --- |
| Red Palm Weevil | Trunk injection removed. Trap density, bait renewal and siting, leaf-axil filling, 120 cm stalk |
| Rhinoceros Beetle | One trap per 2 ha; 250 g neem cake with sand in April–May and September–October; June–September peak |
| Eriophyid Mite | Azadirachtin 1% at 4–5 ml/L, 2% neem oil with garlic, or wettable sulphur 4 g/L, in three rounds. "Coconut Mite" was the same mite under a second name and is now an alias |
| Black-Headed Caterpillar | *Goniozus* at 3,000/ha under the palm from January; burn the first affected leaves |
| Coconut Mealybug, Termites | Clear dried bunches and barren buttons; 5% neem oil on the trunk up to 2 m |
| Bud Rot | Paste was half strength: now 100 g + 100 g in 1 litre in total. Neighbouring palms sprayed too |
| Stem Bleeding | Burn the chips; 5 kg neem cake and 50 g *Trichoderma* |
| Thanjavur Wilt | Trunk drilling removed. Manure, quarterly 40-litre Bordeaux drench, isolation trench |
| Root Wilt | Inward-bending leaflets as the sign; mulch and green manure in place of "clear all debris"; tolerant varieties |
| Nut Fall | Sulphur mixed with neem oil removed; borax goes in the basin, not on the bunches; weevil is not a cause |
| Spiralling Whitefly | Coconut removed as a host; its whitefly is the rugose one |
| Leaf Blight | Jasmine only. Coconut has its own record, with its own fungus |

Added: Rugose Spiralling Whitefly, White Grub, Coreid Bug, Rats, Leaf Rot, Coconut Leaf Blight,
Grey Leaf Spot and Fruit Rot (Mahali). They have no reference photo yet.

The journal's suggested treatments now come from these records. A second copy in `plantHelpers.ts`
had drifted: it offered mite sprays for termites and malathion for fruit fly.

### Where sources disagree

- **Borax.** TNAU pages give anything from 30–50 g every two years to 500 g a year for a grown
  palm. The app uses 50 g a year, near the low end, because excess boron harms the palm.
- **VHC 2 and VHC 3 yield.** TNAU's variety pages give 107 and 127 nuts, its oilseeds page 142 and
  156. The app shows the lower pair.
- **VPM 4 yield.** 140 nuts on the Veppankulam station's page and 152 on TNAU's variety page. The
  app shows 140.
- **ALR 2.** The Aliyar Nagar station and TNAU's plantation crops page both name Tiptur Tall as the
  parent; its variety page says Arasampatti Tall, in text that matches the ALR 1 page. Yield is 109
  nuts at the station and 140 on the plantation crops page. The app shows 109.
- **Kalpasree yield.** 55 nuts in Bulletin 91 and 90–107 on CPCRI's variety page, both from root
  wilt areas. None is shown.
- **King Coconut flowering.** The 60 months rests on one Sri Lankan study, seen only as a search
  extract. A second source was not found.

### Kept, but not confirmed by either source

Left as they were, so a later review knows to look for a source: entomopathogenic nematodes for
red palm weevil, Bt spray for black-headed caterpillar, *Cryptolaemus* and soapnut for coconut
mealybug, neem cake and *Beauveria* for termites, and germination in 90–150 days.

### Gaps (left unchanged)

- **Watering by soil** is still one figure. The palm page states the others (3–4 days on sand, 7–8
  on loam, 9 on silty clay).
- **Bearing age by care.** The flowering ages are the early end of published ranges for well-kept
  palms. A neglected or rainfed palm will be later; the grower can postpone the first check.
- **Regional yield.** Published averages come from research stations, not Kanyakumari homesteads.

## Long crops: planting, harvest season, ratoon and replacement, 30 December 2026

The planting calendar covered one-season crops only, and a long crop's harvest was one date worked
out from its planting. `src/config/longCropCalendar.ts` now holds what the sources say about crops
that stay for years, or for most of one.

### Source and rule

- **Source.** The Crop Production Guide, Horticulture (`tnau_horticulture_guide`), unless another id
  is named. "Page" below is the page of its PDF.
- **Chapter before table.** The guide also has a table of fruiting seasons (PDF pages 357–358). Where
  a crop's chapter and the table disagree, the chapter is used.
- **No figure, no prompt.** A dash means no source was found and the app says nothing.
- **Expiry.** An expired review hides planting advice. It does not stop harvest prompts on trees the
  grower already has.

### Figures

| Crop | Page | Plant in | Harvest months | First harvest | After that |
| --- | --- | --- | --- | --- | --- |
| Mango | 19 | Jul–Dec | Mar–Jun | – | – |
| Banana | 21 | Nov–May, by land and variety | – | 12–15 months | up to 2 ratoons: Poovan, Monthan, Rasthali |
| Guava | 43 | Jun–Dec | Feb–Jul, Sep–Jan | 2–3 years | – |
| Pineapple | 45 | Jul–Sep | Mar–Jun, for a ratoon | 18–24 months | 2 ratoons, Mauritius 4 |
| Chikoo (sapota) | 45 | Jun–Dec | Feb–Jun, Sep–Oct | – | – |
| Papaya | 48 | Jun–Sep | – | – | replace after 24–30 months |
| Pomegranate | 50 | Jun–Dec | Oct–Jan | – | – |
| Jackfruit | 53 | Jun–Dec | Mar–Jul | 5 years graft, 8 seedling | – |
| Indian Jujube | 53 | Jul–Aug | Oct–Nov | – | – |
| Amla | 55 | Jul–Aug | Jan–Feb, Aug–Sep | – | – |
| Orange, Sweet Lime | 31 | Jul–Sep | – | 5 years | – |
| Custard Apple | 357 | – | Sep–Nov | – | – |
| Jamun | 358 | – | Aug–Sep | – | – |
| Wood Apple | 358 | – | Jan–Mar | – | – |
| Passion Fruit | 358 | – | Jun–Jul, Sep–Oct | – | – |
| Star Fruit | 358 | – | Jul–Sep, Nov–Feb | – | – |
| Fig | 358 | – | Feb–Sep | – | – |
| Avocado | 68 | – | Aug–Sep | – | – |
| Mangosteen | 62 | Jun–Jul | Apr–Jun, Aug–Oct | – | – |
| Breadfruit | 175 | – | Feb–Mar, Jun–Aug | 5–6 years | – |
| Tamarind | 197 | Jun–Nov | Mar–Apr | 4–6 years | – |
| Cashew | 217 | Jun–Dec | Mar–May | 3 years | – |
| Cocoa | 221 | Jun–Jul, Sep–Oct | Apr–May, Nov–Dec, every 10–15 days | 3 years | – |
| Arecanut | 238 | Jun–Dec | – | 5 years | – |
| Betel Leaf | 244 | Nov–Feb | – | – | – |
| Black Pepper | 181 | Jun–Dec | Nov–Mar | 3 years | – |
| Cardamom | 184 | Jun–Dec | – | 3 years | – |
| Clove | 191 | Jun–Dec | – | 6 years | – |
| Nutmeg | 193 | Jun–Dec | – | 4–5 years graft, 7–8 seedling | – |
| Cinnamon | 195 | Jun–Dec | May, November | 4–5 years | – |
| Ginger | 189 | May–Jun | – | 8–9 months | – |
| Turmeric | 185 | May–Jun | – | 9 months | – |
| Tapioca | 156 | Apr rain-fed, any month irrigated | – | 9–11 months | – |
| Elephant Yam | 157 | Apr–May | – | 8–9 months | – |
| Taro | 160 | Apr–Jun rain-fed, any month irrigated | – | 6–8 months | – |
| Drumstick PKM 1, PKM 2 | 130 | Jul–Oct | – | – | cut back to 90 cm, harvest again in 4–5 months, 2 ratoons |
| Ivy Gourd | 174 | – | – | – | replace after 3 years |
| Jasmine | 265 | Jun–Nov | Malli Mar–Oct, Mullai Apr–Nov, Jathi Malli May–Oct | – | – |
| Crossandra | 269 | – | – | – | replace after 3 years |
| Arali | 275 | Jun–Jul | – | – | – |

Leaf crops: curry leaf is first cut at 10–12 months, then every 4 months, and every 3 months from the
fourth year; mint after a month; basella (Pasalai Keerai) after two. Brinjal is picked every 4–5 days
(`tnau_brinjal`).

### Spacing

The guide's spacing is on Today's **Plant for years ahead** tiles, and the catalog and plant pages now
use it too. Where the guide gives a range, the pages hold one figure from inside it. The last column is
what the app said before 30 December 2026, where that changed. A crop with wider rows shows both
distances (`rowSpacingCm`). `longCropCalendar.test.ts` keeps the two in step.

| Crop | Guide | Catalog page | Before |
| --- | --- | --- | --- |
| Mango | 7–10 m | 8 m | – |
| Banana | 1.5–2.1 m, by variety | 1.8 m | 3 m |
| Guava | 5–6 m | 5 m | – |
| Pineapple | 30 cm in rows 60 cm | 30 cm in rows 60 cm | 60 cm |
| Chikoo | 8 m | 8 m | – |
| Papaya | 1.8 m | 1.8 m | 2.5 m |
| Pomegranate | 2.5–3 m | 3 m | 4 m |
| Jackfruit | 8 m | 8 m | 10 m |
| Indian Jujube | 7 m | 7 m | 6 m |
| Amla | 6 m | 6 m | – |
| Orange, Sweet Lime | 7 m | 7 m | 5 m |
| Mangosteen | 7 m | 7 m | 8 m |
| Tamarind | 8 m | 8 m | 10 m |
| Cashew | 7 m | 7 m | 8 m |
| Cocoa | 3 m | 3 m | – |
| Arecanut | 2.75 m | 2.75 m | 3 m |
| Betel Leaf | 45 cm | 45 cm | – |
| Black Pepper | 2–3 m | 2.7 m | – |
| Cardamom | 2–3 m, by type | 2 m | 1.8 m |
| Clove | 6 m | 6 m | – |
| Nutmeg | 8 m | 8 m | 6 m |
| Cinnamon | 2 m | 2 m | – |
| Ginger | 20 cm in rows 40 cm | 20 cm in rows 40 cm | 25 cm |
| Turmeric | 15 cm in rows 45 cm | 15 cm in rows 45 cm | 30 cm |
| Tapioca | 60–90 cm | 90 cm | 1 m |
| Elephant Yam | 45 cm in rows 90 cm | 45 cm in rows 90 cm | 90 cm |
| Taro | 45 cm | 45 cm | 60 cm |
| Drumstick | 2.5 m | 2.5 m | 3 m |
| Jasmine | 1.25 m | 1.25 m | 1.2 m |
| Arali | 2 m | 2 m | 1.5 m |

- **Mango** can also be planted at 5 m or closer, with heavier pruning. The conventional 7 or 10 m is used.
- **Tapioca** is 60 cm rain-fed, 75 or 90 cm irrigated, and 90 cm in Kanyakumari, which is the one used.
- **Pepper** is 2–3 m, and 3 m for Panniyur 1. **Cardamom** is 2 m Malabar, 2.4 m Vazhukka, 3 m Mysore.
- **Banana** is 1.8 m for Robusta and Nendran and 1.5 m for Dwarf Cavendish on garden land, 2.1 m for
  Poovan, Monthan, Rasthali and Ney Poovan on wet land, and 3.6 m for hill bananas grown with coffee.
- **Ginger** is 40 x 20 cm irrigated. Rain-fed, on raised beds, it is 20 or 25 cm each way.
- **Bed templates** (`guildTemplates.ts`) carry their own closer spacing and are not changed.
- **An edited catalog entry** keeps the spacing saved with it, old or new.

### Where sources disagree

- **Cocoa.** TNAU's web page gives September–January and June–August, the guide April–May and
  November–December. The guide's months are used, with the web page's picking interval.
- **Rambutan.** The guide gives June–August in one place and September and December in another. No
  season is used.

### Figures from outside Tamil Nadu

**Banana ratoon timing** (8–10 months to the next bunch) is from a report on TNAU's site that
describes organic farms in Maharashtra. The guide says which varieties are ratooned but not when the
next bunch is ready. The app names the region in the advice it shows.

### Gaps (left out, no source found)

- **Harvest months:** Arecanut, Cardamom, Clove, Nutmeg, Orange, Sweet Lime, Rambutan, Lemon.
- **Nothing at all:** Water Apple, Soursop, Batoko Plum, Lychee, Citron, Palm Tree (palmyra),
  Hibiscus, Rose, Ixora and the timber trees.
- **Lemon.** The guide's chapter is for acid lime (*Citrus aurantiifolia*), a different species from
  the app's Lemon, so none of it is used.
- **Lemongrass and mint oil.** The guide's lemongrass is the oil crop, a different species from the
  kitchen one, and so is its oil mint. Lemongrass keeps the app's own 14 days; mint uses the guide's
  figure for the kitchen species.
- **First harvest of mango, chikoo, pomegranate, amla and jujube** is not stated, so the catalog's
  own `yearsToFirstHarvest` decides when a young tree is first asked about.
- **Zones.** The guide gives one statewide season for each crop. Kanyakumari may run earlier or later.

## Wrong reference data corrected, 31 December 2026

A check of all 142 catalog crops, the planting calendars, the bed templates and the organic recipes
against each other and against official sources. The horticulture guide below is TNAU and the
Directorate's *Crop Production Guide, Horticulture Crops 2020*. Where another TNAU page disagrees
with a crop chapter in it, the chapter wins.

### Pet safety

| Crop | Was | Now | Source |
|---|---|---|---|
| Mint | safe | toxic | [ASPCA: Mint](https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants/mint) |
| Purslane | safe | toxic | ASPCA plant list, *Portulaca oleracea* |
| Karpooravalli | safe | toxic | [ASPCA: Spanish thyme](https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants/spanish-thyme), *Coleus amboinicus* |
| Cocoa | safe | toxic | [Merck Veterinary Manual: chocolate](https://www.merckvetmanual.com/toxicology/food-hazards/chocolate-toxicosis-in-animals), hulls and beans |
| Sweet Lime | safe | toxic | ASPCA lists [orange](https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants/orange), [lemon](https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants/lemon) and [lime](https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants/lime); sweet lime itself is not listed |
| Chilli | safe | toxic | The same species as Capsicum, already marked toxic |

Most of the other crops marked `petToxicity: false` were never checked, so the page now says "Not
listed as toxic" in a neutral colour instead of a green "Safe for pets". Nutmeg and Clove could not
be checked against a source.

### Organic input recipes and rates

| Item | Was | Now | Source |
|---|---|---|---|
| Jeevamrutha, per acre | 200 kg dung, 200 L urine, 40 kg jaggery, 40 kg flour, 4000 L water | 10 kg, 10 L, 2 kg, 2 kg, 200 L | MANAGE natural farming material; NITI Aayog manual |
| Jeevamrutha rate on its input page | 200 L a hectare | 200 L an acre | same |
| Beejamrutha | per cent of land, seed soaked 8–12 hours | for 10 kg of seed, coated and dried in shade; one tenth of the lime | MANAGE, for 100 kg of seed; TNAU Technical Bulletin 3 agrees on the method |
| Panchagavya | per cent of land, water missing, 21 days | one batch with its water, 30 days | TNAU organic farming page |
| Vermiwash | per cent of land, no source | one 200 L drum, collected after 30 days, diluted 1:5 | Horticulture guide |
| Farmyard manure | 5–10 t/ha | 25 t/ha | Horticulture guide, most vegetables |
| Compost | 2–4 t/ha | 1–3 kg/m², which is 10–30 t/ha | The app's own bed preparation steps |
| Neem cake against nematodes and white grubs | 500 g/m² | 250 g/m² | The app's own nematode page (200–300 g/m²) |

Only Jeevamrutha is spread over land, so only it scales with the farm. The 5% Panchagavya soil
drench and the 1:10 vermiwash spray were dropped, as no source was found for them. The guide's own
neem cake rates are lower still (25–40 g/m² in most chapters, 100 g/m² for one nematode case), so
250 g/m² is an upper figure for small beds.

### Long crops: planting season, time to harvest and stage

The catalog page's planting season is now the same text as the planting months in
`LONG_CROP_RULES`, for all 31 crops that have them, and a test keeps the two in step. Before, 15 said
"Year Round" and 8 gave the wrong months (Amla said October–February; the guide plants it in
July–August). Time to harvest follows the same rules:

| Crop | Was | Now |
|---|---|---|
| Banana | 270–365 days | 365–455 (12–15 months) |
| Pineapple | 150–180 days, which is from flowering | 545–730 (18–24 months from planting) |
| Tapioca | 240–300 | 270–335 (9–11 months) |
| Ginger | 210–240 | 240–270 (8–9 months) |
| Turmeric | 240–270 | 270 (9 months) |
| Elephant Yam | 200–270 | 240–270 (8–9 months) |
| Taro | 180–270 | 180–240 (6–8 months) |
| First harvest, Orange | 4 years | 5 |
| First harvest, Sweet Lime | 3 years | 5 |
| First harvest, Cocoa | 4 years | 3 |
| First harvest, Arecanut | 6 years | 5 |
| First harvest, Cinnamon | 3 years | 4 |

**Stage.** A tree's yearly cycle has one fruiting stretch counted from an estimated flowering month,
so 19 trees read as "Dormant" in months the guide harvests them. A bearing tree now shows "Fruiting"
in every sourced harvest month. The dormant text for these trees no longer says to cut watering back;
ginger and turmeric, which do die back, keep it.

**Harvest season.** The add-plant form filled a plant's harvest season from its planting season. It
now uses the sourced harvest months, or planting months plus crop length, and stays empty for a tree
no source dates.

### Tree feeding

The app fed fruit trees every 30–90 days. The guide manures them once or twice a year. The amount is
farmyard manure a year for a grown tree; where there are two rounds, half goes on each time.

| Tree | Was | Now | Amount | Guide PDF page |
|---|---|---|---|---|
| Mango | 60 days | September–October | 50 kg | 19 |
| Chikoo | 60 | September–October | 50 kg | 45 |
| Orange, Sweet Lime | 60, 45 | October | 30 kg | 31 |
| Arecanut | 60 | January–February | 10–15 kg | 238 |
| Indian Jujube | 90 | February–March, after pruning | 50 kg | 53 |
| Amla | 60 | March–April, after pruning | 10 kg | 55 |
| Guava | 45 | March and October | 50 kg | 43 |
| Jackfruit | 60 | May–June and September–October | 50 kg | 53 |
| Cashew | 90 | June–July and October–November | 50 kg | 217 |
| Cocoa | 45 | April–May and August–September | not given | 221 |
| Nutmeg, Clove | 60 | June–July and September–October | 50 kg | 193, 191 |
| Tamarind | 90 | twice a year: with the monsoon, then at flowering | 25 kg, and 2 kg neem cake | 197 |

- The guide's sweet orange chapter also gives nitrogen in March. That round is fertiliser only, so it
  is not a manure reminder.
- Cashew has one round (October–November) in the guide's east coast areas, "wherever possible" two.
- **Not changed:** the coconut tree, which has its own manure calendar.
- **Gaps:** Pomegranate (30 kg, no months given), Lemon, Papaya, Custard Apple, Jamun, Wood Apple,
  Passion Fruit, Star Fruit, Fig, Avocado, Mangosteen, Breadfruit, Rambutan, Water Apple, Soursop,
  Lychee, Citron, Batoko Plum and Palm Tree. They keep the app's own interval. Black Pepper (10 kg
  before the south-west monsoon), Jasmine (10 kg in November and June–July) and Cinnamon (20 kg, no
  months) are not on this schedule either.

### Vegetables: sowing months, spacing and first harvest

Source: the Crop Production Guide 2020, vegetable and spice chapters. Where TNAU's home-garden page and
the guide's crop chapter disagree, the chapter wins. The Today calendar keeps the home-garden page's
sowing months; its days and distances now match the catalog page, and tests hold them together.

**First harvest**

| Crop | Was | Now | Source |
|---|---|---|---|
| Ladies Finger | 30–35 days | 45–60 | National Horticulture Board, okra (okr003.pdf); the guide gives no first-harvest day |
| Cluster Beans | 30–35 | 45–100 | Guide: early varieties from 45 days, late ones from 100 |
| Cowpea | 60–65 | 40–50 | Guide: tender pods |
| Fenugreek | 45–50 | 20–25 | Guide: greens |
| Palak | 50–55 | 30 | Guide: first leaves one month after sowing, crop lasts 3 months |
| Radish | 25–30 | 45–60 | Guide: whole crop in 45–60 days |
| Shallot | 80–100 | 70–90 | Guide |
| Yam | 180–240 | 270–300 | Guide: greater yam, 9–10 months |

Growth stages for these crops, and for Beetroot and Garlic, now run as far as the harvest days. The
length of each stage is the app's own estimate; only the total is tied to a source.

**Sowing months (plains)**

| Crop | Was | Now |
|---|---|---|
| Cabbage | Winter (Jan–Feb) | August–November |
| Cauliflower | Winter (Jan–Feb) | September–February |
| Carrot | Winter (Jan–Feb) | August |
| Beans | Year Round | October–November |
| Capsicum | Year Round | September–February |
| Coriander | Year Round | June–July and October–November |
| Pumpkin | SW Monsoon | June–July and December–January |
| Snake, Ridge and Bottle Gourd | SW Monsoon | July and January |
| Watermelon | January–March | November–December |
| Muskmelon | January–March | November–February |
| Shallot | Winter (Jan–Feb) | April–May and October–November |
| Green Peas | Oct–Feb | February–March and October–November |
| Lablab Bean (pandal) | SW Monsoon | July–August; bush types all year |
| Sweet Potato | SW Monsoon | June–July and September |
| Yam | SW Monsoon | March–June |
| Fennel | Oct–Feb | October–November |
| Potato | Winter (Jan–Feb) | October–November; mainly a hill crop |
| Garlic | Winter (Jan–Feb) | Hills only (1,200–2,600 m), so it is never shown as in season for the plains |

**Spacing**, plant distance x row distance in cm: Snake, Ridge and Bottle Gourd 200 x 250; Bitter and Ash
Gourd 150 x 200; Pumpkin 200 x 200; Cucumber 60 x 150; Watermelon 90 x 250; Muskmelon 60 x 250; Lablab on a
pandal 200 x 300; Ladies Finger 30 x 45; Tomato and Chilli 45 x 60; Cluster Beans and Cowpea 15 x 45; Beans
and Cabbage 30 x 45; Cauliflower 45 x 60; Knol Khol 25 x 30; Green Peas 10 x 45; Carrot 5 x 30; Beetroot 10 x 30;
Radish 10 x 15; Potato 20 x 45; Sweet Potato 20 x 60; Onion and Shallot 10 x 45 (both sides of each ridge); Garlic
8 x 15 (guide 7.5); Fennel 30 x 60; Coriander and Fenugreek 15 x 20; Palak 10 x 20.

- **Closer spacing the guide allows:** Tomato PKM 1, Paiyur 1 and COTH 2 at 45 x 30; bush Lablab at 30 x 60;
  CO 1 Dolichos at 100 x 100.
- **Not changed:** the guide's whole-crop lengths are longer than the app's harvest days for Carrot
  (100–120, app 70–90), Potato (120, app 80–100), Beetroot (120, app 90–100) and Cabbage (120 in the plains,
  app 80–100). The guide gives them beside yields, not as harvest days.
- **Bed templates** keep their own closer spacing.
- **Gaps:** no sowing month in the guide for Ash Gourd or Knol Khol, and no chapter for Broccoli.

### Names and bed templates

- **Elephant Yam** is சேனைக்கிழங்கு (the guide's crop name list: "Shenaikizhangu"). The app had
  கருணைக்கிழங்கு, which is a different tuber, both as the Tamil name and as a variety. Its varieties are
  now the two the guide lists, Gajendra and Sree Padma. "White Yam" went too: the guide files it under
  *Dioscorea*, not here. Gajendra comes from Andhra Pradesh and
  Sree Padma from CTCRI in Kerala (general knowledge, not the guide); the guide lists no TNAU release.
- **Palak** is *Beta vulgaris* var. *bengalensis* (guide, ICAR), a leafy beet and not true spinach. This
  corrects the 6 September note above, which called it *Spinacia oleracea*.
- **Bed templates** used four names with no catalog row, so plants added from them got no care data:
  Amaranth → Amaranthus, Spinach → Palak, Black Gram (Urad) → Black Gram, Pigeon Pea (Arhar) → Pigeon
  Pea. Plants already saved under an old name keep it; the harvest timeline and crop rotation look them
  up under the new one.
- **Template harvest days** now fall in the catalog's range. They were off for Drumstick (90, now 150),
  Tomato (75, now 65), Brinjal (65, now 60), Chilli (70, now 60), Ginger (180, now 240), Turmeric (210, now
  270), Curry Leaf (180, now 365), Cowpea (55 and 60, now 45 and 50), Radish (30, now 45) and Fenugreek (30,
  now 25).

### What is already saved

Migration 021 carries these corrections to saved catalog entries, trees and feeding tasks, and a
restored backup gets them too. Only a figure still equal to the app's old one changes; the old figures
are listed in `src/migrations/oldReferenceFiguresV21.ts`.

The add-plant form also stored a crop's planting season as its harvest season. A crop with sowing months
now stores none, because its harvest is counted from the planting date.

### Left out of this pass

- **Companion plant lists**: no source found to check them against.
- **Soil pH**: small differences from the guide were left.
- **Variety names** the guide does not list were left, apart from Elephant Yam.
- **Vegetable feeding intervals**: the guide's doses are for fertiliser by crop stage and do not turn
  into a home-garden interval.
