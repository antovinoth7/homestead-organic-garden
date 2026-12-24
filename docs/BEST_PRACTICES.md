# Best Practices — Organic Gardening Planner

> Companion to `docs/IMPLEMENTATION_ROADMAP.md`. Prioritized, actionable recommendations for
> keeping the app well-crafted for **small organic farmers** in Tamil Nadu / Kanyakumari.
> Last reviewed: 2026-12-02 (performance pass 2: P-3, P-7, P-10–P-12). These are recommendations only — each links to the roadmap gap (Gxx)
> or phase where the work belongs.
>
> Priority key: **P1** = do soon (real user pain or correctness risk) · **P2** = important, schedule
> deliberately · **P3** = polish / long-horizon.

The codebase is already strong: strict TypeScript (`noUncheckedIndexedAccess`), ESLint enforcing
the CLAUDE.md critical rules (no `any`, no inline styles, no color literals, `@/` alias), offline
in-memory + AsyncStorage cache, a schema-migration runner, Sentry, and CI. The items below are the
deltas worth investing in next.

---

## 1. Performance

| # | Area | Current state | Recommendation | Priority |
| - | ---- | ------------- | -------------- | -------- |
| P-1 | Long lists | ✅ **Done (2026-07-05)** — CalendarScreen's task area (the last `.map()`-in-ScrollView holdout) converted to a windowed `SectionList`; all other list screens already used FlatList/SectionList with tuned windowing | Keep new list surfaces virtualized from day one; `getItemLayout` only where row height is fixed. | P1 |
| P-2 | Images | `expo-image` is the standard wrapper; audit confirmed every image uses `cachePolicy="memory-disk"` + explicit `contentFit`, list images add `recyclingKey` | Hold the line on new image call sites. | P2 |
| P-3 | Re-renders | Memoization is broadly in place; `PlantCard` now `React.memo` with id-based stable callbacks; Catalog pickers' per-item `Set` allocation fixed (2026-07-05). 2026-11-05: refetches reuse unchanged objects (`structuralShare`), list props are memoized with FlatList `strictMode`, and Care Plan no longer re-runs every card each minute, focus or keystroke. 2026-12-02: `getTaskTemplates` and `useCalendarData` keep unchanged objects too, so an unchanged Care Plan reload re-derives nothing; cached forecasts keep their identity and an unchanged weather refresh changes no state, so a Today focus no longer rebuilds every plot card twice; a Today cold start reads its sources once, not three times | Keep the large `usePlantFormState` from forcing whole-form re-renders (see A-2); spot-check with the React DevTools profiler when adding heavy sections. | P2 |
| P-4 | Firestore reads (free-tier) | `dataCache` has a 5-minute TTL + request dedup; mutations call `invalidate()` | Keep new services on the cache → auth → timeout/retry → AsyncStorage pattern so reads stay servable from cache. Batch writes. Avoid per-item `getDoc` loops — prefer one query + client filter. | P1 |
| P-5 | Cold start | Migration runner now caches the schema version in AsyncStorage — zero Firestore reads + no token refresh on launch once at `LATEST_SCHEMA_VERSION` (2026-07-05) | Defer non-critical Sentry/integration work until after first paint. Measure TTI on a low-end Android device. | P2 |
| P-6 | List data shape | Some screens compute derived status per render | Push derivations (rotation status, attention reasons, capacity bars) into memoized hook selectors so scrolling never recomputes them. | P3 |
| P-7 | Weak networks | ✅ 2026-10-31: reads with a local fallback reach it after one 10s timeout (was up to 48s); "online" requires NetInfo not to have ruled out internet; token refresh skips offline and backs off; a write that times out is queued (it used to report failure and live only in the SDK's memory cache); Today and Care Plan paint from local copies before the network answers. ✅ 2026-12-02: `getPlant`/`getBed` joined that policy (they still took ~33 s on a stalled link), Plant and Bed detail paint from the in-memory list before revalidating, and Today's weather pill paints a fresh persisted forecast on cold start | Validate on a low-end Android device on a captive-portal / no-data link: instant cached paint, task completion queues and syncs once without duplicates. | P1 |
| P-8 | Unbounded local task-log store | All task-log history is one AsyncStorage value, read and rewritten on every completion and parsed on every cold-start Today paint. Android AsyncStorage has a ~2 MB per-value read limit (6 MB DB default) — roughly a few months for a busy farm — after which reads fail and `getData` returns `[]` | Keep a rolling window locally (e.g. 180 days) and page History reads with `orderBy('done_at','desc') + limit` (needs a `(user_id, done_at desc)` index). Decide what offline History/backup should cover first. | P1 |
| P-9 | Android photo resolution | Each filename-only photo first tries `MediaLibrary.getAssetInfoAsync(filename)` (always a miss); the fallback lookup scans the album *and* up to 4,000 gallery assets on first load and is cleared after every save | Try asset-id lookup only for numeric ids; scan the album first and the gallery only for misses; keep a session map filename→URI and add new saves to it instead of clearing. `imageStorage.ts` has no tests — validate on device. | P2 |
| P-10 | Date formatting in hot paths | ✅ 2026-12-02: `farmDateKey` is arithmetic (IST is a fixed +05:30), so the per-task "today" reads in `calendarDaysOverdue` / `isFutureTask` no longer run `Intl.formatToParts`; `formatFarmDate` and the journal card timestamp use cached formatters (`utils/dateFormat`) — `toLocale*String` with options builds a new `Intl.DateTimeFormat` per call (~56 µs on V8, slower under Hermes) | Keep per-row and per-task date work on `farmDateKey` / `formatFarmDate` / `utils/dateFormat` (CLAUDE.md → Key Patterns). Remaining per-row `toLocale*` sites (`ArchivedPlantsScreen`, `PlantHistorySection`) can move over when next touched. Measure a Care Plan load and tick on a low-end Android device with ~50 overdue tasks. | P2 |
| P-11 | Global AsyncStorage queue | `utils/safeStorage.ts` sends every read and write through one FIFO, so cold-start paints (Today: 7 reads, Care Plan: 5) run one after another and wait behind large writes (templates, plants, journal, task logs). It only orders single operations — a read-modify-write already spans two queue items | One promise chain per key instead of one global queue (`safeMultiRemove` chains on each key it touches; `safeGetAllKeys` unqueued); extend `safeStorage.test.ts` for same-key order and cross-key concurrency. Do it only if on-device profiling shows cold start is still storage-bound. | P3 |
| P-12 | Collection growth | Every 5-minute cache window, the journal and the task templates re-read their whole Firestore collection (and the journal re-resolves every photo); `getLocationConfig`, `getFarmConfig` and the plant-profile sync each read `settings/{uid}` separately | Free-tier and latency cost grows with the farm. Page the journal list; consider a `updated_at` delta read for templates; share one settings-document read. Pairs with P-8. | P3 |

---

## 2. Domain / Product for Small Farmers

| # | Area | Current state | Recommendation | Priority |
| - | ---- | ------------- | -------------- | -------- |
| D-1 | Offline writes | ✅ **Done (2026-07-05)** — offline mutation queue shipped: `writeOrQueue()` persists failed user-data writes to AsyncStorage (`offlineQueue.ts`), `offlineSync.ts` replays FIFO on reconnect, `OfflineBanner` surfaces offline state + pending count. See `docs/SERVICES.md` → Offline Write Queue. | Remaining follow-ups: on-device airplane-mode validation; consider surfacing dropped-after-retries mutations to the user. | P1 |
| D-2 | Onboarding | New users land on an empty TodayScreen | Build the guided first-run flow (district select → first plot → first plant/bed). Reuse `BedCreationWizard` patterns. Roadmap **G17 / Phase F**. | P1 |
| D-3 | Tamil i18n | Strings hardcoded in English; `tamilName` data already present | Before Phase G UI work, extract strings to a single message catalog and route through one accessor so the Settings toggle flips the whole app (no language mixing, per CLAUDE.md). Roadmap **G16 / Phase G**. | P2 |
| D-4 | Low-literacy UX | Text-forward screens | Favor icons + color + numbers over prose; large tap targets; confirm-by-icon. Pair with voice input (G10) for the Journal. Validate with a real farmer if possible. | P2 |
| D-5 | Weather-aware care | ✅ Shipped: a 7-day Open-Meteo forecast per plot on Today, and on the Care Plan rain banners that offer to move a watering, plus Rain / Wind chips. Cached for 3 hours and kept for offline use. See `docs/SERVICES.md` → `src/services/weather.ts`. | Still unwired: watering intervals damped by the forecast, and pre-monsoon prompts. Both are built; see `docs/IMPLEMENTATION_ROADMAP.md` §9 → Built, not wired. | P2 |
| D-6 | Data portability | Images-only backup | Add full plant/journal/task export+import (JSON or extend the ZIP). Farmers must be able to move/restore their records. Roadmap **G18 / Phase F**. | P2 |
| D-7 | Task reminders | No notifications | Local notifications (`expo-notifications`) for due care tasks — no server, free-tier safe. Respect quiet hours; let users disable. | P3 |
| D-8 | Seasonal adaptation | Config + pre-monsoon batch shipped; screen pending | Finish `SeasonalAdaptationScreen` (B4.5) so per-season frequency changes and pre-monsoon batches are visible, not just data. | P2 |

---

## 3. Architecture / Maintainability

| # | Area | Current state | Recommendation | Priority |
| - | ---- | ------------- | -------------- | -------- |
| A-1 | Firestore coupling | Every service imports `firebase/firestore` directly | Introduce a thin data-access layer (typed `read`/`write`/`query` helpers) so services depend on an interface, not the SDK. Low urgency but compounds. Roadmap **G19**. | P3 |
| A-2 | God hook | `usePlantFormState` returns 120+ properties | Split by concern (identity / care / relationships / safety) or move to a reducer + context so consumers subscribe to slices. Improves both maintainability and P-3 re-renders. | P2 |
| A-3 | Schema discipline | Migration runner + `LATEST_SCHEMA_VERSION` = 4 | Keep following `docs/SCHEMA_MIGRATIONS.md`: required field / reshape → numbered migration + version bump; optional field → `?? fallback`, no migration. Never reshape live data in app code. | P1 |
| A-4 | Service pattern consistency | Most services follow cache → auth → timeout/retry → AsyncStorage | Audit newer services (`farmCapacity`, `backup`) for the full pattern incl. `invalidate()` after mutations; document any intentional deviations. | P2 |
| A-5 | Test depth vs breadth | 155 files, 30% threshold, utils/config only | Raise coverage thresholds incrementally as the suite grows; add a Firestore **emulator** harness so services/hooks can be tested without mocking Firestore (closes the CLAUDE.md rule #7 gap, currently unenforced in CI). | P2 |
| A-6 | Keep docs in sync | Roadmap had drifted ~6 weeks behind code | After each shipped phase, update the Progress Tracker + add a "delivered" block in the same pass as the feature PR, so the roadmap stays trustworthy. | P2 |

---

## Suggested near-term order

> 2026-07-05: **D-1** (offline mutation queue) and the **P-1/P-3/P-5** performance items shipped —
> see the tables above for what changed.

1. **D-2 / G17** onboarding (first impression, Phase F)
2. **D-8** finish `SeasonalAdaptationScreen` to close out Phase B4
3. **A-5** raise coverage thresholds + emulator harness before the suite ossifies
4. On-device airplane-mode validation of the offline queue (D-1 follow-up)
