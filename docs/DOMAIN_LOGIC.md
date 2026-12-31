# Domain Logic

The Today seasonal experience supports all 38 Tamil Nadu districts. Other older features may still carry Kanyakumari-specific defaults; do not let those defaults enter Today guidance.

## Agro-Climatic Zone System

Season logic and watering multipliers are parameterized by zone config rather than hardcoded. Zones no longer carry seasonal pest tips: Today's seasonal guidance comes from the reviewed `config/todaySeasonalAdvisories.ts`, and the unreviewed per-zone `seasonalPestAlerts` (read only by the retired `getSeasonalPestAlerts`) were removed.

- **Zone definitions**: `src/config/zones/` — each zone exports an `AgroClimaticZone` object.
- **Legacy default zone**: `HIGH_RAINFALL_ZONE` (Kanyakumari) remains for backward compatibility outside Today.
- **Zone registry**: `src/config/zones/index.ts` — `getZoneById(id)`, `getZoneByDistrict(district)`, `DEFAULT_ZONE`.
- **Today consumer pattern**: Resolve the saved district with `resolveActiveZone()` and pass the result explicitly. An unknown or missing district must display setup guidance, never use the legacy default.
- **Adding a new zone**: Create a new file in `src/config/zones/`, register it in `src/config/zones/index.ts`.

### Season Model

Every Tamil Nadu zone uses the IMD meteorological boundaries: Winter (`cool_dry`, Jan–Feb), Pre-monsoon (`summer`, Mar–May), SW Monsoon (Jun–Sep), and NE Monsoon (Oct–Dec). Crop pattam/window labels are separate planting-rule metadata and are not season names.

### Catalog growing-season vocabulary

`GROWING_SEASON_OPTIONS` (`src/utils/plantLabels.ts`) drives the catalog's Growing season picker and variety season pills. It uses the season model's English names, not Kharif/Rabi, which Tamil Nadu farmers don't use: Year Round, SW Monsoon (Jun–Sep), NE Monsoon (Oct–Dec), Winter (Jan–Feb), Summer (Mar–May), and three combinations. Each option carries its pattam as `description` (the picker's second line, e.g. "Aadi pattam"), plus a Tamil-script `tamilLabel` that is reserved for the Phase G toggle and not rendered yet.

- Retired values (`Kharif (Jun–Sep)`, `Rabi (Oct–Jan)`, …) live in `LEGACY_SEASON_VALUES`. `normalizeSeasonValue()` maps them onto the new ones, and migration 015 rewrote the stored catalog overrides.
- `growingSeason` is still free text. Many bundled profiles say e.g. `Southwest Monsoon (Jun–Sep)`. Display it with `growingSeasonLabel()`, which falls back to the raw text instead of blanking it.
- `mapSeasonTextToIds()` (`src/utils/plantingNow.ts`) still recognises `kharif`/`rabi` in old text. `Winter` maps to `cool_dry` only, while `Rabi` and `Cool Dry` also imply `ne_monsoon`.

### Catalog rows, varieties and harvest figures

- **One row per crop.** A cultivar or a type of the same species is a variety, not a row: Long Brinjal is a Brinjal variety, French Beans a Beans one, Red Banana a Banana one, Yardlong Beans a Cowpea one, and there is one `Coconut` row whose varieties are the palm types (migration 017). The old names stay as search aliases and share the survivor's photo.
- **Built-in names are fixed.** A bundled plant's catalog name cannot be edited (its pests, photo and care data are keyed by it); the local name goes in `tamilName`. Saving rejects any alias of an existing plant (`findDuplicatePlantName`).
- **Harvest shown to farmers.** For `fruit_tree`, `coconut_tree` and `timber_tree`, `daysToHarvest` is fruit development (Mango "90–150 days"), so the list and Quick Info show `yearsToFirstHarvest` instead when set — "First harvest in 5 years". Everything else reads "Harvest in 55–70 days". A `0–0` range means "not applicable" and is shown as nothing.
- **Rows adopted from users' own entries.** Lychee, Citron, Batoko Plum and Broccoli were added as rows because gardens grow them (migration 018 moves existing entries onto them). Their care figures are general horticulture, not TNAU-reviewed. Known unmodelled gap: lychee needs a cool, dry spell to flower and often stays barren in the Kanyakumari plains. The description says so, but nothing zone-aware suppresses its flowering or harvest estimates.
- **Linked pests and diseases** a farmer adds on a catalog entry (`customPests` / `customDiseases`) are also listed on each garden plant's care guide, after the built-in ones (`withLinkedNames`).

### Today planting and advisory model

- `tamilNaduPlantingCalendar.ts` is the source-reviewed rule registry. Rules carry zone scope, establishment action, window, conditions, maturity measured from that action, evidence IDs, and review date. Days and spacing must match the crop's catalog page (tested); where TNAU's home-garden page and the guide's crop chapter disagree, the chapter wins.
- Evidence expires closed: Today hides recommendations when the review date has lapsed.
- Citations live in `TODAY_AGRONOMY_EVIDENCE` and are mirrored in `docs/tamil-nadu-reference-audit.md`. In the app they surface on the catalog plant detail screen, which every Today crop tile opens; the Today card itself prints no source line.
- Trees and slow crops come from `longCropCalendar.ts` instead, through `getLongCropTiles` (`src/utils/longCropTiles.ts`), and get their own row, **Plant for years ahead**. It lists every crop whose planting months include this one in the farm's zone, soonest to close first, with the guide's spacing and the wait to the first harvest where a source states it. A planting note (banana, tapioca, taro) is printed under the row. The row stays in a month with no one-season crop, and is held back until the district is set.
- `todaySeasonalAdvisories.ts` contains non-diagnostic risk rules. A rule must match the resolved zone, current season, and an active host crop.
- Seasonal possibilities never enter `FarmAlert` as `pest_spotted`; that stream is reserved for actual observations.
- Missing values remain omitted. Images are illustrative and are never diagnostic evidence.

---

## Plant Classification — three axes, deliberately separate

A plant is classified three different ways, and conflating them is what made the
old catalog pills read wrong.

| Axis | Type | Lives in | Answers |
| --- | --- | --- | --- |
| **Care model** | `PlantType` | persisted as `plant_type`; care defaults, pest sets, task cadence | *How do I look after it?* |
| **Browse group** | `CatalogGroup` | `src/config/plants/catalogTaxonomy.ts` | *What do I harvest it for?* |
| **Habit + tags** | `PlantHabit`, `PlantTag` | same file | *What shape is it, and what else is it good for?* |

- **`PlantType` is the care model, not a category.** Its eight values include
  `shrub` (a growth habit) and `coconut_tree` (one species), which is why it does
  not make a sensible set of browse pills. It is persisted on every garden plant,
  so its values are a data contract — change it only with a migration.
- **`CatalogGroup` owns the pills**: Vegetables, Greens, Fruits, Spices, Herbs &
  Medicinal, Flowers, Support & Input Plants, Plantation & Timber. Purpose is the
  one axis a farmer and a cook agree on. Every group is mutually exclusive.
- **Creating a catalog entry asks for the group, not the care model.** The new
  entry's *Category* row lists the eight groups; its care model follows from
  `CATALOG_GROUP_DEFAULT_TYPE`, and Fruits alone adds a *Grows as* row (Tree →
  `fruit_tree`, Not a tree → `vegetable`). The chosen group is saved as the
  optional `PlantProfile.group` and passed to `getTaxonomy(name, type, group)`,
  which uses it only when no catalog row matches — so a user-added spice files
  under Spices, not under its care model's Herbs & Medicinal. Entries saved
  before this carry no group and still fall back to `PLANT_TYPE_TO_GROUP`.
- **Tags carry what one hierarchy cannot.** Drumstick is a tree harvested as a
  vegetable; Agathi is green manure, keerai and living fence at once;
  `coconut_intercrop` spans six plants in four groups that together make up a
  Kanyakumari thoppu planting.
- **`cropFamily` is derived, never hand-assigned** — from each care profile's own
  `taxonomicFamily` through `BOTANICAL_TO_CROP_FAMILY`. It drives bed rotation
  (`src/config/beds/cropFamilyRotation.ts`), so only families that hold crops
  grown in a rotated bed get their own value; trees and palms map to `other`,
  which the rotation check treats as "no signal" rather than as a shared family.
- **`catalogTaxonomy.test.ts` is the drift guard.** Adding a plant to the catalog
  without classifying it fails the build — the same discipline the alias table
  earned after three partial copies of it had to be merged.

### Lifecycle

`deriveInstanceLifecycle` reads the catalog's own `lifecycle` first and falls back
to `PlantType` only for a plant with no care profile. The result is persisted as
`lifecycle_type`, so a banana stand and a mango tree are both `fruit_tree` but only
one is `perennial`. Being perennial no longer earns a harvest-leaves task by itself:
see Harvest Readiness.

### When a crop is over

| Lifecycle | While growing | At the end | After that |
| --- | --- | --- | --- |
| Annual, biennial | In Plants | The app asks "Is this crop finished?" | Under Past Crops, by the year it ended. A new season is a new record |
| Perennial, permanent | One record for its whole life | The grower taps Finish, or answers a question below | Under Past Crops |

Records are kept for good, because rotation, harvest totals and photos read them. Nothing closes by
itself: `src/utils/cropFinish.ts` only decides **when to ask**, and the grower answers.

`getCropFinishDue` asks once the days since planting pass the larger of the summed
`growthStageDurations` and `daysToHarvest.max`, plus a margin: 60 days for a crop with a `fruiting`
stage, which is picked for weeks, and 21 days for the rest. So tomato is asked about after 140 days,
onion after 126 and amaranthus after 59. **The margins are the app's own, not a TNAU figure**, and
decide nothing but when a question appears. It stays quiet after a harvest in the last 21 days, for 30
days after "Still growing", and when the planting date is unknown.

Ginger, turmeric, tapioca, taro, elephant yam, sweet potato, garlic and shallot are perennial in the
catalog but lifted whole after one season, so `isSeasonalCrop` names them and they are asked about too.
Their `lifecycle_type` is left alone, as the catalog's own word for the plant.

Today shows the three questions that have waited longest, these and the ones below
(`MAX_CROP_FINISH_ALERTS`); Past Crops lists every crop past its season. A crop being asked about gets no "Harvest overdue" card, which would be the same question.

### Ratoon and replacement

A long crop is not over after a harvest, so it is asked something else. `src/utils/longCropEnd.ts`
decides when, from the ratoon and life figures in `src/config/longCropCalendar.ts`:

| Question | Asked | Crops |
| --- | --- | --- |
| Keep it as a ratoon? | Once its harvest is over, up to the source's number of ratoons | Banana Poovan, Monthan, Rasthali; pineapple; drumstick PKM 1 and PKM 2 |
| Time to replace it? | After the last ratoon | The same crops |
| Time to replace it? | Past the age the source replaces it at | Papaya 30 months; ivy gourd and crossandra 3 years |

- **When a harvest is over.** A bunch or a fruit: the day it is logged. Drumstick, picked for weeks: 21
  days after the last picking. With no harvest logged: once the harvest window has passed.
- **Keep as ratoon** (`startRatoon`) writes `ratoon_number` and `ratoon_started_on` on the same record,
  and clears a pinned stage. The growth stage and the harvest window count from `cropStartDate`, which
  is that date. The plant's own age (watering, replacing) still counts from `planting_date`. The start
  is the harvest date for banana and pineapple, and the day of the answer for drumstick, which is cut
  back then.
- **Replace** opens the Finish sheet on "Replaced", then the add form filled in from the old plant.
- **Still growing** is the same 30-day wait as for a one-season crop.
- **Other banana varieties** get a quiet "Keep as a ratoon" button once harvested, with no question: the
  source names only the three above.
- A pineapple ratoon has no months of its own in the source, so it is dated by the next March–June season
  at least six months on. The six months is the app's own margin.

### What to plant next

`getSmartNextCrops` (`src/config/beds/bedPlantCatalog.ts`) starts from the bed type's crops, drops what is
already there, last season's family and bad neighbours, then splits the rest by the planting calendar for
the farm's zone:

- **Plant now**: the crop's sourced months, from `TAMIL_NADU_PLANTING_RULES` or `longCropCalendar.ts`,
  include this month. For a resting bed it is the month the rest ends.
- **Also suits this bed**: no planting month on record, and the page says so. With no district set, or
  the sources due a review, every crop lands here.
- A crop whose months are over, or that the zone does not suit, is left out.

A tap opens the plant form with the crop and bed filled in. A finished crop's page links to its bed.

## Plant Helpers

`src/utils/plantHelpers.ts` contains important domain behavior for:

- Expected harvest dates
- Companion planting
- Pest and disease suggestions

Coconut has its own module, `src/utils/coconutCare.ts`, over three data files in `src/config/`:

- `coconutCultivars.ts`: palm type, origin, months to first flowers and published yield per variety, each with a source. `origin` starts with the place; the palm page shows it, and so does the variety picker (`buildVarietyPickerItems`), whose search reads it. Every variety on the catalog row needs a row here (tested). `resolveCoconutPalm` also reads abbreviations, crosses and the plain Dwarf / Tall / Hybrid labels; anything else counts as a tall palm, and the plant page says so.
- `coconutCalendar.ts`: work by month, filtered by whether the palm bears and is irrigated.
- `coconutNutrients.ts`: deficiency signs and organic corrections.

`getCoconutAgeInfo(plantingDate, variety)` gives the stage and the first-harvest date (first flowers plus 12 months). Ages count whole calendar months (`calendarMonthsBetweenKeys` in `farmDate.ts`), so the label, stage, manure share and first-harvest date all turn over on the anniversary itself. `getYearsOld` counts the same way for every plant. It returns **no care intervals**: those come from the Coconut care profile, like every other plant.

`src/utils/plantCareDefaults/` (directory module — type defaults, variety lists, per-category override shards in `overrides/`, pruning data; assembled by its `index.ts`) provides:

- Plant care profiles
- Pruning techniques
- Static pruning defaults

---

## Season Helpers

`src/utils/seasonHelpers.ts` functions accept an optional `zone?: AgroClimaticZone` param. They default to `DEFAULT_ZONE` for backward compatibility.

Season resolution, season labels and watering frequencies are all zone-aware.

---

## Care schedules (water and prune)

Each plant's recurring water and prune tasks start from the base interval in its
care profile (`wateringFrequencyDays`, `pruningFrequencyDays` in
`plantCareDefaults/`). The plant document stores the interval the farmer chose;
when it stores none, `resolveCareInterval` falls back to the built-in profile for
the variety, then the plant type.

- **Watering** is the base interval × the zone's season multiplier for the plant's
  space type (`wateringMultipliers`), rounded, minimum 1 day. The multiplier
  applied at a completion is stored on the plant (`last_watering_multiplier`), so
  a cycle keeps the length it was given when the calendar crosses a season.
- **Young trees** water on their profile's establishment schedule
  (`establishmentWateringFrequencyDays` for `establishmentYears` from planting)
  before the bearing interval applies. `wateringBaseForAge` in
  `utils/plantWatering.ts` is the one place that decides: the Care Plan due date,
  Today's status and the completion schedule all read the base through it, and the
  season multiplier then applies as usual. It only ever shortens the interval. A
  farmer's own shorter interval is kept, and `frequency_days` keeps the bearing
  figure. Mango and Coconut carry one (TNAU: mango grafts "every day" for two
  years, then every 10 days after fruit set; coconut seedlings "once in 4 days"
  for two years, then every 5 days on sandy loam).
- **Feeding a fruit tree** follows the guide's manuring months (`manuring` in `LONG_CROP_RULES`,
  `utils/manuring.ts`), once or twice a year. The next round is stored on the first day of its months; a
  round given up to 30 days early counts, and a missed one is not owed. While its months are open it is
  due today, not late, and it is late only from the day after they end. `withOpenFeedings` in
  `taskSchedulingLogic.ts` moves the date for display where tasks enter the Care Plan and Today; the
  moved date is never saved. It applies only while the
  plant's interval is the guide's own (365 or 180 days): an interval the farmer set, or a task they
  made by hand, keeps counting days.
- **Pruning** is the bare interval: no season multiplier.
- **One calendar.** Due dates are farm (IST) date keys. The season a watering
  falls in and the "days since watered" count behind Today's status are both read
  on that calendar too, never the device's, so a phone set to another timezone
  agrees with the Care Plan around midnight and on season-boundary days.
- **Every plant type can get a prune task**, so both plant forms show the pruning
  control for every type, with the interval sync will actually use
  (`scheduledPruningDays` in `utils/carePlanDisplay.ts`). A profile without
  `pruningFrequencyDays` gets no prune task. Root crops, Turmeric, Ginger and
  Sesame are among them.
- `careScheduleIntegrity.test.ts` checks every built-in profile: watering 1–30
  days, pruning 7–365 days or none, no prune interval beside a "No pruning" tip,
  and only real months in the pruning windows.

### Known gaps

- **Prune tasks ignore the pruning months.** A prune recurs on its interval from
  the last pruning (or planting), not in the window its guidance names, so a
  Mango's "Jan–Feb" shaping prune can fall due in the monsoon. Anchoring prune
  tasks to the named months would be a scheduling feature, not a fix.
- **Only Kanyakumari has watering multipliers.** Every other Tamil Nadu zone uses
  a neutral 1.0 all year (`tamilNaduZones.ts`). A Coimbatore summer is not
  shortened and a delta monsoon is not stretched. No reviewed figures exist yet,
  and Kanyakumari's are not borrowed.

---

## Harvest Readiness

What prompts a harvest depends on how the crop is picked:

| Crop | Prompted by | Late? |
| --- | --- | --- |
| Coconut tree | Its `harvest` task, every 45 days once it bears | After its due date |
| Leaf crop (mint, curry leaf, tulsi, perennial greens) | Its `harvest_leaves` task | After its due date |
| Tree with sourced harvest months | Its season, every year, once old enough | Never |
| Crop lifted or cut once (ginger, banana, onion) | Its window from planting | After the last day |
| Anything else | Nothing | – |

- **Leaf crops** are named in `src/utils/leafHarvest.ts`. Older builds gave the task to every
  perennial, so `desiredCareTasks` still lists it, switched off, for the rest; migration 020 did the
  same for saved plants. The first task waits for the crop's own first cut. A perennial herb or green
  the grower added has no catalog entry and keeps the task.
- **Windows** come from `getHarvestWindow` (`src/utils/harvestWindow.ts`), the one rule read by the
  Care Plan's harvest round, Today and the plant page. A `season` window comes round every year from
  `longCropCalendar.ts`; a `crop` window is counted from planting, using the sourced months or the
  care profile's `daysToHarvest` range.
- **Where they show.** A season is one line on Today's season card ("In harvest season") and a row in
  the harvest round. Only a one-season crop raises a `harvest_due` alert, calm while its window is open
  and late after it closes.
- **Logging a harvest** clears a season until next year, or until the next picking where a source
  gives an interval (cocoa, brinjal). A crop picked every few days is ready only on the day.

`isHarvestSatisfied` in `src/utils/harvestStats.ts` now covers harvest *tasks* only: it is the
backstop for a completed task whose new date is still queued offline.

A harvest reaches these from either write path: the journal entry the
farmer logs, or `last_harvest_date` stamped when a harvest task is completed.
Creating a harvest journal entry also stamps the plant and closes any
already-due harvest task through `markTaskDone` (`applyHarvestSideEffects` in
`src/services/journal.ts`), so recording a harvest one way is not invisible to
the other.

### Regional scope — a known gap

**Harvest dates are zone-blind.** The sourced seasons are one set for all of Tamil
Nadu. Neither `calculateExpectedHarvestDate`
(`plantHelpers.ts`) nor `getDaysToHarvestRange` (`timelineHarvest.ts`) receives a
district, zone, or sowing window, so the same crop predicts the same harvest date
in the Nilgiris and in Kanyakumari. The readiness constants —
`READY_WITHIN_DAYS` (7), `HARVEST_HORIZON_DAYS` (30),
`CUT_AND_COME_AGAIN_INTERVAL_DAYS` (14), the `harvest_leaves` cadence of a leaf
crop with no sourced one (`LEAF_HARVEST_INTERVAL_DAYS`, 14), and the 55–75 day fallback range — are fixed values with no
agronomic citation and no zone parameterisation.

`TAMIL_NADU_PLANTING_RULES` (`src/config/tamilNaduPlantingCalendar.ts`) already
holds source-reviewed `maturityDays` per crop **per establishment window**,
anchored to sowing or transplanting and carrying evidence ids with an expiry —
and no harvest code consults it. Note the two are not interchangeable as they
stand: a planting rule's maturity is measured from its own action (Brinjal
transplant, 45–60 days), while a care profile's `daysToHarvest` is not
anchored to one. Reconciling them is tracked as **G5** in
`docs/IMPLEMENTATION_ROADMAP.md`.

**Nine rows carry hand-authored harvest windows.** Knol Khol, Lablab Bean,
Winged Bean and Sword Bean (`vegetable`), and Water Spinach, Ponnanganni Keerai,
Vallarai Keerai, Manathakkali Keerai and Mustard Greens (`spinach`) had botanical
identity but no agronomy, so they fell through to bare type defaults and browsed
as "Annual · Annual". `src/utils/plantCareDefaults/overrides/tamilNaduAgronomyGaps.ts`
now gives them a full care profile. Its `daysToHarvest` figures come from TNAU
and Tamil Nadu home-garden practice and each names the establishment action it is
anchored to (sowing, cutting or slip) in a comment — but they are **not**
zone-parameterised and carry **no evidence id or review expiry**. None of the
nine appears in `TAMIL_NADU_PLANTING_RULES`, so unlike the crops there they have
no per-establishment-window maturity to reconcile against. Closing that is part
of **G5**.

What *is* regionally grounded: coconut stages and bearing ages
(`coconutCare.ts`, from CPCRI and TNAU figures), and
`getDefaultHarvestSeason`, which returns a long crop's harvest months or a named
Tamil Nadu season. A crop whose page gives sowing months gets none: those months
are not its harvest, which is counted from the planting date.

**A palm's harvests run on its task, never on `expected_harvest_date`.** The
task exists from the day the palm is saved, dated to its first ripe nuts, then
repeats every 45 days (`harvest_frequency_days` overrides it) from the later of
`last_harvest_date` and `last_climbing_date`. The stored date is the first
harvest only, so on an old palm it is years past; Today, Harvest Ready and the
plant page ignore it for `coconut_tree`.

Until that gap is closed, harvest date estimates are presented only where the
crop's own maturity data exists — an unrecognised variety shows no estimate
rather than one inherited from its plant type.

**`daysToHarvest` on a perennial means planting-to-first-crop.** Because
`calculateExpectedHarvestDate` takes the midpoint of the range for every type
except `fruit_tree`/`coconut_tree`, a perennial herb that stores its
season-length instead promises a first harvest years early. Black Pepper
carried the 180–270 day spike-to-ripe-berry window and was corrected on
6 September 2026 to 1095–1460 days, matching the Cardamom precedent
(900–1095). The season-length figure belongs in `growthStageDurations.fruiting`.
`yearsToFirstHarvest` is set alongside it, but is read only for fruit and
coconut trees, so on a herb it is display-only.

## Care Plan field timing

### Best-time windows

`TASK_BEST_TIME` in `src/utils/taskTimeWindow.ts` is the one table behind the
small clock chip on each Care Plan card and the "Best time" row of the task
detail sheet. It is general organic-gardening field practice for hot, humid
Tamil Nadu conditions — not a sourced agronomy claim, and not zone- or
crop-parameterised:

| Task | Window | Why (shown in the detail sheet) |
|---|---|---|
| Water | Before 10 AM | Less water is lost to heat and wind in the cool morning |
| Water set for evening | After 4 PM | Suits plants that wilt in the afternoon heat |
| Spray | After 4 PM | Organic sprays such as neem break down in strong sun; bees are less active |
| Fertilise | After watering | Feed on moist soil so roots take it up and do not burn |
| Harvest / Harvest Leaves | Before 9 AM | Produce stays fresh; leaves are crisp before the sun wilts them |
| Transplanting | After 4 PM | Seedlings settle overnight with less wilting |
| Prune | Dry weather | Cuts heal faster and fungus spreads less |

Repot, mulch, weeding and cultivating carry no window. The farmer's own
`preferred_time` wins: a clock window that clashes with it (a harvest set for the
evening) is dropped and the card names the farmer's time instead. Condition
windows (`slot: 'any'`) never clash.

### Time bands (the Care Plan's default layout)

With Group by set to **Time of day** (the default), today's open work is laid
out in three bands. Each task goes into the band of its window
(`taskTimeBand`):

| Band | Holds | Subtitle |
|---|---|---|
| Before 10 AM | `slot: 'morning'` — water, harvest | Water while it is cool… |
| Any time | `slot: 'any'`, no window, or an afternoon preference | Fertilise after watering… |
| After 4 PM | `slot: 'evening'` — spray, transplanting, evening watering | Neem breaks down in strong sun… |

- **NOW marker.** The band holding the farm clock carries a "NOW · h:mm" chip
  (`currentTimeBand`). The clock is IST: before 10:00 is morning, 10:00–15:59 is
  "any", and from 16:00 is evening. The device timezone is ignored.
- **Inside the morning band.** It holds the plots' rain banners, each prefixed
  with its plot name, and the folded **Harvest round** card: "N ready · Pick
  before 9 AM · K are N days late". Opened, the round lists each crop with
  **+ Log**, then **Harvest soon** (upcoming checks), which folds behind its own
  row.
- **Card chips.** Cards in a time band drop their best-time chip, because the
  band already says when.
- **Harvest appears once.** A `harvest` / `harvest_leaves` task that the round
  shows (`HarvestReadyItem.taskId`) is left out of Catch up, the time bands,
  later days and a picked day; search still finds it. Its **+ Log** completes
  the task, as ticking its card used to, and opens the journal harvest form for
  the yield. A crop with only a farmer-set date has no task, so **+ Log** just
  opens the form. The progress card counts these crops as "N to harvest", not
  as tasks.

The bands sit in this order:

1. A **picked day**, when there is one, with **+ Add**.
2. **Catch up** (overdue), ordered by priority (critical → low) and then by days
   late. With more than two tasks it folds to the two most urgent, with a
   **+N more overdue** row (or a tap on the header) to open the rest.
3. Today's three time bands.
4. Later days, folded one per day.
5. **Done today**.

Later days come from a rolling window of today and the next six days
(`upcomingTasks` in `useCalendarData`), not a Sun–Sat week. Past days cannot be
picked: late work is already under Catch up.

### Rain-moved watering

Each plot section on the Care Plan shows that plot's own forecast
(`buildPlotRainBanner` in `src/utils/plotRainMove.ts`), because rain is local. It
looks at today and the next two days for the first day with at least
`RAIN_MOVE_MIN_MM` (10 mm, by the rounded figure it shows). Only when there is
none does it take the first day with at least showers (`SHOWERS_MM`, 2.5 mm), so
light rain today cannot hide a soaking tomorrow:

- under 10 mm the banner says the rain is too light and watering stays as
  planned;
- at 10 mm or more, the plot's water tasks due on that day can be moved — the
  farmer taps **Move N**, nothing moves on its own — to the rain day plus
  `RAIN_MOVE_DAYS` (2), through the same `computeSkipDate` rule as a reschedule;
- a forecast over 24 hours old (`RAIN_MOVE_MAX_FORECAST_AGE_MS`), kept by a phone
  that has been offline, still shows its rain but offers no move, because a
  watering put off for rain that never comes leaves the plants dry. The age is
  read off the clock (`useOldForecasts`);
- **Undo** puts the moved tasks back on their previous due dates for the rest of
  the session.

In the time layout, every plot's banner sits in the Before 10 AM band and is
prefixed with the plot's name. Grouped by plot, it sits on that plot's
`Today · <plot>` section. In either layout the band stays visible while it has
a banner, even with nothing left due, so **Undo** stays in reach. There is no covered/protected-pot flag yet: a potted
plant under a roof is moved like any other — exclude it by leaving it unmoved
(reschedule the others individually) until such a field exists.

A task card can also carry a Rain or Wind chip (`getTaskWeatherAdvisory` in
`src/utils/taskWeatherAdvisory.ts`). It goes by the weather on the day the work
will be done: the due date, or today for work that is late.

Each limit's source is listed below, under Where the weather numbers come from.

### Planned amounts

`TaskTemplate.amount` is optional free text the farmer writes ("2 kg compost",
"Neem oil 5 ml/L"). Nothing derives or validates a dose — the app does not hold
per-plant dose data — so a card without one simply omits it.

---

## Where the weather numbers come from

The forecast is Open-Meteo's, built from the models of national weather
services, and works the same way for any place. Kanyakumari is only the fallback
for a plot with no pin and no district. The day's words ("Rain",
"Thunderstorm") follow the World Meteorological Organization (WMO) codes as
[Open-Meteo lists them](https://open-meteo.com/en/docs). Each names the most
severe weather of that day.

The limits below are the app's, the same for every place. **Own rule** means no
official figure was found, or the app differs from it on purpose. Do not present
those as official.

| Limit | Value | What it decides | Source |
|---|---|---|---|
| `SHOWERS_MM` | 2.5 mm a day or more | A rainy day: the Rain chip, the light-rain banner, "wet" in the banner, Today's rain line | India Meteorological Department (IMD), ["Rainy Day"](https://imdpune.gov.in/Reports/glossary.pdf) |
| `DRY_DAY_MM` | Under 1 mm a day | A dry day: "dry" in the banner, "<1 mm" on the forecast page. Today's rain line shows only when today is dry | [ETCCDI climate indices](http://etccdi.pacificclimate.org/list_27_indices.shtml), the international definition of a dry spell |
| `HEAVY_RAIN_MM` | 64.5 mm a day or more | "Heavy rain", only for a day that comes without a weather code | IMD, "Heavy rain" (same glossary) |
| `HOT_C` | 35 °C or more | "Hot", in place of clear or cloudy | **Own rule**, an early warning for crops. IMD's "Hot Day" starts at 40 °C |
| `SPRAY_WIND_LIMIT_KMH` | 20 km/h or more | The Wind chip on a spray task | [Western Australia's advice](https://www.dpird.wa.gov.au/businesses/biosecurity/agricultural-standards/chemical-spray-regulations/ensuring-correct-use-of-pesticide/) to spray at 3–20 km/h. The app compares the day's strongest wind, so it errs on the careful side |
| `RAIN_LOOKAHEAD_DAYS` | 3 days | How far ahead to look for rain. The banner counts today as the first day; Today's rain line starts tomorrow | **Own rule**, inside IMD's "Short range forecasts" (1 to 3 days) |
| `RAIN_MOVE_MIN_MM` | 10 mm a day or more | The banner offers to move watering | **Own rule**. Reference water use in the humid tropics is 3–7 mm a day ([FAO-56](https://www.fao.org/4/x0490e/x0490e04.htm)), so 10 mm is about two days of it |
| `RAIN_MOVE_DAYS` | 2 days | How long after the rain a moved watering falls due | **Own rule**, from the same figure |
| `RAIN_MOVE_MAX_FORECAST_AGE_MS` | 24 hours | A forecast older than this offers no move | **Own rule** |

`wateringForecast.ts` also reads `SHOWERS_MM` and `DRY_DAY_MM`. It is built but
not wired in yet.

### How close the temperatures are

"Now" on the forecast page (`temperatureNow`) is a forecast, not a thermometer
reading: the value between the two nearest of the 48 hourly temperatures saved
with the forecast. It follows the farm's clock, also on a phone in another time
zone. When the saved hours run out, the page shows only the day's high and low.

Checked on 25 December 2026 against the thermometers of weather offices and
airports. Each figure is the average miss, whether too warm or too cool.

| Place | Day's high | Day's low | Each hour |
|---|---|---|---|
| Kanyakumari | 1.5 °C | 1.4 °C | Not checked |
| Thiruvananthapuram city | 1.1 °C | 0.9 °C | Not checked |
| Thiruvananthapuram airport | 1.0 °C | 0.7 °C | 0.8 °C; 93% within 2 °C |
| Singapore, three airports | 1.1 °C | 1.2 °C | 1.0 °C; 90% within 2 °C (Changi only) |

- Highs and lows are for 24 September to 23 December 2026, and to 16 December
  for the first two places. The hours are for the last 30 days.
- The forecasts are from Open-Meteo's
  [archive](https://open-meteo.com/en/docs/historical-forecast-api), which joins
  the first hours of each new forecast. Later days, or a copy saved many hours
  ago, can be further off.
- Averaging several weather models was at best 0.2 °C closer, so the app keeps
  the model that Open-Meteo picks for the place.
