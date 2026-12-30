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
- **Finished is not deleted.** Delete is for a plant added by mistake; finishing closes a crop that is
  over and keeps its record for good. A finished plant has `archived_at` set, with `cleared_date` (the
  farm date it ended, which can be in the past) and `finish_reason`.
  - `archivePlant(id, { reason, finishedOn })` finishes, `unarchivePlant(id)` brings back,
    `snoozeCropFinish(id)` answers "Still growing", `startRatoon(id)` keeps a harvested crop as its
    next ratoon. All four queue offline and patch the warm list
    (`patchLocalPlant`) instead of re-reading every plant.
  - The bed rests for 30 days from the finish date only once nothing else grows in it and it is not
    permanent; bringing a crop back ends the rest, undoes the rotation family it wrote, and restores
    the bed if it was deleted since. The rules are pure, in `utils/cropFinish.ts`
    (`bedEffectOfFinish`, `bedEffectOfBringBack`).
  - `getAllPlants()` **returns finished plants too**. Anything about what is growing must filter with
    `isLivePlant` (`utils/plantHelpers.ts`); `getPlantsByBed()` and `usePlantList` already do. Two
    readers want every record on purpose: name numbering, so "Tomato #3" is not reused, and location
    rename, so past crops keep the right place.
  - Deleting a bed leaves its finished crops alone.
  - Before 2026-12-27 a swipe-delete finished the plant first. `restorePlant` /
    `restorePlantsForBed` repair those records (`wasFinishedByDelete`: no reason, and finished within
    five minutes before the delete).

### `src/services/tasks.ts`

- Avoids extra Firestore composite index requirements by filtering and sorting in memory in some queries.
- `markTaskDone()` writes a task log, updates `next_due_at`, and also updates plant last-care fields.
- Recurring task due times are normalized to 6:00 PM.
- `syncCareTasksForPlant()` auto-generates water, fertilise, prune, and coconut harvest tasks from plant settings. A palm's harvest task is created at once and dated to its first ripe nuts; a harvest or climb logged later moves it to that date plus the interval. It owns scheduling for the templates it generates — re-derive those through it rather than computing due dates at a call site.
- **Care intervals fall back to the plant-type defaults.** A plant document is not guaranteed to carry `watering_frequency_days` / `fertilising_frequency_days` / `pruning_frequency_days` — the add-plant form only prefills them when its auto-suggest fires, which needs a variety. `resolveCareInterval(plant, field)` (`taskSchedulingLogic.ts`) prefers the plant's own value and otherwise reads `getPlantCareProfile()`, the same source the form prefills from, so a rebuilt schedule matches what creating the plant would have produced. It returns `null` only for an unrecognised `plant_type`, and that means *unknown*, never *off*: `*_enabled === false` is the only thing that switches a care type off, and a `null` interval leaves existing templates untouched rather than disabling them.
- **Template ownership** — `TaskTemplate.source` is `'auto'` (generated from the plant's care profile) or `'manual'` (created deliberately from the Care Plan or a journal prompt); **absent means `'auto'`**, so templates predating the field keep their current behaviour and no migration is needed. `syncCareTasksForPlant()` filters its working set through `isSyncOwnedTemplate()` and never touches a manual template — it will not re-date one, and will not disable one as a "duplicate". The two coexist by design: a plant may legitimately carry both an auto and a manual water task, and the Care Plan marks the manual one with a **Custom** badge. Stamp `source` at every creation site.
- **Post-completion scheduling lives in `taskSchedulingLogic.ts`**, not at the call site: `computeScheduleAfterCompletion()` returns where a completed task lands (applying the zone/season watering multiplier to plant-level *and* bed-level water tasks) and `dueHourForTemplate()` maps `preferred_time` to a farm wall-clock hour so a morning task stays in the morning across completions and skips. `CreateTaskModal` still picks the *first* due date from the farmer's chosen start date — that is explicit intent, and `frequency_days` remains the un-multiplied base cadence exactly as the auto path stores it.
- `rebuildCareTasksForAllPlants()` fans out over `syncCareTasksForPlant()` for every plant, sequentially (parallel would race its per-plant template reads against each other's writes). Backs Settings → App Maintenance → **Rebuild Care Schedule**, and the bulk restore path. Additive: it creates and updates, never deletes. Deliberately not wired to startup.
- `disableTasksForPlantIds()` is the reversible counterpart to `deleteTasksForPlantIds()` — one template read plus chunked batched writes, used by soft delete and archiving. `disableTasksForPlant()` delegates to it.
- The full `TaskType` union is `water | fertilise | prune | repot | spray | mulch | harvest | harvest_leaves | weeding | transplanting | cultivating`. Sync auto-generates only water, fertilise, prune, coconut `harvest`, and `harvest_leaves` for a leaf crop; the rest are user-created.

### `src/services/journal.ts`

- `getJournalEntries()` wraps its network read in `dedup`, so concurrent callers share one read: the list's focus refresh and its `refresh` param used to read the collection twice. It reuses unchanged entries the same way `getAllPlants` does. The offline fallback is not cached, so the next call retries the network.

- Supports multiple images through `photo_filenames` and `photo_urls`.
- Still carries the legacy single `photo_url` field for backward compatibility.
- `getJournalMetadata()` fetches entries without resolving images — every entry, so use it only where the whole journal is needed.
- `getHarvestJournalMetadata()` is the narrow read behind the Care Plan's Harvest Ready section: `where('entry_type','==','harvest')` server-side, so a farm with years of observations and pest notes no longer pays a document read per non-harvest entry on every Care Plan load. Two equality filters and **no `orderBy`** — that pair needs no composite index; sorting is done in memory. It derives from the `JOURNAL_METADATA`/`JOURNAL_ENTRIES` caches when either is fresh, and its own `JOURNAL_HARVESTS` key is invalidated alongside them on every journal mutation. `isHarvestJournalEntry()` (`utils/harvestStats.ts`) is the one definition shared by the query's offline fallback, so server-side and client-side filtering cannot diverge.
- **Entry date / backdating.** `createJournalEntry(entry, { createdAt })` stamps `created_at` from `createdAt` when given (the form's date pill, for "harvested yesterday"), else `Timestamp.now()`. `updateJournalEntry` converts an ISO `created_at` in `updates` to a `Timestamp` before writing — a string would sort apart from every other entry under `orderBy('created_at')`. The form only sends a date the user actually picked, combined via `journalEntryTimestamp()` (`utils/journalEntryOptions.ts`) so it keeps a time of day and is never in the future.
- **Harvest side effects only move forward.** A new harvest entry stamps the plant's `last_harvest_date` only when it is newer than the value already there, so logging an old harvest late cannot rewind the cycle. Due harvest tasks are still closed via `selectDueHarvestTasks` against the entry's own date. A coconut palm's harvest task is then re-synced even when it was not due, because its cycle counts from the last harvest.

### `src/services/backup.ts`

Two flows, both ZIP-based:

- **Images-only** — `exportImagesOnly()` / `importImagesOnly()`. Photos plus a small manifest; data is untouched.
- **Complete backup** — `exportFullBackup()` / `importFullBackup()`. All user data as `backup.json` plus every referenced photo. Restore rehydrates AsyncStorage first, then pushes collections to Firestore under their original doc ids. Destructive on the target device, so callers must confirm before invoking.

Notes:

- The export pages on `fetchedCount`, the raw page size. Paging on the filtered count stopped at the first page holding a deleted plant and left older plants out of the backup.
- When importing images, matching is filename-based (`relinkImportedImages` is shared by both import flows so the matching logic never diverges).
- All four entry points accept an optional `BackupProgressCallback` (`src/utils/zipHelper.ts`) and emit `collecting → resolving → packing → compressing → saving` on export, `extracting → saving` on restore. `SettingsScreen` renders these as button labels; a backup over a large photo set otherwise looks hung.
- **Binary I/O must stay on the modern `expo-file-system` `File` API** (`bytes()` / `write()`). The legacy base64 reader is a fallback only, for URIs the modern API cannot open (Android `content://` MediaLibrary assets). Converting whole archives through base64 strings in JS previously made a large backup take minutes.
- **Modern vs legacy module APIs.** Two Expo packages have split their surface: the default export is a new object-oriented API and the previous one moved to a `/legacy` subpath. `expo-file-system` did this in SDK 54; **`expo-media-library` did the same in SDK 57**. The affected imports are deliberate and currently pinned to legacy:
  - `expo-file-system/legacy` — `src/lib/imageStorage.ts`, `src/services/backup.ts`, `src/utils/zipHelper.ts` (the last also uses the modern `File`/`Directory` classes, per the bullet above)
  - `expo-media-library/legacy` — `src/lib/imageStorage.ts`

  Both subpaths still ship in SDK 57. Do not switch them opportunistically: `imageStorage.ts` and `backup.ts` have **no test coverage**, so a silent API drift would surface only as a photo or backup failure on a real device. Migration is tracked in `docs/IMPLEMENTATION_ROADMAP.md` → Post-Upgrade Backlog, tests first.
- Photo entries are added to the ZIP with `level: 0` (store). JPEG/PNG data does not deflate further, so compressing it is pure CPU cost on the blocking `zipSync` call.
- Image reads run through a bounded-concurrency pool (`IMAGE_READ_CONCURRENCY`), not `Promise.all` — unbounded parallelism would hold hundreds of whole photos in memory at once.

### `src/services/weather.ts`

A seven-day daily forecast per plot from Open-Meteo, with the temperature for each of the next 48 hours, called straight from the phone with no API key and no server. It only gives advice: nothing moves a task by itself. The rules are in `docs/DOMAIN_LOGIC.md` → Rain-moved watering.

- **Terms.** The free API is for non-commercial use (no ads, subscriptions or business promotion) and fewer than 10,000 calls a day. It asks for a link to Open-Meteo and one to the licence next to the data. `WeatherAttribution` is that line, on the forecast sheet and under the Care Plan's rain banners; Today leaves it out on purpose, because the temperatures on each plot card open the sheet. An app that earns money needs the paid plan, with its key on a server and never in the app. See `README.md` → Weather Data and Non-Commercial Operation.
- **Cache.** Memory → AsyncStorage → network, keyed by coordinates to four decimals. A forecast is fresh for 3 hours (`WEATHER_FRESH_MS`), so a plot asks at most 8 times a day; pull-to-refresh (`force`) asks again. Calls for one place at the same moment share a request.
- **What is sent.** Coordinates rounded to two decimals (about 1 km), the farm's time zone and the figures wanted. The forecast grid is coarser than that, so the answer is the same. A plot without a pin uses its district's main town (`config/zones/districtCoordinates.ts`). For Kanyakumari, and as the default, that is Nagercoil: the cape is much drier and windier than the district's farmland.
- **Hourly temperatures.** `hourly` comes in the same request and only feeds "Now" on the forecast page. When it is missing or unusable, as in a copy saved by an older version, the seven days still count and "Now" is left out. Open-Meteo writes the hours in farm time without saying so, so `parseHourly` uses `utc_offset_seconds` to save the first one as an instant.
- **When a request fails.** One 10 s try (`CACHED_READ_OPTIONS`), then the saved forecast. A refusal (4xx) is never repeated; a server error (5xx) is tried twice. A dropped connection only warns. An answer the app cannot use is reported through `logError`, without coordinates.
- **Staying current.** `useWeatherByPlot` refreshes when its screen gains focus and when the app returns to the foreground (`useOnReturn`); a fresh forecast sends nothing. `useWeatherLocations` re-reads the saved plots at the same moments, so a moved pin or a new plot counts without a restart.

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
  `restorePlant()` is also online-only (deleted plants aren't in the offline cache). Finishing a crop
  and bringing it back work offline.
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
