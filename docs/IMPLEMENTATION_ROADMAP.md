# Organic Gardening Planner — Implementation Roadmap

> Generated: April 12, 2026
> Last updated: July 5, 2026 — **Post-ship reconciliation (dev→main release delta; no new scope, no schema changes).** All work extends shipped phases. **Phase C extension**: the single `WeatherCard` grew into a location-aware, swipeable multi-plot deck (`WeatherDeck`/`WeatherPlotCard`, `useWeatherLocations`, `config/zones/districtCoordinates.ts` — first concrete step parameterizing the hardcoded-district risk); Today dashboard compacted (active-first progress chips, Garden Health reordering, task list folded into the progress donut). **Phase E extensions**: journal list overhaul (`JournalEntryCard` extraction, swipe edit/delete, grid view dropped); voice dictation extended to all notes/analysis fields via reusable `VoiceDictation` (G10 follow-through); pest/disease history photos with capture-time device-local compression (`expo-image-manipulator` → `utils/imageCompression.ts`) + shared pinch-zoom viewer (`ImageZoomModal`/`usePinchZoom`). Shared `ConfirmDeleteModal` replaced `BedDeleteModal` and the catalog/farm delete flows. **B2 maintenance**: bed wizard/map fixes; first care tasks now scheduled from the planting date with auto-selected care-plan segment (`services/taskSchedulingLogic.ts`). Nav restructure introduced `AuthedStackParamList` (fixes the duplicate nested screen-name warning). Note: four cache-first-paint perf commits were tried and reverted — that approach remains an open want.
> **2026-07-05 (later same day) — Offline write queue + performance pass.** Closed the Critical "No Offline Mutation Queue" risk: `writeOrQueue()` (`lib/offlineWrite.ts`) + AsyncStorage queue (`lib/offlineQueue.ts`, coalescing in `utils/offlineQueueLogic.ts`) + FIFO replay-on-reconnect (`services/offlineSync.ts`) + `OfflineBanner`/`useOfflineStatus`; creates moved to client-generated doc ids across plants/tasks/journal/beds/locations/farmCapacity. Performance: CalendarScreen task area virtualized (ScrollView `.map()` → `SectionList`), `PlantCard` memoized, catalog picker filter allocation fixed, migration runner now skips its per-launch Firestore read via a local schema-version cache.
> **2026-09-21 — Expo SDK 54 → 57 upgrade (platform only; no product scope, no schema changes).** React Native 0.81 → 0.86, React 19.1 → 19.2, TypeScript 5.9 → 6.0, all `expo-*` renumbered to `~57.x`. Two app APIs broke and were fixed (`NavigationBar.setStyle`, `expo-media-library/legacy`); `StyleSheet.absoluteFillObject` was removed in RN 0.85 and rewritten at 11 sites across 9 style files. Deferred follow-ups are tracked in **§9 Post-Upgrade Backlog** below; the lint triage recorded there has since been completed, taking the baseline to 0 errors / 54 warnings.
> **2026-10-09 — Stale-code pass (no product scope, no schema changes).** Removed code nothing ran: 38 never-imported source files (the July dashboard — `DashboardHero`, `NeedsAttentionScroll`, `WeatherDeck`/`WeatherPlotCard`/`WeatherCard`, `TipStrip`, `BedsQuickScroll`, `PrepCard`; old bed and plant-detail pieces; `StatStrip`; the Kanyakumari planting-calendar adapter), ~400 unused style keys, dead exports together with the tests that only exercised them, the zone-level `seasonalPestAlerts` (superseded by `todaySeasonalAdvisories`), and the two unused `@testing-library` packages. Several July 5 items above are therefore gone; in particular, capture-time photo compression has been unwired since 2026-07-17. Complete-but-unwired features were kept and are listed in §9 → Built, not wired.
> **2026-10-13 — Stale-code follow-up.** An import-graph sweep found no more orphaned modules. Removed leftovers: the `heroGlow` / `heroRingTrack` theme tokens (only `DashboardHero` read them); the `ALERT_ICON_KEYS`, `WEATHER_ICON_KEYS` and `PLANT_TYPE_ICON_KEYS` maps, which no production code read (alerts and weather set their icon keys inline, and catalog groups replaced plant types); re-exports that only tests used; and three devDependencies that `eslint-config-expo` already supplies (`@typescript-eslint/parser`, `eslint-import-resolver-typescript`, `eslint-plugin-import`). Stale lint and test baselines in the contributor docs were corrected.
> **2026-11-05 — Performance pass (no product scope, no schema changes).** The Plants tab lagged on return and stalled while scrolling. Causes and fixes:
> - **Refetches**: a stale refetch rebuilt every Plant object and wrote the list to AsyncStorage twice; `getAllPlants` / `getJournalEntries` now reuse unchanged objects (`utils/structuralShare`).
> - **Timers and paging**: `imageExists` leaked a 2 s timer per photo; the list paged with a fake 300 ms "Loading more"; it is now one continuous windowed list behind the new `usePlantList` hook.
> - **Swipeable rows**: `removeClippedSubviews` was silently ON with Swipeable rows (FlatList's Android default); it is now explicitly off on Plants and Beds.
> - **Navigation**: tab presses and Today's links pushed duplicate root screens under React Navigation 7; they now pass `pop: true`.
> - **Re-render cascades**: Care Plan re-ran every task card on every render (an inline search normaliser), every minute (NOW clock) and every focus; Journal filtered and sorted four times per keystroke and double-loaded after a save.
> - **Animations**: undo bars are native-driven.
> - **Refocus**: the bed list, bed options, Today, bed detail, archived plants and input recipes refocus silently and keep unchanged data.
> Lint baseline 51 → 47 (removed effects); tests 182 / 2329.
> **2026-12-02 — Performance pass 2 (no product scope, no schema changes).** An analysis of what the November pass left uncovered; four fixes:
> - **Intl in hot loops**: `farmDateKey` cached strings only, so every "today" read with a fresh `Date` (`calendarDaysOverdue`, `isFutureTask`) ran `Intl.formatToParts` — per task in the Care Plan's priority map, its due-status facets and inside the Catch up sort comparator. The key is now arithmetic (IST is a fixed +05:30; Intl kept for pre-1946 instants), and `formatFarmDate` and the journal card timestamp use cached formatters (`utils/dateFormat`) instead of `toLocale*String`, which builds a formatter per call.
> - **Detail screens**: `getPlant`/`getBed` took three 10 s attempts before their stored fallback (~33 s of skeleton on a stalled link); they now use `CACHED_READ_OPTIONS`, and Plant/Bed detail paint from the in-memory list (`peekCachedPlant`/`peekCachedBed`). Plant detail and the journal list no longer load twice on open.
> - **Today**: a cold start read every brief source three times and every focus rebuilt all plot cards twice; `useWeatherByPlot.refresh` is identity-stable, an unchanged weather refresh changes no state, and cached forecasts keep their identity. A fresh persisted forecast now paints on cold start.
> - **Care Plan**: an unchanged reload re-ran the whole derivation chain; `useCalendarData` and `getTaskTemplates` now keep unchanged objects.
> Lint baseline 47 → 45 (removed mount loads); tests 201 / 2547. Follow-ups (per-key AsyncStorage queue, collection growth) are in `docs/BEST_PRACTICES.md` P-10–P-12.
> **2026-12-08 — Stale-code pass 3 (no product scope, no schema changes).** Import-graph, declaration, style-key, theme-token and props sweeps over what landed since 2026-10-13. Removed: the unused `useMinuteClock` (file renamed `useMinuteValue.ts`); three re-export shims nothing imported; the `coconut` colour token; `toPlantCatalogShape` (the PlantCatalog bridge, whose last reader was an unread memo); work behind hook outputs nobody read — the add-plant wizard's phase/section-status/section-expanded state and `useWindowDimensions` in `usePlantFormState`, the bed fetch and capacity metrics in `useFarmCapacity`, `harvestEntries`, `transcript`, `hasViolations`, `isDone`, the wizard's `reset`; 28 optional props no caller or test passed (e.g. `CollapsibleSection` `sectionStatus`/`autoFilled`, the `helpText` options on `FloatingLabelInput`/`ThemedDropdown`); 25 unused style keys. The capacity engine stays, now listed under §9 "Built, not wired". Lint baseline 45 unchanged; tests 201 / 2538.
> **2026-12-25 — Coconut accuracy pass (schema 18 → 19).** Everything the app does for coconut checked against TNAU's organic package and CPCRI bulletins. Sources, old and new figures and open questions are in `docs/tamil-nadu-reference-audit.md`.
> - **Schedule**: an age table and the care profile filled the same form fields; the profile is now the only source. Migration 019 corrects saved palms that still carry the app's own old numbers.
> - **Harvest**: the task is created with the palm, dated to the first ripe nuts of its variety, and counts from the later of the last harvest and last climb (`harvest_frequency_days` overrides 45 days). A palm's stored `expected_harvest_date` is no longer read, and a postponed harvest of any crop no longer shows as late on Today.
> - **Advice**: 13 pest and disease records corrected, 8 added, Coconut Mite merged into Eriophyid Mite, eleven varieties added (seven of them TNAU releases), each with its origin in the variety picker. The journal's treatments now come from the same records for every crop.
> - **Still open**: per-palm tracking (G9), watering by soil type.
> Lint baseline unchanged at 45; tests 211 / 3758.
> **2026-12-27 — Past crops (no schema changes; two optional `Plant` fields).** Crops that are over now have somewhere to go, and stop acting like growing plants. Rules: `docs/DOMAIN_LOGIC.md` → When a crop is over.
> - **Finish**: any plant, from its page, a swipe or Past Crops, with a reason and a date that can be in the past. A seasonal crop past its season is asked about on Today; nothing closes by itself. Bring back and Plant again undo or repeat it.
> - **Separation**: finished crops no longer show in Plants, beds, pickers, bed counts or harvest prompts.
> - **Bugs fixed**: a restored plant came back finished with no care tasks; deleting a bed deleted its crop history; backups left out plants past the first page holding a deleted one; finishing one crop rested a bed others were growing in; the finish date was a day early before 5:30 AM; a plant saved from the Beds tab left its form open.
> Lint baseline unchanged at 45; tests 217 / 3842.
> **2026-12-31 — Wrong reference data corrected (schema 20 → 21).** Every catalog crop, planting calendar, bed template and organic recipe was compared with the others and with TNAU's Crop Production Guide 2020. Figures, sources and gaps: `docs/tamil-nadu-reference-audit.md` → Wrong reference data corrected.
> - **Safety**: six plants shown as safe for pets are marked toxic, and "Safe for pets" is now "Not listed as toxic". Jeevamrutha, Beejamrutha, Panchagavya and farmyard manure quantities corrected.
> - **Trees**: planting months, years to harvest and stages corrected; 14 fruit trees are fed in the guide's manuring months (`src/utils/manuring.ts`).
> - **Vegetables**: harvest days, sowing months and spacing corrected; the Today calendar and the catalog page are tested to agree.
> - **Names**: bed templates use catalog names, so crops added from them get care data.
> - **Saved data**: migration 021, and the same corrections on restore.
> - **Still open**: companion lists, vegetable feeding intervals and tree manuring with no source, listed in the audit. A tree's feeding is due on the first day of its months, so it reads as overdue from the second day though the months are still open.
> Lint baseline unchanged at 45; tests 228 / 4484.
> **2026-12-30 — Long crops (schema 19 → 20; two optional `Plant` fields).** Crops that stand for years, or for most of one, now follow sourced planting, harvest and replacement figures. Calendar: `src/config/longCropCalendar.ts` (41 crops). Rules: `docs/DOMAIN_LOGIC.md` → Harvest Readiness, Ratoon and replacement, What to plant next. Sources and gaps: `docs/tamil-nadu-reference-audit.md` → Long crops.
> - **Harvest prompts**: a tree is prompted in its season every year, not once in its life. "Harvest Leaves" is for leaf crops only; migration 020 switches it off on saved trees.
> - **Ratoon and replacement**: banana, pineapple and drumstick are asked about a ratoon after harvest, papaya about replacement after 30 months. A ratoon restarts the growth stage and the next harvest.
> - **What to plant next**: a bed's suggestions follow the planting month, and a tap opens the form filled in. Today gets a **Plant for years ahead** row.
> - **Spacing**: 22 catalog figures corrected to the guide, with the row distance where rows are wider apart.
> - **Still open**: crops with no sourced harvest months, listed in the audit; harvest seasons by zone.
> Lint baseline unchanged at 45; tests 225 / 4135.
> Older "Previous:" reconciliation notes: `docs/archive/ROADMAP_ARCHIVE.md`.
> Status: Phase 0 / A / A2 / B / B2 / B3 / B4 / C / D / E / F shipped (Phase B with deliberate deferrals); Phase G–H planned
> Scope: Solo developer, iterative build, Firebase free-tier

---

## Progress Tracker

| Phase                                        | Status         | Shipped    |
| -------------------------------------------- | -------------- | ---------- |
| Phase 0 — Stabilization                      | ✅ Complete    | 2026-04-16 |
| Phase A — Config: Pest & Disease Reference   | ✅ Complete    | 2026-04-18 |
| Phase A2 — Config: Catalog Enrichment        | ✅ Complete    | 2026-04-18 |
| Phase B — Plants                             | ✅ Complete\*  | 2026-06-20 |
| Phase B2 — Bed Management (expanded)         | ✅ Complete    | 2026-05-01 |
| Phase B3 — Farm Setup + Capacity             | ✅ Complete    | 2026-06-06 |
| Phase B4 — Input Recipes + Seasonal Adapt.   | ✅ Complete    | 2026-06-20 |
| Phase C — Home (dashboard overhaul)          | ✅ Complete    | 2026-06-20 |
| Phase D — Calendar                           | ✅ Complete    | 2026-06-20 |
| Phase E — Journal                            | ✅ Complete    | 2026-06-20 |
| Phase F — Settings & Cross-Cutting           | ✅ Complete    | 2026-06-20 |
| Phase G — Tamil i18n                         | ⚪ Planned     | —          |
| Phase H — Advanced                           | ⚪ Planned     | —          |
| Phase A3 — Config: Beneficials + Custom CRUD | ⏭ Deferred     | —          |

> \*Phase B — Plants complete with deliberate deferrals: B.1 `EditBotanicalIdentitySection` (no botanical data source), B.5 (subsumed by B2), B.7 (seed source), B.8 (PlantNowBanner → Phase C); B.10 has pure-logic test coverage (component smoke tests optional). All functional plant features shipped.

> Per-phase delivered detail (Phases 0–F) is in `docs/archive/ROADMAP_ARCHIVE.md`.

---

## 1. Current System Summary

### What's Fully Built (Production-Ready)

| Feature                        | Key Files                                           | Status                                                                    |
| ------------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------- |
| Firebase Auth (email/password) | `AuthScreen`, `firebase.ts`                         | ✅ Rate limiting, token refresh, error handling                           |
| Plant CRUD                     | `plants.ts`, `PlantFormScreen`, `PlantDetailScreen` | ✅ 40+ fields, soft-delete, pagination, image support                     |
| Recurring Task System          | `tasks.ts`, `CalendarScreen`                        | ✅ Auto-sync from plant settings, season-aware watering, batch completion |
| Journal (Multi-Image)          | `journal.ts`, `JournalFormScreen`                   | ✅ 5 entry types incl. harvest, legacy photo compat                       |
| Calendar Views                 | `CalendarScreen`, `useCalendarData`                 | ✅ Week/month, grouping, filtering, swipeable task cards                  |
| Location Management            | `locations.ts`, `ManageLocationsScreen`             | ✅ Parent/child hierarchy, soil profiles (pH, NPK, drainage)              |
| Plant Catalog                  | `plantCatalog.ts`, `ManagePlantCatalogScreen`       | ✅ Type→variety mapping, variety aliases, user customization              |
| Care Profiles                  | `plantCareProfiles.ts`, `plantCareDefaults/`        | ✅ 160+ variety defaults, frequency/soil/fertiliser overrides             |
| Image Storage                  | `imageStorage.ts`                                   | ✅ MediaLibrary (Android), documentDirectory (iOS), migration             |
| Images-Only Backup             | `backup.ts`, `SettingsScreen`                       | ✅ ZIP export/import, filename-based matching                             |
| Theme System                   | `theme/`, 25 style files                            | ✅ Light/dark/system, comprehensive tokens                                |
| Error Infrastructure           | Sentry, `errorLogging.ts`, `ErrorBoundary`          | ✅ Global handlers, structured logging, PII sanitization                  |

### Domain Logic Already Built

| Domain Area                | File                                      | Depth                                                                                                  |
| -------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 4-Season Kanyakumari Model | `seasonHelpers.ts`                        | Month ranges, watering multipliers per space type, 120+ pest alerts                                    |
| Companion Planting         | `plantHelpers.ts`                         | 130+ varieties, 770+ companion pairs, 30+ incompatibilities                                            |
| Pest/Disease Intelligence  | `plantHelpers.ts`                         | Type-specific + 23 crop-specific profiles, 160+ organic treatments                                     |
| Coconut Age-Based Care     | `utils/coconutCare.ts`, `config/coconut*.ts` | 5 stages by variety, first-harvest date, manure by age, monthly work, nutrient deficiencies           |
| Pruning Techniques         | `plantCareDefaults/`                      | 40+ variety-specific guides with seasonal timing                                                       |
| Harvest Date Estimates     | `plantCareDefaults/`, `plantHelpers.ts`   | 100 vegetables/herbs (daysToHarvest range), 23+ trees (yearsToFirstHarvest), growingSeason per variety |

### What's Partially Built

| Feature               | Existing Foundation                                                                                                                 | Gap                                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Harvest Tracking      | `JournalEntry` has `harvest_quantity`, `harvest_unit`, `harvest_quality`, `harvest_notes`; harvests show on the Journal's harvest stat and each plant's History tab (`PlantHistorySection`); readiness shares one rule across Care Plan + Today, and logging a harvest closes its due task | No yield analysis, no income tracking; **harvest dates are zone-blind** — the source-reviewed `maturityDays` in `tamilNaduPlantingCalendar.ts` is not consulted by any harvest estimate (see docs/DOMAIN_LOGIC.md → Harvest Readiness) |
| Companion Planting UI | Functions in `plantHelpers.ts`, surfaces on `PlantDetailScreen`                                                                     | No zone-aware warnings, no intercropping planner                                                         |
| Soil Profiles         | `LocationProfile` has pH/NPK/drainage/soil_type fields                                                                              | Data stored but no recommendation engine, no amendment suggestions                                       |
| Growth Stages         | Static `growth_stage` field on `Plant`, 6 stages defined; `getCoconutAgeInfo()` computes coconut stages from planting date and variety      | No auto-progression, no stage history, no per-variety stage durations, no annual cycling for fruit trees |
| Default Catalog       | `DEFAULT_PLANT_CATALOG` exists with ~100 Kanyakumari crops                                                                          | ✅ Tamil names, descriptions, spacing/yield data enriched (Phase A2). No planting windows yet.           |

---

## 2. Key Problems / Risks

> Reviewed 2026-06-15. Two previously-listed risks are now **resolved** and removed: _No Schema
> Migration System_ (migration runner + `LATEST_SCHEMA_VERSION` = 4 shipped in Phase 0; see
> `docs/SCHEMA_MIGRATIONS.md`) and _Minimal Test Coverage_ (was 2 files; now 155 test files
> spanning utils/config/services/hooks/components). A residual test risk is reframed under Medium.

### Critical

1. ~~**No Offline Mutation Queue**~~ — **Resolved 2026-07-05.** Offline writes now persist to an AsyncStorage mutation queue (`src/lib/offlineQueue.ts` + `writeOrQueue()` in `src/lib/offlineWrite.ts`), apply optimistically to the local cache, and replay FIFO on reconnect (`src/services/offlineSync.ts`, wired in `App.tsx`). `OfflineBanner` surfaces offline state and pending-sync count. Creates switched to client-generated doc ids so optimistic records survive sync. See `docs/SERVICES.md` → Offline Write Queue. Residual: on-device airplane-mode validation pending.
2. **No Onboarding**: Users land on an empty TodayScreen after signup with no guidance (G17, Phase F).

### High

1. **Hardcoded Kanyakumari Constants**: Season boundaries, location defaults ("Mangarai", "Velliavilai"), pest alerts all embedded directly in code. Expanding to other districts requires parameterization. *(2026-07-05: first step taken — `config/zones/districtCoordinates.ts` parameterizes per-district coordinates for the weather deck; season/pest constants still hardcoded.)*
2. **No i18n Infrastructure**: UI screens and components have hardcoded English strings. Tamil support (Phase G) requires extracting every string first; `tamilName` data already exists from Phase A2.
3. **No Full Data Export**: Can export images but not plant/journal/task records — users cannot back up their actual data (G18, Phase F).

### Medium

1. **Direct Firestore Coupling**: Every service imports from `firebase/firestore`. Not a problem now but increases cost of any backend migration (G19).
2. **Large Hook**: `usePlantFormState` returns 120+ properties. Works but difficult to maintain.
3. **Test Coverage Shallow Despite Breadth**: 155 test files exist, but coverage thresholds sit at 30% and only `src/utils` + `src/config` are measured; services/hooks lack emulator-backed tests, and CLAUDE.md rule #7 ("never mock Firestore — use emulator") has no emulator wired into CI. Tighten thresholds and add an emulator harness as the suite grows. _(Resolved 2026-06-20: the date-dependent `growthStage` test flakiness — `computeExpectedGrowthStage`/`computeAnnualCycleStage` dropped a day when run before local noon — is fixed by anchoring "now" to noon for a stable calendar-day count; full suite is now deterministically green.)_
4. **Garden cards ignore a user-added entry's chosen group**: the catalog list, catalog search and Add Plant picker file a user-added catalog entry under its saved `PlantProfile.group`, but `PlantCard` and `plantFilters.groupOf` have no profile access and still call `getTaxonomy` without it — so a user-added spice reads "Herbs & Medicinal" on its garden card and under that type chip. Fix by giving those callers the merged profiles (or the stored group) when a garden screen already loads them.
5. **Care-schedule gaps** (found by the 2026-12-13 watering/pruning audit; see `docs/DOMAIN_LOGIC.md` → Care schedules): prune tasks recur on a bare interval and ignore the months their pruning guidance names; and only Kanyakumari has seasonal watering multipliers, so every other Tamil Nadu zone waters at its base interval all year. Both need reviewed agronomy before code.

---

## 3. Gap Analysis Table

| #   | Feature                                                         | Current State                                                  | Gap Category         | Effort | Impact    | Priority                            |
| --- | --------------------------------------------------------------- | -------------------------------------------------------------- | -------------------- | ------ | --------- | ----------------------------------- |
| G1  | Schema Migration System                                         | None                                                           | Critical             | M      | High      | Phase 0 ✅                          |
| G2  | Default Catalog Seeding (Tamil names, spacing, yield)           | Partial defaults exist                                         | High-Value           | M      | High      | Phase A2                            |
| G3  | Season-Aware Planting Calendar ("What to Plant Now")            | Season model exists, no planting windows                       | High-Value           | S      | High      | Phase C                             |
| G4  | Weather Integration (Open-Meteo)                                | ✅ Shipped (7-day forecast per plot, rain and wind advice)     | High-Value           | S      | Medium    | Phase C ✅                          |
| G5  | Enhanced Harvest Tracking & Yield Dashboard                     | Readiness + logging unified; yearly seasons for long crops; no yield analysis, no zone-aware maturity | High-Value           | M      | High      | Phase B                             |
| G6  | Growth Stage Progression (Auto + Annual Cycling)                | Computed from planting, restarts with a ratoon; no history     | High-Value           | M      | High      | Phase B                             |
| G7  | Multi-Layer / Zone-Based Planting                               | No zone concept                                                | High-Value           | L      | High      | Phase B2 ✅                         |
| G8  | Organic Pest & Disease Advisor (enriched)                       | 160+ treatments exist, no recipes/calendar                     | High-Value           | M      | Medium    | Phase A (done) / A3 (deferred)      |
| G9  | Coconut Individual Tree Tracking                                | Coconut fields exist, per-tree not streamlined                 | High-Value           | M      | High      | Phase B                             |
| G10 | Voice-to-Text (Tamil)                                           | ✅ Shipped (expo-speech-recognition, Tamil + English toggle)   | High-Value           | S      | Medium    | Phase E ✅                          |
| G11 | Journal Tags                                                    | No structured tags                                             | Nice-to-Have         | S      | Medium    | Phase 0 ✅                          |
| G12 | Crop Rotation Planner                                           | No rotation logic                                              | High-Value           | M      | Medium    | Phase B2 ✅ (subsumed)              |
| G13 | Organic Input Recipes (static reference)                        | FertiliserType enum exists                                     | High-Value           | S      | Medium    | Phase A3 (deferred)                 |
| G14 | Seed Source & Variety Log                                       | `plant_variety` exists, no `seed_source`                       | Nice-to-Have         | S      | Low       | Phase B                             |
| G15 | Seasonal Labour Calendar (Farmer's Almanac)                     | None                                                           | Nice-to-Have         | S      | Medium    | Phase C                             |
| G16 | Tamil i18n                                                      | None                                                           | Critical (for scale) | L      | High      | Phase G                             |
| G17 | Onboarding Flow                                                 | None                                                           | High-Value           | M      | High      | Phase F                             |
| G18 | Data Backup (full export/import)                                | Images-only backup exists                                      | High-Value           | M      | Medium    | Phase F                             |
| G19 | Data Abstraction Layer                                          | Direct Firestore coupling                                      | Nice-to-Have         | L      | Low       | Defer                               |
| G20 | Multi-User / RBAC                                               | Single-user `user_id` scoping                                  | Nice-to-Have         | XL     | Low       | Defer                               |
| G21 | Financial Ledger                                                | None                                                           | Nice-to-Have         | L      | Medium    | Defer                               |
| G22 | Land & Plot Mapping                                             | Locations are string labels                                    | Nice-to-Have         | L      | Medium    | Phase H (partially addressed by B2) |
| G23 | Soil Health Recommendations                                     | Profile stored, no engine                                      | Nice-to-Have         | M      | Medium    | Phase H                             |
| G24 | Labour Tracking                                                 | None                                                           | Nice-to-Have         | M      | Low       | Defer                               |
| G25 | Water Management                                                | None                                                           | Nice-to-Have         | M      | Low       | Defer                               |
| G26 | Lifecycle Economics                                             | Age calc exists, no ROI projection                             | Nice-to-Have         | M      | Medium    | Phase H                             |
| G27 | Zone-Aware Config (State-Level Expansion)                       | Hardcoded Kanyakumari                                          | Nice-to-Have         | XL     | Low (now) | Defer                               |
| G28 | Test Coverage (30% minimum)                                     | 155 test files, 30% threshold (utils/config only); suite deterministically green | Critical             | L      | High      | Ongoing 🔄 (raise threshold + emulator)|
| G29 | Pest/Disease/Beneficial Reference (detail pages)                | 160+ treatments exist, no detail pages or browseable reference | High-Value           | M      | High      | Phase A (done) / A3 (deferred)      |
| G30 | Per-Variety Custom Pests/Diseases/Beneficials                   | Static lists only, no user customisation per variety           | High-Value           | S      | Medium    | Phase A3 (deferred)                 |
| G31 | Bed Management                                                  | Free-text `bed_name` on Plant, no bed entity or rotation       | High-Value           | XL     | High      | Phase B2 ✅                         |
| G32 | Farm Setup Screen (cents, trees, families, goals)               | Shipped in `MyFarmScreen` + `FarmConfig`                       | High-Value           | S      | High      | Phase B3 ✅                         |
| G33 | Land Capacity Engine (usable sqm, max beds, food category bars) | `farmCapacity.ts` engine; no screen since 2026-07-26 (§9)      | High-Value           | M      | High      | Built, not wired                    |
| G34 | Full-Year Harvest Guarantee Grid (category × season)            | `calcCategoryPct` + `getPhase3YearPlan`; never shown (§9)      | High-Value           | M      | High      | Built, not wired                    |
| G35 | Organic Input Recipes (personalized by farm size)               | `InputRecipesScreen` + recipe engine + config                 | High-Value           | M      | High      | Phase B4 ✅                         |
| G36 | Seasonal Adaptation + Pre-Monsoon Batch                         | ✅ Done — standalone screen cut; surfaced as TodayScreen cards | High-Value           | M      | Medium    | Phase B4 ✅ (re-homed to Today)     |
| G37 | Dynamic Accumulators (chop-drop tracking, 4 plants)             | None — Agathi, Moringa, Comfrey, Banana with intervals         | High-Value           | S      | High      | Phase B2 ✅                         |
| G38 | Harvest Gap Detector (cross-bed same-guild clearing)            | None                                                           | High-Value           | S      | High      | Phase B2 ✅                         |
| G39 | Cross-Bed Coordinator (6-rule farm-wide rotation check)         | None                                                           | High-Value           | S      | High      | Phase B2 ✅                         |
| G40 | Green Manure Engine (season-correct recommendation)             | None — Sunhemp/Cowpea/Dhaincha by season                       | High-Value           | S      | High      | Phase B2 ✅                         |
| G41 | Two-Tier Task System (bed-level + plant-level)                  | None — all tasks currently plant-level only                    | High-Value           | M      | High      | Phase B2 ✅                         |
| G42 | Interval Conflict Resolution Engine (min-interval wins)         | None                                                           | High-Value           | S      | Medium    | Phase B2 ✅                         |
| G43 | Transition Inputs Prescription (fromFamily → soil prep)         | None                                                           | High-Value           | S      | Medium    | Phase B2 ✅                         |
| G44 | Stacked Alert Cards with Swipe Dismiss                          | None — TodayScreen has basic alert list                        | High-Value           | M      | High      | Phase C                             |
| G45 | Add Plant to Catalog Wizard (standalone)                        | ManagePlantCatalogScreen lacks quick-add wizard from bed flow  | High-Value           | M      | Medium    | Phase B2 ✅                         |

**G5 follow-up**: add planting windows and evidence ids for the nine
keerai/pandal-legume rows enriched in
`src/utils/plantCareDefaults/overrides/tamilNaduAgronomyGaps.ts`. Their
`daysToHarvest` is hand-authored from TNAU and home-garden practice — zone-blind
and with no review expiry, unlike `TAMIL_NADU_PLANTING_RULES`. See
`docs/DOMAIN_LOGIC.md` → Regional scope.

---

## 4. Recommended Architecture Adjustments

### 4.1 / 4.2 — ✅ Shipped (Phase 0)

Schema migration system (G1) and season-config extraction shipped as designed. Details: `docs/archive/ROADMAP_ARCHIVE.md`.

### 4.3 Do NOT Build: Data Abstraction Layer (G19)

**Why defer**: The app has 5 service files. Each is ~200-400 lines. The Firestore SDK coupling is manageable. The abstraction would add complexity without solving a real problem today. The existing `withTimeoutAndRetry()` wrapper already centralizes retry/timeout logic. Only build this when a backend migration is actually planned.

### 4.4 Do NOT Build: Multi-User / RBAC (G20)

**Why defer**: This requires redesigning every Firestore query, security rule, and cache key. It's a fundamental architecture change, not a feature addition. Current single-farmer scope is correct for a personal app. Only revisit if actual multi-farm demand materializes.

### 4.5 Implementation Approach: Screen-by-Screen

This roadmap is organized **screen-by-screen** rather than by feature priority. Each phase targets a specific screen group, bringing it to a "done" state before moving to the next. This approach reduces context-switching for a solo developer and ensures each screen ships polished.

**Order**: Config (More tab) → Plants → Home → Calendar → Journal → Settings → Tamil i18n → Advanced

Shared foundations (types, services, config files) are built in the phase that first needs them. Each phase follows: define types → build/extend services → build/extend hooks → polish screen → write tests.

**Tamil language strategy**: Full-app English ↔ Tamil toggle in Settings (Phase G). No mixing of languages in any screen. Tamil plant names (`tamilName` on care profiles) are DATA and ship with catalog enrichment (Phase A2), but are **only displayed when the user switches to Tamil in Settings (Phase G)**. Until Phase G ships, the UI is English-only.

---

## 5. Phased Roadmap

> **Completed phases (0, A, A2, B, B2, B3, B4, C, D, E, F)** — step tables, delivered notes,
> and verification checklists moved verbatim to `docs/archive/ROADMAP_ARCHIVE.md`.
> Only deferred/planned phases remain below.

### Phase A3: Config — Beneficials + Custom Entry CRUD (F10) — ⏭ DEFERRED (after Phase H)

**Goal**: Beneficials reference as separate More menu item. Custom entry CRUD for pests/diseases/beneficials. Organic input recipes reference. No unified hub screen.

> **Deferred**: Skipping A3 now — Beneficials and custom CRUD are not blocking for Phase B/B2. Will revisit after Phase H.
> **Screens**: BeneficialListScreen (NEW), BeneficialDetailScreen (NEW)

| Step | Feature                                                                                          | Effort | Risk | Dependencies    |
| ---- | ------------------------------------------------------------------------------------------------ | ------ | ---- | --------------- |
| A3.1 | Create `src/config/beneficials/` — kanyakumari.ts (~20 entries), index.ts                        | S      | Low  | None            |
| A3.2 | Define `BeneficialReference` type in `database.types.ts`                                         | S      | Low  | None            |
| A3.3 | Navigation: add Beneficials route to More stack, add menu item to MoreScreen                     | S      | Low  | A3.2            |
| A3.4 | BeneficialListScreen + BeneficialDetailScreen                                                    | M      | Low  | A3.1, A3.3      |
| A3.5 | `customReferences.ts` service — custom entry CRUD in user_settings                               | S      | Low  | A3.2            |
| A3.6 | Custom Entry CRUD UX — add/edit/delete from reference list screens + ManagePlantCatalog modal    | S      | Low  | A3.4, A3.5      |
| A3.7 | Organic Input Recipes reference — static `organicInputs.ts` (Jeevamrutha, Panchagavya, neem oil) | S      | Low  | None — parallel |
| A3.8 | Styles: `beneficialListStyles.ts`, `beneficialDetailStyles.ts`                                   | S      | Low  | A3.4            |
| A3.9 | Tests: `beneficials.test.ts`, `customReferences.test.ts`                                         | S      | Low  | A3.1, A3.5      |

**Verification**:

- More tab shows Beneficials menu item
- ~20 entries browseable with search filter
- Tap "Ladybird Beetle" → BeneficialDetailScreen with Common Species, Why Helpful, How To Attract, Plants To Grow, Pests Controlled
- Custom pest "Snail" can be added, appears in list + available in ManagePlantCatalog care modal

---

### Phase G: Tamil i18n (G16)

**Goal**: Full-app language toggle (English ↔ Tamil) via Settings. No mixing.
**Screens**: All screens

| Step | Feature                                                        | Effort | Risk   | Dependencies                    |
| ---- | -------------------------------------------------------------- | ------ | ------ | ------------------------------- |
| G.1  | i18next + react-i18next + expo-localization setup              | S      | Low    | None                            |
| G.2  | Extract all hardcoded strings from 13 screens + 12+ components | L      | Medium | All Phase A–F features complete |
| G.3  | Tamil translation file                                         | L      | Medium | G.2                             |
| G.4  | Language toggle in SettingsScreen                              | S      | Low    | G.1                             |

**Verification**:

- Toggle to Tamil → all UI strings switch. Toggle back → English. No mixing

---

### Phase H: Advanced (Later)

**Goal**: Deepen domain intelligence, prepare for scale.

| Step | Feature                                                                                                                                                        | Effort | Risk   | Dependencies                             |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------ | ---------------------------------------- |
| H.1  | Crop Rotation Planner (G12) — **Subsumed by Phase B2.10** (rotation engine). Remainder: advanced multi-season rotation planning UI, rotation history analytics | M      | Low    | Phase B2                                 |
| H.2  | Farm Zone Mapping (G22) — **Partially addressed by Phase B2** (beds with dimensions + location_id). Remainder: inter-bed spatial layout, full farm SVG map     | L      | Medium | Phase B2                                 |
| H.3  | Soil Health Recommendations (G23) — pH-based liming/amendment suggestions from LocationProfile                                                                 | M      | Low    | None                                     |
| H.4  | Lifecycle Economics (G26) — maintenance cost vs. yield projection for perennials, replacement ROI                                                              | M      | Medium | Phase B (harvest data, coconut tracking) |
| H.5  | Zone-Aware Config System (G27) — full parameterization for 7 TN agro-climatic zones                                                                            | XL     | High   | Phase 0, Phase G                         |

---

## 6. Feature-Level Breakdown

Feature specs F1–F19 belong to shipped phases and moved to `docs/archive/ROADMAP_ARCHIVE.md`.
F10 (Beneficials + Custom CRUD, Phase A3 — deferred) is also archived; pull it back here when A3 is picked up.

---

## 7. Data & Migration Strategy

### Migration System Design

1. **Version tracking**: `user_settings/{uid}.schema_version` (integer, starts at 0)
2. **Migration files**: `src/migrations/NNN_descriptiveName.ts`, each exports `{ version, name, up(uid) }`
3. **Runner**: `src/migrations/index.ts` — `runPendingMigrations(uid)`:
   - Read current `schema_version`
   - Filter migrations where `version > current`
   - Run sequentially
   - Update `schema_version` after each success
   - Log failures to Sentry, don't crash app
4. **Idempotency**: Each migration checks if transformation already applied before modifying
5. **Batch limits**: Process max 500 docs per `writeBatch()` (Firestore limit)

### Migration Timeline

**See `docs/SCHEMA_MIGRATIONS.md` for what has actually shipped.** That table is kept in
step with `src/migrations/`; this document does not repeat it.

A speculative table used to live here, and it had drifted badly — it still promised
`003_harvestLogs`, `004_growthStageHistory` and `005_plantingZones` long after those
numbers had shipped as `consolidate_plant_profiles`, `backfill_lifecycle_type` and
`repair_farm_config`. Two lists of the same thing is how that happens, so there is now
one.

> **Dropped while planning**: `003_plantingWindows` — planting windows are config data on
> care profiles, not user data needing a migration. `007_journalTags` — already shipped
> in Phase 0.

### Risky Data Changes

- A migration that **creates a collection from existing data** (harvest logs from journal
  entries, say) must not delete the source: the journal entries remain the record and the
  new collection is a materialized view.
- A migration that **seeds or enriches the catalog** must merge with the farmer's own
  customizations rather than overwrite them — the stored overrides in
  `plantProfiles.ts` are user data.

---

## 8. Final Recommendations

> DO NOW / DO NEXT / DO AFTER tranches all shipped — see `docs/archive/ROADMAP_ARCHIVE.md`.

### Farmer-Operations Roadmap (Proposed)

The shipped product is a strong personal cultivation planner. The next product question is
whether it should remain focused on planning a homestead garden or grow into a lightweight
small-farm operations tool. The following proposals capture the highest-value gaps from a
working farmer's point of view without committing them to the active delivery schedule.

#### Recommended sequence

| Order | Proposal                                     | Farmer value                                                     | Initial scope                                                         |
| ----: | -------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------- |
|     1 | Full data backup and portable export         | Protects the farm record and avoids product lock-in              | Versioned archive plus human-readable CSV exports                     |
|     2 | Local task notifications                     | Prevents missed irrigation, treatment follow-up, and harvests    | On-device reminders, quiet hours, and per-task preferences            |
|     3 | Input inventory and application traceability | Controls stock and creates an organic input/application register | Purchases, batches, expiry, stock adjustments, and application logs   |
|     4 | Harvest sales and crop profitability         | Shows which crops and beds actually return value                 | Destination, buyer, price, direct costs, payment state, and summaries |
|     5 | Tamil UI and simplified field workflows      | Makes daily use practical for more farmers and family members    | Typed i18n catalogs, bilingual display, and icon-led common actions   |
|     6 | Soil amendment recommendations               | Turns stored test values into actions                            | Explainable crop-aware recommendations and follow-up tasks            |
|     7 | Irrigation zones and water budgeting         | Reduces unnecessary watering and records source constraints      | Duration-first logs with optional flow/volume estimates               |
|     8 | Family and worker collaboration              | Supports farms operated by more than one person                  | Farm membership, roles, assignment, attribution, and audit history    |

#### 1. Full data backup and portable export

- Extend `services/backup.ts` beyond images to plants, beds, locations, tasks and logs,
  journal entries, farm configuration, catalog customizations, and care-profile overrides.
- Use a versioned, validated manifest; preview record counts and conflicts before import.
- Provide safe replace and merge modes, run migrations after validation, and create a
  pre-import recovery backup before destructive operations.
- Export harvest, expense, input-application, and task history as CSV so records remain usable
  outside the app.

**Done when:** a farmer can move a complete farm to a new device/account-compatible install,
inspect the export without this app, and recover cleanly from an interrupted import.

#### 2. Local task notifications

- Schedule on-device reminders for due/overdue care, active pest or disease follow-up,
  harvest windows, and rain-sensitive work; do not require a paid push backend.
- Use stable notification identifiers so edits replace old reminders rather than duplicating
  them, and reschedule after relevant plant, task, or settings changes.
- Add quiet hours, lead time, category, and per-plot preferences in Settings.
- Keep sensitive notes out of lock-screen text and provide a useful in-app fallback when
  notification permission is denied.

**Done when:** reminders remain correct after task edits, completion, app restart, timezone
change, and periods without connectivity.

#### 3. Input inventory and organic traceability

- Add input items, suppliers, purchases, batch/lot and expiry data, certification notes, stock
  adjustments, and application records.
- Link each application to a plot/bed/plant, task or journal entry, date, dosage, operator,
  reason, and optional evidence photo.
- Offer “record input used” while completing spray and fertilising work, with auditable
  corrections rather than silent edits to historical stock.
- Show low-stock and approaching-expiry warnings and export a printable/CSV organic
  application register.

**Done when:** current stock reconciles from transactions and a farmer can produce a complete
input-use history for any crop and season.

#### 4. Harvest sales and crop profitability

- Add a harvest destination: sold, home use, shared, seed, animal feed, or waste.
- For sales, capture grade, buyer/market, unit price, gross value, transport and other direct
  deductions, and payment status. Preserve journal harvests as the source of truth or migrate
  them idempotently into a dedicated harvest model.
- Summarize yield, revenue, direct cost, and estimated margin by crop, bed, and season.
- Keep this deliberately lighter than general accounting; export transactions to CSV instead
  of building a full financial ledger.

**Done when:** a farmer can answer how much was harvested, where it went, what was paid, what
remains outstanding, and the estimated return for a crop/bed/season.

#### 5. Tamil UI and low-literacy field use

- Add typed English and Tamil message catalogs and a persisted language preference.
- Translate high-frequency field workflows first: Today, care completion, Beds, Plant Detail,
  Journal entry, validation, alerts, and accessibility labels.
- Retain Tamil and English crop-name search, add an optional bilingual display, and localize
  dates, numbers, units, and voice-recognition locale.
- Prefer icon-plus-text actions, large touch targets, short forms, and voice entry for outdoor
  use; translation alone is not sufficient.

**Done when:** the core daily loop can be completed entirely in Tamil without falling back to
an untranslated dialog, validation message, or notification.

#### 6. Soil amendment recommendations

- Preserve soil-test history instead of overwriting the latest pH/NPK/drainage observation.
- Build a pure, tested recommendation engine using soil profile, planned crop/family, bed area,
  and season.
- Return explainable findings, conservative organic amendment ranges, timing,
  contraindications, confidence/limitations, and a suggested retest date.
- Let farmers turn selected recommendations into bed-level work and record the actual input
  applied. Do not present estimated advice as a laboratory prescription.

**Done when:** each recommendation explains the observed problem, proposed action, calculation
assumptions, and follow-up measurement.

#### 7. Irrigation zones and water budgeting

- Link beds to irrigation zones with source, delivery method, schedule, and optional flow rate,
  pump, or valve identifiers.
- Estimate need from crop requirement, bed area, growth stage, recent/forecast rain, soil
  moisture retention, and delivery efficiency, while clearly labeling estimates.
- Record duration, optional volume, observed soil state, skipped-because-of-rain, and
  source-unavailable outcomes during watering completion.
- Remain useful without meters: duration-only logging must be a first-class workflow.

**Done when:** a farmer can see upcoming weekly demand and compare it with recorded irrigation
and rainfall without being required to own a flow meter or sensor.

#### 8. Optional family and worker collaboration

- Introduce farm membership separately from Firebase user identity, with owner, manager, and
  worker roles. Migrate every existing account to a single-owner farm without changing its
  normal single-user experience.
- Add task assignment, completion attribution, short worker notes, invitation revocation, and
  an audit trail for important changes.
- Restrict configuration deletion, backup restore, catalog administration, and financial
  visibility by role; never solve collaboration by sharing one login.
- Design Firestore authorization, offline conflicts, and multi-device tests before enabling
  the user-facing feature.

**Done when:** two devices can safely work on the same farm, each important write is attributable,
and a removed member can no longer read or modify farm data.

#### Scope guardrails

1. Treat this section as **candidate scope**, not an approved commitment; validate each item
   with farmers before assigning it to a phase.
2. Prefer optional progressive fields and quick defaults over bookkeeping-heavy mandatory forms.
3. Every field workflow must remain offline-capable and recover safely from partial sync.
4. Add only the smallest financial features needed for crop decisions; do not become a general
   accounting or payroll product.
5. Introduce collaboration last because it changes authorization, ownership, synchronization,
   migrations, and support expectations across the whole application.

### DO LATER (Phase G–H)

1. **Tamil i18n** — only after all screens feature-complete (extracting strings from moving targets is waste)
2. **Farm mapping remainder, soil recs, lifecycle economics** — deeper domain intelligence (crop rotation moved to Phase B2)

### DO NOT BUILD (Current Stage)

| Feature                    | Reason                                                                                   |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| Multi-User / RBAC          | Rewrites entire data model. No demand from a personal-use app.                           |
| Financial Ledger           | Accounting is a different product. Start with `sale_price` on harvest_logs.              |
| Data Abstraction Layer     | 5 small service files don't justify the abstraction cost. Build when migrating backends. |
| Labour Tracking            | Niche enterprise need. Track worker costs as notes on task_logs for now.                 |
| Water Management Module    | Covered by weather integration + existing watering tasks.                                |
| State-Level Zone Expansion | Build Kanyakumari bulletproof first. Other zones = same template with different data.    |
| Government Scheme Tracker  | External data dependency with no reliable API. Link to websites instead.                 |
| Full Plot GPS Mapping      | String-based zones + bed names are sufficient for half an acre.                          |

### Architecture Principles for All Phases

1. **Schema changes go through migrations** — no more "hope old data works"
2. **New collections follow the existing service pattern** — cache → auth → Firestore → fallback
3. **Domain data is config, not code** — season boundaries, pest alerts, planting windows should be data objects, not inline logic
4. **Static reference data stays in-app** — organic recipes, farmer's almanac, pest reference images are app assets, not Firestore (keeps free-tier viable)
5. **Test new services** — every new service file (`harvests.ts`, `weather.ts`) gets unit tests from day one

---

## 9. Post-Upgrade Backlog

Deferred deliberately during the Expo SDK 54 → 57 upgrade (2026-09-21). None of
these block anything; they are recorded so they are not rediscovered as surprises.
`eslint.config.cjs` points here.

### Lint

- ✅ **Done — the 214 `eslint-plugin-react-hooks` v7 findings were triaged.**
  Five of the six rules are at zero and back at `"error"` in `eslint.config.cjs`:
  `refs` (142 → 0), `preserve-manual-memoization` (8 → 0), `globals` (3 → 0),
  `immutability` (3 → 0), `purity` (2 → 0), plus the pre-existing
  `exhaustive-deps` warning in `CalendarScreen.tsx`.

  All 142 `refs` findings had one cause: `useRef(new Animated.Value(x)).current`
  reads a ref during render. RN 0.86 ships `useAnimatedValue` for exactly this,
  so every site uses it now (`useMemo` for the `Animated.multiply` / `.event`
  variants). Those 17 sites import it from `@/hooks/useAnimatedValue`, not from
  `react-native`: react-native-web does not export the hook, so the original
  `react-native` import passed lint, typecheck and all 155 suites while crashing
  the web bundle at startup in `FloatingTabBarProvider`. The shim is a `useState`
  lazy initializer — same semantics as RN's, without the render-time ref read —
  and `no-restricted-imports` now blocks the `react-native` form. Two needed more: `ZoomableImagePage` — one `ref={zoom.panHandlerRef}`
  attribute marks the whole returned object as ref-carrying, so the handler refs
  are destructured out — and `useCatalogEntryForm`, where the backlog's guess
  that "some may be genuine bugs" was right: `baselineRef` was written during
  render and read from `isDirty`'s memo, so the pruning re-seed could move the
  baseline without the dirty check recomputing and leave the discard prompt
  reading a stale value. It is state now.

- **Remaining: 45 `react-hooks/set-state-in-effect` warnings** (47 until the 2026-12-02 performance pass folded `usePlantDetail`'s and `JournalScreen`'s mount loads into their focus loads; 51 until the 2026-11-05 performance pass removed PlantsScreen's paging reset and mount/refresh loaders and Settings' duplicate mount load; 54 until the Care Plan v7 redesign removed the segment auto-select effect; 53 until the 2026-10-09 stale-code pass deleted the never-rendered `useWeather` and `DraggablePlantRow`), still demoted on
  purpose. The 11 genuine findings are fixed — state that was a pure function of
  other state, written back by an effect, costing a second render per change
  (`usePlantFormState`'s `location` and `coconutAgeInfo`, `PlantCard`'s
  `imageError`, `useVoiceInput`'s availability, `CalendarScreen`'s redundant
  mount reset, and five effects that allocated a fresh empty collection instead
  of bailing).

  The 45 that remain are benign and fall into two shapes:
  - **Prop-to-state sync on open** (~14) — `useEffect(() => { if (visible) setX(prop) }, [visible, prop])`
    in sheets and modals. Clearing these means restructuring each sheet around a
    `key`-prop remount, which is its own piece of work and carries real UI risk.
  - **Async loaders** (~9) — the rule does not model `await`, so it reports the
    call site of an `async` loader whose only synchronous write is a
    `setLoading(true)` that every one of these hooks already initialises to
    `true`. These are false positives.
  The rest are ref-guarded one-shots, monotonic latches and updater functions
  that already bail correctly.

- `docs/ENTERPRISE_AUDIT.md` recommends running lint with `--max-warnings=0`.
  Now partly satisfied — the five promoted rules already fail the build. A
  blanket `--max-warnings=0` still waits on the 45 above.

- **Untested paths touched by this triage.** `usePlantFormState`, `PlantCard`,
  `CalendarScreen`, `usePlantPhotos`, `useCrossBedStatus`, `useWeatherByPlot` and
  `BedLayoutStep` have no direct test coverage, so the behavioural changes above
  were verified by the full suite staying green (155 / 2027 at the time, no snapshot
  movement) plus typecheck — not by tests exercising them. Worth a device smoke
  test of the plant form, the Plants list, the Today screen and the calendar.

### APK size

- ✅ **Done — icon fonts.** Every icon import went through the `@expo/vector-icons`
  barrel, whose entry point (`build/IconsLazy.js`) eagerly `require()`s all 15 icon
  sets despite the name, so all 19 `.ttf` files shipped. Only Ionicons is used.
  Imports now use the `@expo/vector-icons/Ionicons` subpath. Measured with
  `expo export --platform android`: fonts 3.89 MB → 0.37 MB, Hermes bytecode
  7.62 MB → 7.30 MB (glyph maps went too), export total 42.66 MB → 38.82 MB.

- ✅ **Done — ABI packaging. Confirmed by build: 138 MB → 88 MB.** With nothing
  setting `reactNativeArchitectures`, an Expo `"buildType": "apk"` build produces a
  **universal APK carrying all four ABIs**, which was most of the ~106 MB non-asset
  payload. Both build profiles now set it through
  `ORG_GRADLE_PROJECT_reactNativeArchitectures` in `eas.json`: `production`
  (direct-download APK) ships `arm64-v8a,armeabi-v7a`, and a new `play` profile
  ships an app bundle with all four for Play to split. See `DEPLOYMENT.md` →
  Android ABIs.

  Of the 50 MB saved, ~3.8 MB was the icon fonts and the rest the two dropped
  architectures — so the native payload is roughly **23 MB per ABI**. The app was
  verified working on-device after the change.

- ✅ **Done — removed `@react-native-picker/picker`**, a native module with zero
  imports anywhere.

  Current 88 MB breaks down roughly as: 32 MB reference images + ~46 MB native
  (2 ABIs) + ~8 MB Hermes bytecode + ~2 MB other.

- ✅ **Done — dropped `armeabi-v7a` from the direct APK.** `production` is now
  `arm64-v8a` only, expected around 65 MB. Deliberate tradeoff: a 64-bit-only APK
  **will not install on a 32-bit-only device**, and Android surfaces that as a
  generic "app not installed" error — check this first if an install fails on an
  old budget handset. The `play` profile deliberately keeps all four, since Play
  delivers one architecture per device: Play users get the same small download
  with none of the compatibility loss.

- **Open: R8 / resource shrinking — now the best remaining lever.** Nothing sets
  `enableProguardInReleaseBuilds` or `enableShrinkResourcesInReleaseBuilds`, and
  there is no mechanism to — `expo-build-properties` is not installed.

  It shrinks DEX and resources, never `.so`, which looked minor once native code
  was down to one ABI. That undersold it: **on-device size counts the APK plus
  ART's ahead-of-time compilation output**, and dex2oat emits roughly 1.5–3× the
  DEX size into the app's `oat/` directory at install. An 88 MB APK installing at
  119 MB is that ~31 MB of `.odex`/`.vdex`/`.art`. Shrinking DEX therefore saves
  twice — once in the APK, again in what ART generates from it.

  Needs keep rules for Sentry and Hermes reflection (Firebase here is the JS SDK,
  so no native Firebase rules required). Its own branch and a full device smoke
  test, since R8 failures surface at runtime, not build time.

- **Note: install-size growth is expected, not a defect.** Every Android app
  expands on install because of the AOT artifacts above. The bundled reference
  images do not contribute — `REFERENCE_IMAGE_CACHE_POLICY` is `'memory'`
  (`src/config/referenceAssets.ts:44`), so they are never written to disk cache.
  To see the real split on a device:
  `adb shell dumpsys diskstats`, or per-app,
  `adb shell du -sh /data/app/*<package>*/` against its `oat/` subdirectory.

- **Considered and rejected: trimming `assets/reference/` further.** 31 plant images
  no catalog row could reach were removed (253 → 222 files, 32 → 28 MB); the rest
  are statically required and reachable, and at 800×600
  they are already conservative for a full-width × 250 dp hero plus fullscreen
  preview. Tightening the 160 KB ingest cap to ~120 KB would save roughly 7 MB at a
  visible quality cost. Offloading them breaks the offline-first design they exist
  for. See `docs/REFERENCE_IMAGES.md` → Size Budget.

- **Not a size win: `expo-dev-client` in `dependencies`.** It does ship into
  production builds — EAS does not strip it, and Android autolinking has no
  `debugOnly` equivalent (that flag is Apple-only). But `expo-dev-launcher` and
  `expo-dev-menu` swap in a `disableInRelease` source set (32 KB vs 1020 KB / 2.7 MB)
  and mark every heavy transitive `debugOnly`, so the release cost is tens of KB and
  no `.so`. Worth moving to `devDependencies` as hygiene; do not expect bytes.

### Dependencies

- **`@sentry/react-native` v8.** SDK 57 validates against `~7.11.0`, so v8 is
  optional. It raises Cocoa 8→9, the Sentry Android Gradle Plugin 5→6 and
  sentry-cli 2→3, so it needs its own branch and its own device build — never
  combined with an SDK bump, since `metro.config.js` is entirely owned by
  `getSentryExpoConfig` and a failure in either is indistinguishable.
- ✅ **Done — `expo-secure-store` removed** (dependency and `app.json` plugin entry
  together; it had zero imports). Note this does **not** close audit finding H-04,
  which wants auth material moved *into* secure storage rather than left in plain
  AsyncStorage. That remains an open, separate decision — the two positions were
  contradictory and only the unused-dependency half is settled. Note **`expo-font` is not removable** despite also having no direct
  imports: it is a peer dependency of `@expo/vector-icons` and a dependency of
  `expo` itself.
- ✅ **Done — `@testing-library/react-native` + `@testing-library/jest-native`
  removed** (2026-10-09). Neither was imported by any test. Adopting React Native
  Testing Library later (migrating the `react-test-renderer` tests so they load
  real React Native) means adding it back deliberately. See `docs/TESTING.md`.
- Remove `babel-plugin-module-resolver` in favour of the native tsconfig `paths`
  support Expo has had since SDK 50. Low reward, touches module resolution for all
  715 source files — do it in isolation.
- Raise the `eas.json` `cli.version` floor.
- ✅ **Done — `npm audit` high findings cleared** (2026-12-09). All 4 were one
  advisory chain: `@grpc/grpc-js` < 1.13.6 (GHSA-m9gg-hp2v-232j, plus the low
  GHSA-f596-whhp-79r4) under `firebase` → `@firebase/firestore`. Every
  Firestore release through 4.20.0 (`firebase` 13.4.0) still pins `~1.9.0`, so
  `package.json` → `overrides` forces `~1.13.7`: the first patched minor, and it
  dedupes with the `@grpc/proto-loader` 0.7 Firestore already uses (1.14 would
  pull in a second copy). Real exposure was nil. Firestore uses grpc-js only as a
  client — it never calls `getAuthContext` (the high advisory) and never runs a
  gRPC server (the low one) — and only its Node build loads grpc-js at all: the
  React Native build has no reference to it, so it loads under Jest and never
  reaches the app bundle. **Drop the override** once
  `npm view @firebase/firestore dependencies` shows a grpc-js range at or above
  1.13.6. **Never run `npm audit fix --force`**: it "fixes" this by downgrading
  `firebase` to 9.14.0.
- **Accepted: the 23 moderate `glob` / `minimatch` findings**
  (GHSA-c6wh-w8c3-cv3g, GHSA-3g3m-2fjr-6pw4, GHSA-g3hv-75wg-m249,
  GHSA-c859-jr93-m5j4). All sit in dev and build tooling — jest 29's `glob@7`,
  `babel-plugin-module-resolver`'s `glob@9` / `minimatch@8`, and
  `@expo/fingerprint`'s `minimatch@10` — and only ever see this repo's own paths
  and patterns. Three of them show under `npm audit --omit=dev` only because
  `expo` depends on `@expo/fingerprint`, which runs at build time and is not
  bundled. No upstream release fixes them: glob is patched only from 14.0.6
  (jest 30.5 still uses `^13`) and minimatch only from 11.0.8
  (`@expo/fingerprint` 0.22 still uses `^10.2.6`). Cross-major overrides inside
  jest and Expo's build tooling would risk the test run and `expo prebuild` for
  no real gain. The `babel-plugin-module-resolver` removal above clears its share.

### Deprecated APIs still in use

- **Migrate off `/legacy` imports** — `expo-file-system/legacy`
  (`src/lib/imageStorage.ts`, `src/services/backup.ts`, `src/utils/zipHelper.ts`)
  and `expo-media-library/legacy` (`src/lib/imageStorage.ts`). Both still ship in
  SDK 57. **Write tests first**: `imageStorage.ts` and `backup.ts` have no test
  coverage at all and carry the most native surface in the app.
- `Constants.appOwnership` → `Constants.executionEnvironment`
  (`src/lib/imageStorage.ts`). Deprecated but still present in `expo-constants` 57.
- 15 sites pass `pointerEvents` as a prop rather than via `style`. Deprecated,
  still functional.

### Built, not wired

Found by the 2026-10-09 stale-code pass. Each piece is complete — and tested,
unless noted — but nothing in the app calls it. They were kept on purpose:
wiring one in is a product decision, not a cleanup.

- **Photo compression** — `utils/imageCompression.ts` (`compressImage`). Its only
  caller was `PestDiseaseModal`, deleted 2026-07-17; plant and journal photos are
  saved at the image picker's `quality: 0.8` without it. It is the only user of the
  native `expo-image-manipulator` dependency, so either wire it into the photo flows
  or remove both together (a native dependency change needs a new dev build).
- **Forecast-damped watering** — `utils/wateringForecast.ts`
  (`dampWateringMultiplier`) blends the zone's season watering multiplier with the
  cached forecast, read through `getPrimaryForecast` (`services/weather.ts`). Both
  arrived in `30380d0` (2026-08-25) and neither has a caller; task completion
  records `last_watering_adjustment: null`.
- **Pre-monsoon batch tasks** — `getPreMonsoonTasks` (`utils/preMonsoonTasks.ts`)
  over `PRE_MONSOON_TASKS` (`config/organicInputs/seasonalAdaptations.ts`). The
  June 1 onset is Kanyakumari's.
- **Row-level rotation check** — `validateRowRotation`
  (`config/beds/rotationRules.ts`). The bed-level `checkRotationRules` is what ships.
- **Bed-level task generation** — `syncBedTasks` / `syncBedTasksFromPlants`
  (`services/BedTaskResolver.ts`, untested). Its only caller was the bed-tab
  `BedTasksScreen`, removed 2026-06-20 (B2.13); `BED_MANAGEMENT_TAMIL_NADU_AUDIT.md`
  records the missing wizard call.
- **Offline-queue dead letters** — `getDeadLetters` / `clearDeadLetters`
  (`lib/offlineQueue.ts`). Failed writes are parked, but no screen shows or clears
  them.
- **Land capacity engine and 3-year plan** — `calcUsableSqm`, `calcMaxBeds`,
  `calcCategoryPct`, `getPhase3YearPlan` (`services/farmCapacity.ts`, untested).
  Today's FarmHealthCard showed the capacity bars (`0cf6cac`, 2026-06-20) until the
  dashboard consolidation (`fe0c93b`, 2026-07-26) removed the card; the year plan
  was never shown. Until 2026-12-08 `useFarmCapacity` still fetched every bed and
  computed these on each Profile focus for nothing. Rows G33 / G34 above.

- **One-shot auto-archive** — `oneShotArchivePlantId` (`services/taskSchedulingLogic.ts`)
  finishes a `harvest_mode: 'one_shot'` crop when its harvest task is completed. It
  never runs, because nothing writes `harvest_mode`. Left unwired on purpose
  (2026-12-27): the grower chose to confirm the end of every crop.

Re-checked 2026-12-08: every item above it is still unwired.

### Reading only growing plants

`getAllPlants` reads every plant record on each refresh, finished ones included, and
the app filters them out. That is fine at today's size, and past crops only grow by a
season's planting each year. Revisit near 1,000 plant records: a Firestore query for
growing plants alone needs a migration (an equality filter skips documents that lack
the field) and a composite index.

### Documentation debt (pre-existing)

- `.github/copilot-instructions.md` and `docs/CONVENTIONS.md` claimed `commitlint`
  was enforced; it is not in `package.json`. Corrected 2026-09-21 — check for other
  copies.
- **Release version lag.** `CHANGELOG.md` records `[1.2.0] — 2026-04-16` as
  released, but `package.json` and `app.json` both still read `1.1.0`. (The
  heading *order* is correct — Keep a Changelog is newest-first, so `[1.2.0]`
  above `[1.1.0]` is right; an earlier note here called it non-monotonic, which
  was a misreading.) Bumping the manifests is a release decision, not a docs fix,
  and interacts with `eas.json`'s `appVersionSource: "remote"` and the production
  build's `autoIncrement` — decide deliberately.

## Design Decisions (Open for Discussion)

### Coconut Per-Tree Tracking Model

- **Option A**: `tree_number` field on `HarvestLog` linking to existing `Plant` entry — simpler, "harvested 45 nuts from tree #7"
- **Option B**: Separate `CoconutTree` child collection under a parent `Plant` — supports per-tree care schedules
- **Recommendation**: Option A first. Upgrade to B only if farmers need per-tree watering/fertilising differences.

### Farmer's Almanac Location

- **Option A**: Static content rotating monthly on `TodayScreen`
- **Option B**: Dedicated screen in More tab with full-year view
- **Recommendation**: Both — monthly highlight on TodayScreen with "View full almanac" link.

### Voice-to-Text Library ✅ Decided (Phase E)

- `expo-speech` handles TTS only, not STT — not applicable.
- `@react-native-voice/voice` requires dev client (not Expo Go), supports Tamil well.
- **Chosen**: `expo-speech-recognition` — Expo SDK 54 config-plugin support, BCP-47 locale (now on `^57.1.0` following the SDK 57 upgrade)
  control (`ta-IN`/`en-IN`), interim/partial results, on-device + network. Dev client was
  already in use, so the native rebuild is the only extra step.

### Harvest Logs vs. Extended Task Logs

- **Option A**: New `harvest_logs` collection — clean separation, purpose-built fields (sale_price, buyer_market, destination)
- **Option B**: Extend existing `task_logs` with harvest fields — less migration, reuses existing service
- **Recommendation**: Option A. Harvests have fundamentally different data needs (quantity, market, income) that don't fit the task completion model.

## 10. Meadow Theme — Follow-ups

Meadow (2026-11-03) shipped as the default palette. The original Garden palette
and the Settings → Appearance palette picker were removed on 2026-12-04, so
Meadow is the only theme. Every `createStyles(theme)` factory reads radii,
borders, shadows and faces through `@/theme/styleTokens`, so all screens use
Meadow's colours, shapes and Outfit / Figtree faces. Hand-tuned so far: floating
pill tab bar, hero headers (Today, More), dialogs, sheet handle, root-screen
titles, readout numbers and sentence-case section labels.

Still to do against the design handoff (`design_handoff_meadow_theme`):

- **Screens the handoff has not drawn yet**: PlantFormScreen (edit),
  PastCropsScreen, ArchivedPlantsScreen, ManagePlantCatalogScreen, CatalogPlantDetailScreen,
  OrganicInputList/Detail, InputRecipes, Onboarding, Auth. They have the token
  pass only; review them against the card / sheet / dialog recipes.
- **Filter chip "on" state**: the recipe is a solid `primary` fill with
  `textInverse`; the sheets keep the tinted `primaryLight` state because each
  sheet colours its chip icons with `theme.primary` in the component.
- **Photo "soft wash"**: `theme.photoWash` and `shadows.photo` exist but no
  image applies the bottom fade yet.
- **Token roles nothing uses yet** (kept for the recipes above): type `hero`,
  `cardTitle`, `sheetTitle`, `modalTitle`; radius `photo`; border `rule`;
  shadow `sheet` (`src/theme/themeStyle.ts`).
- **Title tracking**: Outfit titles at -0.015em are not applied.
- **Pill segments / track control and the 46×28 switch** from the recipes.
- **Clear-bed and already-scheduled alerts** are still system `Alert`s; the
  handoff suggests the Meadow dialog.
