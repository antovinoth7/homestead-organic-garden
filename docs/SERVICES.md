# Service Layer & Data Architecture

## Firebase Rules

- **Auth**: Email/password only. Token refresh every 50 minutes (tokens expire at 60 min).
- **Firestore**: Text data only (no binary blobs). Images stored in device MediaLibrary.
- **No Firebase Storage**: Keeps the app within the free tier.
- Prefer batch writes for multi-document mutations.

---

## Active Firestore Shape

- `plants`: plant metadata and stored image filename.
- `task_templates`: recurring care schedule records.
- `task_logs`: completion history.
- `journal_entries`: journal text, stored image filenames, optional `tags: string[]`.
- `user_settings/{uid}`: per-user settings payloads for:
  - `locations`
  - `plantCatalog`
  - `plantCareProfiles`
  - `schema_version` (integer, tracks applied migrations)
  - `district`, `zone_id` (agro-climatic zone linkage)

All app data is scoped by `user_id` or the authenticated user's settings document.

---

## Service Layer Conventions

Keep Firestore and cache logic inside `src/services/*`. Typical service flow:

1. Check `auth.currentUser`.
2. Refresh auth with `refreshAuthToken()` before important reads.
3. Wrap Firestore operations with `withTimeoutAndRetry()` where practical.
4. Convert Firestore `Timestamp` values to ISO strings for app models.
5. Update AsyncStorage caches through `getData()` and `setData()`.
6. Fall back to cached data for read failures.

Every public service function must:

1. Check in-memory cache (return if fresh, <5 min).
2. Refresh auth token before Firestore calls (`refreshAuthToken()` — a no-op offline, not forced,
   and backed off for 60s after a failure, so it never stalls the read it guards).
3. Wrap network requests in `withTimeoutAndRetry()`. Reads that fall back to AsyncStorage pass
   `CACHED_READ_OPTIONS` (10s timeout, one retry for transient errors, none after a timeout) so a
   stalled link reaches the local copy in one read timeout. `failed-precondition` and
   `resource-exhausted` (quota) are never retried.
4. Update AsyncStorage and in-memory cache on success.
5. Fall back to AsyncStorage on network failure (reads) or queue the mutation (writes — see Offline Write Queue below).

Return typed data; never return `any`. Log errors to Sentry with context. Mask PII.

Prefer existing service modules over duplicating Firestore access from screens.

### Write path (offline-capable)

User-data writes go through `writeOrQueue()` from `src/lib/offlineWrite.ts` instead of calling
`withTimeoutAndRetry(firestoreOp)` directly:

```ts
const docRef = doc(collection(db, PLANTS_COLLECTION)); // client-generated id, works offline
const { queued } = await writeOrQueue(
  { collection: PLANTS_COLLECTION, docId: docRef.id, op: 'create', payload: newPlant },
  () => setDoc(docRef, newPlant)
);
// …then run the cache update (invalidate() + setData) unconditionally — it doubles
// as the optimistic local write when the mutation was queued.
```

Rules for new write functions:

- **Creates use client-generated ids** (`doc(collection(db, X))` + `setDoc`), never `addDoc` —
  the optimistic local record must keep the same id after sync.
- **Ownership checks fall back to the local cache when offline** (the AsyncStorage copy only ever
  holds the signed-in user's data); don't let a pre-write `getDoc` kill the whole offline write.
- **Batch commits** pass one mutation per document to `writeOrQueue` (replay doesn't need atomicity;
  last-write-wins is the accepted conflict policy).
- Offline errors are queued: `unavailable`, the no-network short-circuit, and `deadline-exceeded`
  (our `FirestoreTimeoutError`). A Firestore write never rejects on a dead or stalled link — it stays
  pending in the memory-only cache and would be lost if the app were killed — so a timeout is queued
  after a single attempt rather than re-sent. Permission/validation errors still throw.
- While a document has a queued mutation, later writes to it are queued behind it
  (`hasPendingMutationFor`) instead of written directly, so a replay can never land an older edit
  on top of a newer one.
- Payloads containing `Timestamp` are serialized automatically; never put a `serverTimestamp()`
  sentinel in a queued payload — pass `Timestamp.now()` in the mutation and keep `serverTimestamp()`
  in the online `firestoreOp` closure (see `locations.ts` / `farmCapacity.ts`).

---

## Specific Service Behaviors

### `src/services/plants.ts`

- Uses paginated reads.
- Soft-deletes plants with `is_deleted` and `deleted_at`.
- Resolves image filenames to local URIs before returning plants.
- `getAllPlants()` shares structure. Across refetches it returns the previous object for every plant whose content is unchanged, and the previous array when nothing changed (`reuseUnchanged`, `src/utils/structuralShare.ts`). It reuses the warm cache, or the last result, which survives `invalidate()`. Without this, every stale refetch re-rendered every memoized `PlantCard`. It also persists the assembled list to AsyncStorage once; the single-page write in `getPlants` is skipped for it.
- Deletion cascades into tasks along two different paths, and the difference matters:
  - **Soft delete** (`deletePlant`, `deletePlantsForBed`) calls `disableTasksForPlantIds()`. Templates
    and their logs are kept, just disabled, because the plant is restorable. `restorePlant` /
    `restorePlantsForBed` then re-sync via `syncCareTasksForPlant()`, which re-enables the templates
    and re-bases `next_due_at` so a long-deleted plant returns due today, not months overdue.
  - **Permanent delete** (`permanentlyDeletePlant`, `permanentlyDeletePlantsForBed`) calls
    `deleteTasksForPlantIds()`, which removes the templates **and** their completion history.
  - Never hard-delete tasks from a reversible action, and never on a negative read (an id merely
    absent from a list) — doing that once emptied `task_templates` silently.

### `src/services/tasks.ts`

- Avoids extra Firestore composite index requirements by filtering and sorting in memory in some queries.
- `markTaskDone()` writes a task log, updates `next_due_at`, and also updates plant last-care fields.
- Recurring task due times are normalized to 6:00 PM.
- `syncCareTasksForPlant()` auto-generates water, fertilise, prune, and coconut harvest (age-derived) tasks from plant settings. It owns scheduling for the templates it generates — re-derive those through it rather than computing due dates at a call site.
- **Care intervals fall back to the plant-type defaults.** A plant document is not guaranteed to carry `watering_frequency_days` / `fertilising_frequency_days` / `pruning_frequency_days` — the add-plant form only prefills them when its auto-suggest fires, which needs a variety. `resolveCareInterval(plant, field)` (`taskSchedulingLogic.ts`) prefers the plant's own value and otherwise reads `getPlantCareProfile()`, the same source the form prefills from, so a rebuilt schedule matches what creating the plant would have produced. It returns `null` only for an unrecognised `plant_type`, and that means *unknown*, never *off*: `*_enabled === false` is the only thing that switches a care type off, and a `null` interval leaves existing templates untouched rather than disabling them.
- **Template ownership** — `TaskTemplate.source` is `'auto'` (generated from the plant's care profile) or `'manual'` (created deliberately from the Care Plan or a journal prompt); **absent means `'auto'`**, so templates predating the field keep their current behaviour and no migration is needed. `syncCareTasksForPlant()` filters its working set through `isSyncOwnedTemplate()` and never touches a manual template — it will not re-date one, and will not disable one as a "duplicate". The two coexist by design: a plant may legitimately carry both an auto and a manual water task, and the Care Plan marks the manual one with a **Custom** badge. Stamp `source` at every creation site.
- **Post-completion scheduling lives in `taskSchedulingLogic.ts`**, not at the call site: `computeScheduleAfterCompletion()` returns where a completed task lands (applying the zone/season watering multiplier to plant-level *and* bed-level water tasks) and `dueHourForTemplate()` maps `preferred_time` to a farm wall-clock hour so a morning task stays in the morning across completions and skips. `CreateTaskModal` still picks the *first* due date from the farmer's chosen start date — that is explicit intent, and `frequency_days` remains the un-multiplied base cadence exactly as the auto path stores it.
- `rebuildCareTasksForAllPlants()` fans out over `syncCareTasksForPlant()` for every plant, sequentially (parallel would race its per-plant template reads against each other's writes). Backs Settings → App Maintenance → **Rebuild Care Schedule**, and the bulk restore path. Additive: it creates and updates, never deletes. Deliberately not wired to startup.
- `disableTasksForPlantIds()` is the reversible counterpart to `deleteTasksForPlantIds()` — one template read plus chunked batched writes, used by soft delete and archiving. `disableTasksForPlant()` delegates to it.
- The full `TaskType` union is `water | fertilise | prune | repot | spray | mulch | harvest | harvest_leaves | weeding | transplanting | cultivating`. Sync auto-generates only water, fertilise, prune, coconut `harvest`, and perennial `harvest_leaves`; the rest are user-created.
- `rescheduleTaskTemplates(changes)` moves several tasks' `next_due_at` in one `writeBatch` through `writeOrQueue` — no per-task read, where `updateTaskTemplate` reads twice and writes once per task. Up to 500 tasks are atomic. It updates the AsyncStorage copy from the known new dates and returns `{ movedIds, failedIds }`; it throws when nothing was written. Behind the Care Plan's rain **Move** and **Undo** (`useRainMoves`). Untested: it is a Firestore write, and the suite neither mocks Firestore nor runs the emulator — `useRainMoves.test.tsx` covers its caller with the service stubbed.

### `src/services/weather.ts`

Seven-day daily forecast from **Open-Meteo**, one per plot, cache-first and readable offline. Online-only by design: it reads reference data and writes nothing to Firestore.

- **Licence.** The free API (`api.open-meteo.com`, no key) is for **non-commercial use** under CC BY 4.0; the overlay shows the required credit and link. If the app ever earns money (ads, subscriptions, paid features) it must move to Open-Meteo's paid plan. That plan's key must not ship in the app — every `EXPO_PUBLIC_*` value can be read out of the bundle — so it needs a small backend in front of the provider, which on Firebase means the Blaze plan.
- **Request.** `GET /v1/forecast` with `daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max`, `timezone=Asia/Kolkata`, `forecast_days=7`. The address is `EXPO_PUBLIC_WEATHER_FORECAST_URL` when that is an https URL, else the free endpoint (`resolveForecastUrl`).
- **What leaves the device.** Only the coordinates, **rounded to 2 decimals** (~1.1 km). The models' grids are several km wide, so rain and wind lose nothing; temperature is elevation-corrected at the point asked for, so on a steep slope it can shift slightly. Coordinates resolve plot GPS pin → district HQ → Kanyakumari default (`resolveWeatherCoords`). No account id, no plot name. The app's privacy policy and Google Play's Data safety form need to cover this.
- **Freshness and caches.** A forecast younger than `WEATHER_FRESH_MS` (3 h, `config/weatherThresholds.ts`) is served without a request. Memory (`peekCached`, which ignores the 5-minute TTL) → AsyncStorage `@garden_weather:weather:<lat>,<lng>` (4-decimal key) → network. A cold start keeps even a stale stored copy in memory, and `useWeatherByPlot` paints it (`getStoredForecast`) while the request runs. `force` (pull-to-refresh, the overlay's Retry) skips the freshness check. Concurrent requests for one key share one fetch (`dedup`).
- **Failures.** One request at a time, cancelled by `AbortController` at 15 s. At most one retry, and only for a dropped connection, a 5xx, 408 or 429; a 429's `Retry-After` is waited out up to 5 s. A timeout is not retried — the saved copy is the better second try. After a provider failure the key **cools down** for 5 minutes (or the `Retry-After`, if longer): reads that are not a manual refresh serve the saved copy instead of asking again on every focus. Device-offline is not a provider failure: no cooldown, and it asks as soon as the link is back. Fallback order: memory copy → stored copy → `null`. Callers treat `null` as "no forecast", never as "no rain".
- **Reporting.** A provider failure goes to `logError('network', …)` — so to Sentry — with `status`, `retryAfterMs`, `attempts` and `latencyMs`. Never the coordinates or the URL. Timeouts and dropped links are reported at warning level (`isConnectivityError`); being offline is not reported.
- **Validation.** `parseOpenMeteoForecast` is strict on dates (valid, unique, ascending, 1–7), temperatures, precipitation and array lengths, and lenient on weather code, probability and wind (out of range → `null`, day kept). `normalizeCachedForecast` re-checks stored copies by the same rules, upgrades ones from older app versions, and keeps one object per unchanged forecast (a `WeakMap`), so an unchanged refresh re-renders nothing.
- **Thresholds.** Every number the app judges a forecast by is in `src/config/weatherThresholds.ts`, each with its source: app rules (2 mm wet day, 10 mm rain-move, 20 km/h spray wind, 35 °C hot, 3 h fresh, 24 h move cut-off) beside the IMD figures they compare with, and IMD's heavy-rainfall category (≥ 64.5 mm/day) for the one label that names it.
- **`getPrimaryForecast()`** returns the forecast at the *last coordinates asked for* — on a multi-plot farm, the last plot or the district fallback — not the farm's. Nothing calls it; see `docs/IMPLEMENTATION_ROADMAP.md` §9 → Built, not wired.
- **Tests** — `services/weatherResponse.test.ts` (parsing, cache policy), `services/weatherFetch.test.ts` (retries, timeout, cooldown, reporting, rounding), `hooks/useWeatherByPlot.test.tsx`, `utils/weatherWords.test.ts`, `utils/plotRainMove.test.ts`, `utils/taskWeatherAdvisory.test.ts`. `fetch` is stubbed; no test calls Open-Meteo.

### `src/services/journal.ts`

- `getJournalEntries()` wraps its network read in `dedup`, so concurrent callers share one read: the list's focus refresh and its `refresh` param used to read the collection twice. It reuses unchanged entries the same way `getAllPlants` does. The offline fallback is not cached, so the next call retries the network.

- Supports multiple images through `photo_filenames` and `photo_urls`.
- Still carries the legacy single `photo_url` field for backward compatibility.
- `getJournalMetadata()` fetches entries without resolving images — every entry, so use it only where the whole journal is needed.
- `getHarvestJournalMetadata()` is the narrow read behind the Care Plan's Harvest Ready section: `where('entry_type','==','harvest')` server-side, so a farm with years of observations and pest notes no longer pays a document read per non-harvest entry on every Care Plan load. Two equality filters and **no `orderBy`** — that pair needs no composite index; sorting is done in memory. It derives from the `JOURNAL_METADATA`/`JOURNAL_ENTRIES` caches when either is fresh, and its own `JOURNAL_HARVESTS` key is invalidated alongside them on every journal mutation. `isHarvestJournalEntry()` (`utils/harvestStats.ts`) is the one definition shared by the query's offline fallback, so server-side and client-side filtering cannot diverge.
- **Entry date / backdating.** `createJournalEntry(entry, { createdAt })` stamps `created_at` from `createdAt` when given (the form's date pill, for "harvested yesterday"), else `Timestamp.now()`. `updateJournalEntry` converts an ISO `created_at` in `updates` to a `Timestamp` before writing — a string would sort apart from every other entry under `orderBy('created_at')`. The form only sends a date the user actually picked, combined via `journalEntryTimestamp()` (`utils/journalEntryOptions.ts`) so it keeps a time of day and is never in the future.
- **Harvest side effects only move forward.** A new harvest entry stamps the plant's `last_harvest_date` only when it is newer than the value already there, so logging an old harvest late cannot rewind the cycle. Due harvest tasks are still closed via `selectDueHarvestTasks` against the entry's own date.

### `src/services/backup.ts`

Two flows, both ZIP-based:

- **Images-only** — `exportImagesOnly()` / `importImagesOnly()`. Photos plus a small manifest; data is untouched.
- **Complete backup** — `exportFullBackup()` / `importFullBackup()`. All user data as `backup.json` plus every referenced photo. Restore rehydrates AsyncStorage first, then pushes collections to Firestore under their original doc ids. Destructive on the target device, so callers must confirm before invoking.

Notes:

- When importing images, matching is filename-based (`relinkImportedImages` is shared by both import flows so the matching logic never diverges).
- All four entry points accept an optional `BackupProgressCallback` (`src/utils/zipHelper.ts`) and emit `collecting → resolving → packing → compressing → saving` on export, `extracting → saving` on restore. `SettingsScreen` renders these as button labels; a backup over a large photo set otherwise looks hung.
- **Binary I/O must stay on the modern `expo-file-system` `File` API** (`bytes()` / `write()`). The legacy base64 reader is a fallback only, for URIs the modern API cannot open (Android `content://` MediaLibrary assets). Converting whole archives through base64 strings in JS previously made a large backup take minutes.
- **Modern vs legacy module APIs.** Two Expo packages have split their surface: the default export is a new object-oriented API and the previous one moved to a `/legacy` subpath. `expo-file-system` did this in SDK 54; **`expo-media-library` did the same in SDK 57**. The affected imports are deliberate and currently pinned to legacy:
  - `expo-file-system/legacy` — `src/lib/imageStorage.ts`, `src/services/backup.ts`, `src/utils/zipHelper.ts` (the last also uses the modern `File`/`Directory` classes, per the bullet above)
  - `expo-media-library/legacy` — `src/lib/imageStorage.ts`

  Both subpaths still ship in SDK 57. Do not switch them opportunistically: `imageStorage.ts` and `backup.ts` have **no test coverage**, so a silent API drift would surface only as a photo or backup failure on a real device. Migration is tracked in `docs/IMPLEMENTATION_ROADMAP.md` → Post-Upgrade Backlog, tests first.
- Photo entries are added to the ZIP with `level: 0` (store). JPEG/PNG data does not deflate further, so compressing it is pure CPU cost on the blocking `zipSync` call.
- Image reads run through a bounded-concurrency pool (`IMAGE_READ_CONCURRENCY`), not `Promise.all` — unbounded parallelism would hold hundreds of whole photos in memory at once.

---

## Caching Architecture

- `src/lib/dataCache.ts` is an in-memory freshness cache (5-minute TTL) between screens and service calls.
  Every mutation invalidates what it touches, so the window only matters for edits made on another
  device — pull-to-refresh handlers invalidate their keys before reloading.
  - Cold-start paints use the network-free `getStored…` readers (`getStoredPlants`,
    `getStoredBeds`, `getStoredTaskTemplates`, `getStoredTodayTasks`, `getStoredTodayTaskLogs`,
    `getStoredLocationConfig`, `getStoredHarvestJournalMetadata`): in-memory copy, else AsyncStorage.
  - Use `getCached()`/`setCached()` for short-lived reads.
  - Use `invalidate()`/`invalidateAll()` after mutations.
  - Does not replace AsyncStorage (offline fallback).
- `src/lib/storage.ts` wraps AsyncStorage access via `getData()` and `setData()`.
- `clearAllData()` should clear only local cached data, not Firestore internals.

---

## Offline Write Queue

Firestore uses `memoryLocalCache()` (the JS SDK has no persistent cache in React Native), so the
app implements its own durable offline writes:

- **Types** — `OfflineMutation` in `src/types/offline.types.ts`: `{ collection, docId, op, payload, retryCount }`
  where `op` is `create` (→ `setDoc`), `update` (→ `updateDoc`), `set` (→ `setDoc(..., { merge: true })`),
  or `delete` (→ `deleteDoc`).
- **Store** — `src/lib/offlineQueue.ts` persists the queue at `KEYS.OFFLINE_QUEUE`
  (`@garden_offline_queue`), serialized behind a lock. Mutations are **coalesced per document**:
  create+update → merged create; update+update → merged update; create+delete → both dropped;
  update+delete → single delete. `subscribeQueueCount()` feeds the pending badge in `OfflineBanner`.
- **Pure logic** — coalescing and `Timestamp` encode/decode rules live Firestore-free in
  `src/utils/offlineQueueLogic.ts` so they're unit-testable.
- **Entry point** — `writeOrQueue()` in `src/lib/offlineWrite.ts` (see Write path above): tries the
  write, and enqueues on offline errors (including timeouts) or when the doc already has a queued
  mutation.
- **Replay** — `flushOfflineQueue()` in `src/services/offlineSync.ts` replays FIFO on reconnect:
  `not-found` updates/deletes are dropped; other failures pause the flush (preserving per-document
  ordering) and are retried on later flushes, dropped after 5 strikes. After a successful flush it
  calls `invalidateAll()` and stamps `KEYS.LAST_SYNC`. Concurrent calls share one flush.
- **Trigger** — `App.tsx` subscribes via `subscribeToNetworkChanges()` (`src/utils/networkState.ts`)
  and runs a debounced flush on offline→online transitions and once after sign-in. It also retries
  every 60s while writes are pending and the device looks online — a write that timed out on a
  connected-but-stalled link is queued without any connectivity flip. "Online" means a link *and*
  internet that NetInfo has not ruled out (`isInternetReachable !== false`).
- **Conflict policy** — last-write-wins. Reference data services (weather, plantCatalog,
  plantCareProfiles) and `backup.ts` / `BedTaskResolver.ts` stay online-only by design.
  `restorePlant()` is also online-only (archived plants aren't in the offline cache).
- **Tests** — `src/__tests__/utils/offlineQueueLogic.test.ts`, `lib/offlineQueue.test.ts`,
  `lib/offlineWrite.test.ts`, `utils/firestoreTimeout.test.ts`, `services/offlineSync.test.ts` (flush mechanics via an injected executor — the Firestore SDK is
  never mocked).

---

## Plant and Settings Data

- Core types live in `src/types/database.types.ts`. Update types first when changing schema.
- `Plant` includes: care frequencies, health status, growth stage, pest and disease history, soft-delete fields, coconut-specific metrics, `care_schedule` metadata.
- Plant catalog defaults and aliases live in `src/services/plantCatalog.ts`.
- Care profile overrides live in `src/services/plantCareProfiles.ts`.
- Location defaults and normalization live in `src/services/locations.ts`.
- These settings are cached locally and synced through `user_settings`.

---

## Reliability and Logging

- Sentry is initialized in `App.tsx` when a DSN is configured.
- Global error and unhandled promise rejection handlers are wired up in `App.tsx`.
- Use `logError()`, `logAuthError()`, `logStorageError()`, and `setErrorLogUserId()` from `src/utils/errorLogging.ts`.
- Every `logError` event carries its message as `contexts.custom.operation` in Sentry, so you can see which call failed. `logError('network', …)` with a connectivity failure (`isConnectivityError`: `deadline-exceeded` / `FirestoreTimeoutError`, `unavailable`, or the offline guard) is reported at **warning** level, because the service has already fallen back to the local copy. Every other failure stays at `error`.
- `safeStorage` in `src/utils/safeStorage.ts` is the defensive wrapper for AsyncStorage access.
- `src/utils/logger.ts` provides production-safe console logging.

---

## Additional Utilities

- `src/utils/appLifecycle.ts` — app lifecycle management, used in `App.tsx`.
- `src/utils/dateHelpers.ts` — date parsing, formatting, Firestore timestamp conversion.
- `src/utils/errorTracker.ts` — error tracking service.
- `src/utils/networkState.ts` — network connectivity state; used by `firestoreTimeout.ts`, and its `subscribeToNetworkChanges()` drives the offline-queue flush and `useOfflineStatus`.
- `src/utils/textSanitizer.ts` — text sanitization for user input.
- `src/utils/zipHelper.ts` — ZIP utilities used by backup.
- `src/utils/firestoreTimeout.ts` — `withTimeoutAndRetry()` wrapper for Firestore operations.
