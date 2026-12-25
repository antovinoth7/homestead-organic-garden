# Components & Styles Inventory

> For the exact per-file inventory with line counts, see the generated [`docs/CODEMAP.md`](CODEMAP.md)
> (`npm run codemap`). This file explains the conventions and groups components by domain —
> it deliberately avoids hardcoded counts that go stale.

## Styles Architecture

- All styles live in `src/styles/` as separate files. No screen or component has inline `StyleSheet.create`.
- Style files export a `createStyles(theme)` factory function that takes the theme object and returns a `StyleSheet`.
- Exception: `errorBoundaryStyles.ts` exports a static `styles` object (class component, no theme).
- Exception: `floatingTabBarStyles.ts` exports both `createStyles` (tab bar) and `fabStyles` (FAB button).
- Naming convention: `src/styles/<camelCaseName>Styles.ts` matching the screen or component name.
- When adding a new screen or component, create its style file in `src/styles/` following this pattern.
- In screens/components, import and call `createStyles(theme)` — use `useMemo(() => createStyles(theme), [theme])` for larger screens.
- Note: some style files are long (`bedCreationWizardStyles` is over 1,500 lines, `plantFormStyles` over 800) — Grep for the style key you need rather than reading them whole.

## Reusable Primitives (prefer these over rebuilding)

- `CollapsibleSection` — expandable section wrapper
- `ScreenHeader` — standard screen header
- `header/HeaderIconButton` + `header/HeaderSearchField` (`headerActionStyles`) — the search / filter controls of every browse header (Plants, Beds, Journal, Care Plan, Plant Catalog, and `ReferenceBrowseHeader` for Pests / Diseases / Organic inputs). New browse screens must use them rather than restyling their own; see **Header actions** under UI Conventions
- `FloatingLabelInput` — animated label text input
- `ThemedDropdown` — themed dropdown picker
- `FloatingTabBar` (includes `AnimatedFAB` and `FloatingTabBarProvider`) — tab bar with scroll-hide
- `SegmentedTabs` — generic horizontally-scrollable pill tab bar; use for overflowing tab sets. For a small fixed set inside a card (e.g. the Appearance picker in `SettingsScreen`), match the pill visuals with local styles instead — the component's scroller and bottom hairline are meant for full-width tab bars.
- `FieldHelp` / `FieldLabelWithHelp` — inline help affordances
- `UndoToast` — post-action undo snackbar (plant delete and saved, bed delete, Care Plan ticks). The bar drains by `scaleX`, so drive `progress` with `useNativeDriver: true`.
- `OfflineBanner` (+ `useOfflineStatus`) — connectivity strip above the navigator; shows offline state and pending-sync count from the offline write queue
- `WeatherAttribution` — the links to Open-Meteo and its licence, which the free licence asks for next to the data. It is on the forecast sheet and under the Care Plan's rain banners. Today leaves it out on purpose: the temperatures on each plot card open the sheet. Put it on any new screen that shows a forecast figure without a way into the sheet
- `ErrorBoundary` — class component error boundary
- `VoiceDictation` / `VoiceInputButton` (+ `useVoiceInput`, `useVoiceLocale`) — speech-to-text for existing notes/analysis fields. Default layout is a Tamil/English segmented control with an adjacent mic on its own row above the input; `compact` renders a 28px split `mic | language` pill that sits at the trailing end of a field’s existing label row, costing no extra height (used by `CatalogTextBlock`). Both keep 44px touch targets — compact via outer-side `hitSlop`. The dictation language is app-wide and persisted (`useVoiceLocale`), so every mounted control agrees and the choice survives a restart
- `skeleton/` (+ `useSkeletonPulse`, `skeletonStyles`) — loading placeholders. `Skeleton` is the container: it owns one 0.4 ↔ 1 opacity pulse (held still under Reduce Motion), shares it with every `SkeletonBlock` inside through context, and is the `progressbar` with the `label`. A `Skeleton` nested in another borrows the outer pulse and stays silent, so a composed screen runs one loop and announces once. Ready-made layouts wrap themselves in a `Skeleton`: `SkeletonList` (card rows, `thumb` square / round / none), `SkeletonCards` (card blocks by `SkeletonCardSize`), `SkeletonDetail` (hero + title + chips + sections), `SkeletonForm` (label + field pairs), `SkeletonGrid` (3-across photos), `SkeletonTiles` (one row of stat / suggestion tiles). `flush` drops the list gutter for a host that pads itself. Bespoke shapes pass their own geometry to `SkeletonBlock` from the screen's styles file (Care Plan's `carePlanBandStyles.skeleton*`, `CatalogSkeletonRows`). See **Loading states** under UI Conventions
- `ImageZoomModal` (+ `usePinchZoom`) — pinch-zoom photo viewer
- Modals in `src/components/modals/`: `ConfirmDeleteModal` (shared delete confirmation — use this, not bespoke modals), `AlertDialog`, `DiscardChangesModal` (styled by the `styles` its parent passes in — keep the `discard*` keys in `bedCreationWizardStyles` / `plantFormStyles`), `PhotoSourceModal`, `TaskCompletionModal`, `SkipTaskModal`, `CreateTaskModal`, `PlotEditModal`, `SectionEditSheet`, `LocationReassignModal`, `BedCapacityModal`

## Components by Domain

- **Plant detail sections** (`PlantDetailScreen`, tabs in `src/components/plantDetail/`): `PlantDetailHero` (+ `PlantKeyInfoSection`), `PlantDetailCareSection` (`CareScheduleSection`, `GrowthStageSection` + `GrowthStageTimeline`, `HarvestInfoSection`, `BedContextSection`, `PlantNotesSection`), `PlantDetailInfoSection` (+ `CompanionPlantingSection`), `PlantDetailGuideSection` (`DetailQuickInfoSection`, `DetailCareGuidanceSection`), `PlantPicturesSection`, `PlantHistorySection`; plus `CoconutSection` (stage, first harvest, yield, this month's work, manure, metrics, deficiencies; reads `utils/coconutCare` itself), `PinGrowthStageModal` and the shared `PlantInfoRow`
- **Catalog detail sections** (`CatalogPlantDetailScreen`, `src/components/catalog/sections/`): `PlantInfoSection`, `CoreCareSection`, `GrowingInfoSection`, `PruningSection`, `TolerancesSection`
- **Catalog browse** (`ManagePlantCatalogScreen`): `CatalogBrowseRow`, `CatalogSectionHeader`, `CatalogSkeletonRows` (catalog row geometry on the shared `skeleton/` pulse), `CatalogSearchResultRow`, `RecentSearchChips`, `HiddenPlantsSection`, `CatalogFilterSheet`. The header carries search and a funnel only — `CatalogFilterSheet` owns both facets, the category (an `All` chip plus one per `CATALOG_GROUP_ORDER` entry, `All` being the default) and the grouping mode. The category pill rail that used to sit above the list is gone; the funnel badge counts how many facets are off their default.
- **Reference browse** (`PestListScreen`, `DiseaseListScreen`, `OrganicInputListScreen`): `ReferenceListView` (pests + diseases) and `OrganicInputListView` share `ReferenceBrowseHeader`, `ReferenceFilterSheet` and `ReferenceSectionHeader`, all styled from `referenceBrowseStyles`. The header matches the catalog's — a magnifier that expands in place and a funnel with a badge counting the facets off default; the always-visible search field and the category pill rail are gone, along with `ReferenceFilterChips`. `ReferenceFilterSheet` is the catalog sheet generalised to a declarative `FacetSection[]`, so each domain supplies its own facets: pests and diseases offer Category, Risk now, Treatment effort and Group By (Category / Risk / A–Z), organic inputs offer Category, DIY recipe and Group By (Category / A–Z). Facet logic is pure and lives in `utils/referenceFilters.ts` and `utils/organicInputFilters.ts` (both follow `plantFilters.ts`, counting each facet against every *other* one); state lives in `useReferenceBrowse` / `useOrganicInputBrowse`. Risk reuses `getCurrentRisk` so the chip and `ReferenceListCard`'s "HIGH NOW" badge can never disagree; effort reduces an entry's treatments to the gentlest via `easiestEffort`, so each entry lands in exactly one bucket. There is no count line above the list: the total is stated by the header subtitle, each group by its section header, and each facet by its chip in the sheet. That row also carried the only `FieldHelp` on the per-category descriptions, so nothing surfaced them any more and the `CATEGORY_DESCRIPTIONS` tables have since been removed from `config/*`; if category help is wanted back, the natural home is each category chip's `accessibilityHint`. The hooks take the grouped registry bundle the three screens already build, which is what carries the canonical category order.
- **Plant forms** (`src/components/forms/`, rendered by `PlantFormScreen`): `PlantAddForm` + `AddPlant*Section` (Basics, Placement, CarePlan); `PlantEditForm` + `Edit*Section` (BasicInfo, Location, CareSchedule, Coconut, PlantHealth); the add and edit care sections share `CarePlanSummary`; `FormSectionCard`. The journal entry form's sections live here too (`Journal*Section`, `JournalMoreDetails`, `JournalPestFollowUp`)
- **Beds**: `BedCard`, `BedTopDownMap`, `BedRowLayout`, `BedSuccessionTimeline`, `BedRotationView`, `RotationStatusCard`, `BedContextSection`, `BedFilterSheet`, `BedPlantPickerSheet`, `ClearBedCta`, `PlantEntryResolverSheet`
- **Today screen** (`src/components/today/`): `TodayHeader`, `PlotCarousel` → `PlotCard`, `NeedsActionRow`, `SeasonBlock`, `ForecastOverlay`. `SeasonBlock` closes the screen: season progress, a tappable crop tile per suggestion (a two-column grid of chromeless tiles — a rounded 4:3 `ReferenceThumb variant="tile"` photo with the crop name beneath it, no border or panel, plus days-to-harvest and spacing when the plant profile states them, opening `More → CatalogPlantDetail`), and the seasonal risk on its own warning ground. Free bed space is deliberately not repeated here — the plot cards own that count. Closing windows (`PlantNowRecommendation.closing`) are deliberately not marked visually — the flag survives only in the tile's screen-reader label. Its suggestions come from `config/tamilNaduPlantingCalendar` via `getTamilNaduPlantingWindows` for the farm's resolved zone (in `useTodayBrief`), enriched in `utils/sowNowChips`; with no district, or one outside the reviewed registry, it states why it is empty and links to My Farm, and it says so in words when the review has lapsed or no window is open this month. `PlotCarousel` is the plot block: one plot renders as a plain full-width card, two or more as a snap-paging horizontal rail with the next card peeking and a row of page dots. `PlotCard`'s forecast pill is tinted by `utils/weatherTone` and its context sentence is tagged with the rung `utils/plotBriefLine` picked (`Late` / `Rain` / `Load`); that pill opens `ForecastOverlay`, a full-bleed page (not a route) built in the same card language — today on a `hero*` gradient card that leads with the temperature now beside the day's high and low (the card's own `useMinuteValue` clock moves it; without saved hours only the high and low show), with chance / rainfall / jobs on a raised panel, then one card per following day carrying its condition as a 3px left rail coloured from the same `utils/weatherTone`, never as a tinted card ground. On both inventory tiles the status rows are the tap targets and the totals above them are captions: a health row opens `Plants → PlantsList` filtered to that status and plot, a bed lifecycle row opens `Beds → BedList` filtered to that `BedLifecycle` and plot (route params `lifecycleFilter` / `plotFilter`, applied into each list's own filter sheet so they are visible and clearable). The only unfiltered link is "Add a bed" on the tile that stands in for a plot with no beds.
- **Care Plan** (`src/components/calendar/`, Care Plan 11a: today first, no week row).
  - `CarePlanDateNav`: the header's date line, "‹ Today · Sat, 3 Oct ⌄ ›". It steps one day at a time with no stepping into the past, and the date opens the month sheet.
  - `MonthCalendarSheet` + `MonthCalendarView`: the month grid in a bottom sheet. A dot sits under each day with open work: light for 1–3 tasks, dark for 4 or more, red for today when overdue work is waiting. A legend explains them, and past days are disabled.
  - `CarePlanProgressCard`: "N tasks today", "X of Y done", a progress bar, then "overdue · plots · done".
  - `CarePlanBand`:
    - `CarePlanBandFrame`, the timeline gutter (dot and line) plus the band body, with a tinted panel for Catch up and a picked day.
    - `CarePlanBandHeader`: the select-all box, title, "NOW · h:mm" chip, "+ Add", count and chevron, then the subtitle and the rain banners with their weather credit.
    - `CarePlanBandFooter`: closes a tinted panel (Catch up, a picked day). Under a folded Catch up it carries a slim "+N more overdue / Show less" row.
  - `HarvestRoundRow`: one row of the multi-row harvest-round card. It is the head, a crop with "+ Log", or the "Harvest soon" toggle. "+ Log" completes the harvest task behind the check (`HarvestReadyItem.taskId`) and opens the journal harvest form; that task is not also listed as a card.
  - `CarePlanTaskCard`: the plant or bed is the title, with the job and `amount` on the second line. It carries the best-time chip from `utils/taskTimeWindow`, hidden inside a time band through `showBestTime={false}`. A 5 px type bar turns red with "3d late" when the task is overdue, and the tick is 44 px.
  - `TaskDetailSheet`: subject, editable Amount, Best time with its reason, Done / Skip-Reschedule, and "Done with notes…", which opens `TaskCompletionModal`.
  - Interaction:
    - The tick completes the task at once and shows a 5 s `UndoToast`. The save happens after that window through `usePendingCompletions` / `utils/pendingCompletionQueue`, so Undo drops the batch rather than reversing a write.
    - Tapping a card opens its details.
    - A long press starts selecting: ticks become boxes, and the band select-all and the Skip / Done pill appear.
  - The list model is the pure `utils/carePlanSections.ts`. Its order is: a picked day → Catch up (folded to the 2 most urgent) → today's time bands (Before 10 AM, with the rain banners and the harvest round; Any time; After 4 PM) → later days in the rolling 7-day window, folded one per day → collapsed Done today.
    - Group by Plot / Type / Plant / None swaps the time bands for the older grouped sections, and the harvest round then stands at the top.
  - `CalendarScreen` renders the list through a virtualized `SectionList`. Add new rows as section data, not with `.map()` in a ScrollView.
  - `useMinuteValue` re-derives the current time band each minute while the tab is focused.
  - `useFarmDay` is the farm's current day. Pass it to any memo that depends on "today", so a tab left open overnight moves on when the app comes back; a memo that calls `new Date()` itself keeps yesterday's answer. It is the same object all day, so read an age or a time off `useMinuteValue` instead, as `useOldForecasts` does.
  - Styles live in `carePlanBandStyles`, `carePlanCalendarStyles`, `carePlanTaskCardStyles`, `carePlanSectionStyles` (rain banner) and `taskDetailSheetStyles`.
- **Lists/cards**: `PlantCard`, `JournalEntryCard`, `PlantFilterSheet`. `JournalEntryCard` leads with a headline built from structured fields (`journalEntryHeadline`: "Harvested 12 pcs", "Aphids on leaf") and renders notes only when present; its place chip names the linked plant, else the linked bed (`locationName`/`locationKind`), and an open problem's status chip reads "Active · 6 days" (`daysOpen`). It swipes to Edit/Delete, plus **Resolved** on an unresolved pest/disease entry (`onResolve`) — with a treatment on record, `JournalScreen` first asks "what worked?" and saves `pest_treatment_effectiveness`. A device-local photo that fails to load renders a small square placeholder instead of an empty panel. The filter sheet adds **Plant / Bed** (only places with entries — `collectUsedLocations`; a bed also matches entries on plants growing in it) and, under Pest/Disease, **Open only**; the Open issues tile applies both. `JournalPestFollowUp` (forms) is the entry form's inline "After saving" block for a new unresolved pest entry — mark the plant's health and/or a spray reminder whose interval defaults from the chosen treatment's reference `frequency` (`recheckIntervalDays`) — replacing the post-save Alerts. `JournalFormScreen` guards unsaved input with a `beforeRemove` discard prompt and defaults a new harvest's unit to the plant's last one (`lastHarvestUnit`). `JournalScreen` interleaves day headings (Today / Yesterday / Earlier this week / month) as rows from `utils/journalSections.ts`, keeping one `FlatList`.
- **Locations**: `LocationProfileEditor`

## Custom Hooks (`src/hooks/`)

- Plants list: `usePlantList`. It owns the list's plants and filter locations, revalidates silently on focus and keeps unchanged data. Pull-to-refresh goes past the 30 s cache.
- Plant form: `usePlantFormState` (large — about 110 returned properties), `usePlantFormData`, `usePlantDetail`, `usePlantCatalogManager`
- Beds: `useBedCreationWizard` (+ `bedWizardValidation` helpers), `useBedData`, `useBedDetail`, `useBedOptions`, `useCrossBedStatus`
- Dashboard/calendar: `useTodayBrief` (everything the Today screen shows), `useCalendarData`, `usePendingCompletions` (Care Plan one-tap completion with a delayed save), `useWeatherLocations` + `useWeatherByPlot` (per-plot forecasts), `useOldForecasts` (plots whose forecast is too old to move a watering on), `useFarmCapacity` (the Profile screen's farm config — family count and land, saved through `save`)
- Reference browse: `useReferenceBrowse` (pests + diseases), `useOrganicInputBrowse` — header modes, filter facets and the sectioned list, over the pure utils in `utils/referenceFilters.ts` and `utils/organicInputFilters.ts`
- Misc: `useLocationManager`, `useOnboardingStatus`, `useVoiceInput`, `usePinchZoom`, `useOfflineStatus` (connectivity + pending offline-write count), `useOnReturn` (runs on focus and when the app returns to the foreground), `useFarmDay`

When adding complex data logic to a screen, extract it into a custom hook in `src/hooks/`.

## UI Conventions

- Use `useTheme()` for colors and shared tokens.
- **Loading states**: content that is loading shows `skeleton/` placeholders in the shape of what is coming, never a centred `ActivityIndicator`. Keep the screen's header up when it does not depend on the data (Beds, Bed detail, My Farm, Input recipes). Show the placeholder only while there is nothing to show (`loading && items.length === 0`); a reload over existing data keeps the data. On a list with pull-to-refresh, the first load must not also drive `RefreshControl` (`refreshing={refreshing}` on Plants, `loading && !firstLoad` on Journal), or the spinner and the placeholder show together. `ActivityIndicator` stays for an *action* in progress only: a button's busy state, a "Saving…" modal overlay, `ConfirmDeleteModal`.
- Use `useThemeMode()` for theme mode changes. The only place the user picks the mode is the **Appearance** section at the top of `SettingsScreen` (More → Settings) — a Light / Dark / Auto pill row. Do not add theme controls to other screens.

### Theme (Meadow)

- `useTheme()` returns `lightTheme` or `darkTheme` (`src/theme/colors.ts`) for the resolved mode: the Meadow palette, the app's only theme (the original Garden palette was removed on 2026-12-04). The mode is persisted under `@garden_theme_mode`.
- Both modes have the full `Theme` shape: the colour tokens plus `rule`, `taskColors`, `photoWash`, `heroGlow`, `heroSky`, `style` (shape / type / tab bar tokens, `src/theme/themeStyle.ts`) and `shadows` (CSS `boxShadow` strings).
- Read shape, type and shadow tokens in style factories through `src/theme/styleTokens.ts`: `radius(theme, 'card')`, `border(theme, 'card')`, `shadow(theme, 'card')`, `typeSize(theme, 'title')`, `font(theme, 'bodyStrong')`, `eyebrow(theme)`. Every role has a value (`ThemeStyle` maps are required), so there is no fallback argument; add a role to `themeStyle.ts` rather than hard-coding a value a token covers.
- `font()` sets a per-weight family (Outfit / Figtree, loaded in `App.tsx`) and resets `fontWeight` to normal — spread it **after** any `fontWeight`, and do not add `fontWeight` back on a style that spreads it. Pick the weight through the role (`body`, `bodyMedium`, `bodyStrong`, `bodyBold`, `title`, `display`, `readout`).
- `shadow()` spreads the theme `boxShadow` over a cleared legacy shadow (`shadowOpacity: 0`, `elevation: 0`) — spread it last and do not add `shadow*` / `elevation` props beside it. Section labels use `eyebrow(theme)` (sentence case, 13 / semibold).
- Numbers shown as readings use `mono(theme)` / `monoMeta(theme)` from `styles/typography.ts` — the `readout` face with tabular figures.
- Task colours: `taskColor(theme, type)` (`utils/taskConstants.ts`) — there is no fixed map.
- Text or icons on `primary`, `error`, `info` or `accent` use `theme.textInverse` (dark ink in dark mode), never a literal white. On photo overlays and hero grounds use `heroText`.
- Hero headers: put `<HeroBackdrop />` first inside a hero with `overflow: 'hidden'`; it draws the gradient and soft circles. Text and icons on the hero use the `hero*` colours (see `moreStyles`).
- `FloatingTabBar` draws an inset pill bar, `theme.style.tabBar.inset` from the screen edges and the safe-area bottom.
- Prefer existing themed styles over new hardcoded colors.
- Most screens use safe area insets and refresh on focus; preserve those patterns.
- Main tabs: `Home`, `Plants`, `Care Plan`, `Journal`, `More`.
- Nested stacks exist for Plants, Journal, and More. Keep existing route names unchanged unless you update all callers.
- Providers wrap the app: `ErrorBoundary` → `SafeAreaProvider` → `ThemeProvider`.

### Header actions

Every browse header draws search and filter the same way, through `HeaderIconButton` and `HeaderSearchField`:

| State | Look |
| --- | --- |
| Idle | 44px circle, `primary` fill, 20px icon in `textInverse` |
| Panel open (`active`) | `accent` fill, icon in `primary` |
| Filters applied (`badgeCount`) | Button stays `primary`; `accent` count badge ringed in `tabBarBackground`. Hidden while the panel is open. The label gains ", N active". |
| Query behind a collapsed bar (`showDot`) | `accent` dot, same ring |
| Search open | 44px `primary` chevron, then a `background` pill with a `primary` border |

The fill means "panel open" and nothing else — applied filters are the badge's job, so never recolour the button for them. Care Plan folds a non-default Group By into its badge count for that reason. Collapsing search keeps the query (hence the dot) on every screen except the Plant Catalog, whose results list is tied to the field being open and so clears it.
