import { JournalEntry, JournalEntryType } from '../types/database.types';
import { isHarvestJournalEntry } from '../utils/harvestStats';
import { db, auth, refreshAuthToken } from '../lib/firebase';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import {
  saveImageLocallyWithFilename,
  deleteImageLocally,
  resolveLocalImageUri,
  resolveLocalImageUris,
  getFilenameFromUri,
  SavedImage,
} from '../lib/imageStorage';
import { getData, setData, KEYS } from '../lib/storage';
import {
  withTimeoutAndRetry,
  FIRESTORE_READ_TIMEOUT_MS,
  CACHED_READ_OPTIONS,
} from '../utils/firestoreTimeout';
import { logError } from '../utils/errorLogging';
import { logger } from '../utils/logger';
import { convertTimestamp } from '../utils/dateHelpers';
import { getCached, setCached, peekCached, invalidate, dedup, CACHE_KEYS } from '../lib/dataCache';
import { reuseUnchanged } from '@/utils/structuralShare';
import { writeOrQueue, isOfflineWriteError } from '../lib/offlineWrite';
import { selectDueHarvestTasks } from './taskSchedulingLogic';
const JOURNAL_COLLECTION = 'journal_entries';

/**
 * Make a logged harvest visible to everything that tracks harvests.
 *
 * A harvest journal entry used to record the yield and nothing else, while
 * completing the harvest *task* recorded the schedule and nothing else. The two
 * surfaces then disagreed permanently: the Care Plan reads journal entries, the
 * Today screen reads `last_harvest_date`, so whichever way the farmer said "I
 * harvested this", the other kept asking. Logging now updates both signals.
 *
 * Deliberately create-only. Editing an existing entry's quantity is a
 * correction, not a second harvest, so it must not advance the cycle again.
 *
 * Scheduling is not reimplemented here: an actually-due harvest task is closed
 * through `markTaskDone`, which already rebases the cycle, stamps the plant, and
 * archives a `one_shot` crop. Best-effort throughout — a failure here must never
 * reject the journal write the farmer just made.
 */
const applyHarvestSideEffects = async (entry: JournalEntry): Promise<void> => {
  if (!isHarvestJournalEntry(entry) || !entry.plant_id) return;
  const plantId = entry.plant_id;

  // Dynamic imports keep `journal` → `plants`/`tasks` off the module graph;
  // the same shortcut `plantCareProfiles.ts` takes to avoid an import cycle.
  // A harvest logged late (backdated) must not move the plant's cycle
  // backwards past a newer harvest it already has.
  try {
    const { getPlant, updatePlant } = await import('./plants');
    const plant = await getPlant(plantId);
    const current = plant?.last_harvest_date
      ? new Date(plant.last_harvest_date).getTime()
      : Number.NaN;
    if (Number.isNaN(current) || new Date(entry.created_at).getTime() > current) {
      await updatePlant(plantId, { last_harvest_date: entry.created_at });
    }
  } catch (error) {
    logger.warn('Failed to stamp last_harvest_date after harvest entry', error as Error);
  }

  try {
    const { getTaskTemplates, markTaskDone, syncCareTasksForPlant } = await import('./tasks');
    const templates = await getTaskTemplates();
    for (const task of selectDueHarvestTasks(templates, plantId, entry.created_at)) {
      await markTaskDone(task, 'Logged from harvest journal entry');
    }

    // A palm's next round counts from its last harvest, so its task moves even
    // when it was not due: the first nuts may come years before the date the
    // task was waiting for.
    const { getPlant } = await import('./plants');
    const plant = await getPlant(plantId);
    if (plant?.plant_type === 'coconut_tree') await syncCareTasksForPlant(plant, 'harvest');
  } catch (error) {
    logger.warn('Failed to advance harvest task after harvest entry', error as Error);
  }
};

/**
 * Drop the in-memory journal lists so the next read asks Firestore — for
 * pull-to-refresh, which otherwise returns what was read moments ago.
 */
export const invalidateJournalCache = (): void =>
  invalidate(CACHE_KEYS.JOURNAL_ENTRIES, CACHE_KEYS.JOURNAL_METADATA, CACHE_KEYS.JOURNAL_HARVESTS);

/**
 * Get all journal entries with offline-first approach
 */
export const getJournalEntries = async (): Promise<JournalEntry[]> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  // Return fresh in-memory data if available
  const cached = getCached<JournalEntry[]>(CACHE_KEYS.JOURNAL_ENTRIES);
  if (cached) return cached;

  try {
    // One network read at a time: returning from the entry form fires both the
    // list's focus refresh and its `refresh` param, and each used to read the
    // whole collection, resolve every photo and rewrite the stored journal.
    // `dedup` caches only a successful read; the offline fallback below is
    // never cached, so the next call retries the network as before.
    return await dedup(CACHE_KEYS.JOURNAL_ENTRIES, () => fetchJournalEntries(user.uid));
  } catch (error) {
    logger.warn('Failed to fetch journal entries, using cached data', error as Error);
    logError('network', 'Failed to fetch journal entries', error as Error);
    return readStoredJournalEntries();
  }
};

/**
 * The last list `fetchJournalEntries` returned; survives `invalidate()` so the
 * read after a mutation can still reuse the entries it did not touch.
 */
let lastJournalEntries: JournalEntry[] | null = null;

const fetchJournalEntries = async (uid: string): Promise<JournalEntry[]> => {
  // Refresh token to prevent expiration issues
  await refreshAuthToken();

  const q = query(
    collection(db, JOURNAL_COLLECTION),
    where('user_id', '==', uid),
    orderBy('created_at', 'desc')
  );

  const snapshot = await withTimeoutAndRetry(() => getDocs(q), CACHED_READ_OPTIONS);

  const entries = (await Promise.all(
    snapshot.docs.map(async (doc) => {
      try {
        const data = doc.data();
        const legacyUrls = data.photo_urls || (data.photo_url ? [data.photo_url] : []);
        const photoFilenames: string[] = Array.isArray(data.photo_filenames)
          ? data.photo_filenames
          : legacyUrls
              .map((uri: string) => getFilenameFromUri(uri))
              .filter((filename: string | null): filename is string => !!filename);
        const resolvedPhotoUrls =
          photoFilenames.length > 0
            ? await resolveLocalImageUris(photoFilenames)
            : await resolveLocalImageUris(legacyUrls);
        const resolvedLegacy = data.photo_url ? await resolveLocalImageUri(data.photo_url) : null;

        return {
          id: doc.id,
          ...data,
          photo_filenames: photoFilenames,
          photo_urls: resolvedPhotoUrls,
          photo_url: resolvedLegacy,
          created_at: convertTimestamp(data.created_at),
        };
      } catch (error) {
        logger.warn(`Failed to resolve images for journal ${doc.id}`, error as Error);
        const data = doc.data();
        // Return entry without photos on error
        return {
          id: doc.id,
          ...data,
          photo_filenames: [],
          photo_urls: [],
          photo_url: null,
          created_at: convertTimestamp(data.created_at),
        };
      }
    })
  )) as JournalEntry[];

  // Keep the previous object for every unchanged entry (and the previous
  // array when nothing changed), so memoized journal cards skip the refetch.
  const shared = reuseUnchanged(
    peekCached<JournalEntry[]>(CACHE_KEYS.JOURNAL_ENTRIES) ?? lastJournalEntries,
    entries
  );
  lastJournalEntries = shared;

  // Cache locally (the in-memory cache is set by `dedup`).
  await setData(KEYS.JOURNAL, shared);

  return shared;
};

/** Offline fallback: the stored journal with its photos re-resolved. */
const readStoredJournalEntries = async (): Promise<JournalEntry[]> => {
  const cachedEntries = await getData<JournalEntry>(KEYS.JOURNAL);
  const resolvedCached = await Promise.all(
    cachedEntries.map(async (entry) => {
      try {
        const legacyUrls = entry.photo_urls || (entry.photo_url ? [entry.photo_url] : []);
        const photoFilenames =
          entry.photo_filenames && entry.photo_filenames.length > 0
            ? entry.photo_filenames
            : legacyUrls
                .map((uri: string) => getFilenameFromUri(uri))
                .filter((filename: string | null): filename is string => !!filename);
        const resolvedPhotoUrls =
          photoFilenames.length > 0
            ? await resolveLocalImageUris(photoFilenames)
            : await resolveLocalImageUris(legacyUrls);
        return {
          ...entry,
          photo_filenames: photoFilenames,
          photo_urls: resolvedPhotoUrls,
        };
      } catch (error) {
        logger.warn(`Failed to resolve cached images for journal ${entry.id}`, error as Error);
        return {
          ...entry,
          photo_filenames: [],
          photo_urls: [],
        };
      }
    })
  );
  return resolvedCached;
};

export const createJournalEntry = async (
  entry: Omit<JournalEntry, 'id' | 'user_id' | 'created_at'>,
  /** `createdAt` backdates the entry (logged the day after); defaults to now. */
  options?: { createdAt?: Date }
): Promise<JournalEntry> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  // CRITICAL: photo_filenames should already be set for local images
  // Only the filenames go to Firestore, not the actual image data
  const photoFilenames =
    entry.photo_filenames && entry.photo_filenames.length > 0
      ? entry.photo_filenames
      : (entry.photo_urls || [])
          .map((uri) => getFilenameFromUri(uri))
          .filter((filename): filename is string => !!filename);
  const photoUrlsForCache =
    entry.photo_urls && entry.photo_urls.length > 0
      ? entry.photo_urls
      : await resolveLocalImageUris(photoFilenames);
  const baseEntry = {
    ...entry,
    // Ensure photo_filenames exists as array for consistency
    photo_filenames: photoFilenames,
    user_id: user.uid,
    created_at: options?.createdAt ? Timestamp.fromDate(options.createdAt) : Timestamp.now(),
  };
  const { photo_urls: _photoUrls, photo_url: _photoUrl, ...firestoreEntry } = baseEntry;

  // Client-generated id so the optimistic local record matches the synced one
  const docRef = doc(collection(db, JOURNAL_COLLECTION));
  await writeOrQueue(
    { collection: JOURNAL_COLLECTION, docId: docRef.id, op: 'create', payload: firestoreEntry },
    () => setDoc(docRef, firestoreEntry)
  );

  const result = {
    id: docRef.id,
    ...entry,
    photo_filenames: photoFilenames,
    photo_urls: photoUrlsForCache,
    user_id: user.uid,
    created_at: convertTimestamp(firestoreEntry.created_at),
  } as JournalEntry;

  // Update local cache
  const cachedEntries = await getData<JournalEntry>(KEYS.JOURNAL);
  cachedEntries.unshift(result);
  await setData(KEYS.JOURNAL, cachedEntries);

  invalidate(CACHE_KEYS.JOURNAL_ENTRIES, CACHE_KEYS.JOURNAL_METADATA, CACHE_KEYS.JOURNAL_HARVESTS);

  // Not awaited: this is best-effort bookkeeping (both halves are try/caught and
  // the services it calls do their own cache invalidation), so making the farmer
  // wait on a plant write, a full template fetch and N task writes would add
  // latency to every harvest save for no benefit. The trailing catch is belt and
  // braces against an unhandled rejection.
  void applyHarvestSideEffects(result).catch((error) => {
    logger.warn('Harvest side effects failed after journal entry', error as Error);
  });

  return result;
};

export const updateJournalEntry = async (
  id: string,
  updates: Partial<JournalEntry>
): Promise<JournalEntry> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  await refreshAuthToken();

  // Verify ownership before updating; offline, fall back to the local copy
  // (it only ever holds the signed-in user's own entries).
  const docRef = doc(db, JOURNAL_COLLECTION, id);
  let owned: boolean;
  try {
    const existingSnap = await withTimeoutAndRetry(() => getDoc(docRef), {
      timeoutMs: FIRESTORE_READ_TIMEOUT_MS,
    });
    if (!existingSnap.exists()) throw new Error('Journal entry not found');
    owned = existingSnap.data().user_id === user.uid;
  } catch (error) {
    if (!isOfflineWriteError(error)) throw error;
    const cachedForOwnership = await getData<JournalEntry>(KEYS.JOURNAL);
    owned = cachedForOwnership.some((e) => e.id === id);
    if (!owned) throw new Error('Journal entry not found');
  }
  if (!owned) {
    throw new Error('Not authorized to update this entry');
  }

  // CRITICAL: photo_filenames should already be set for local images
  const firestoreUpdates: Partial<JournalEntry> = { ...updates };
  if ('photo_urls' in firestoreUpdates) {
    delete (firestoreUpdates as Partial<JournalEntry>).photo_urls;
  }
  if ('photo_url' in firestoreUpdates) {
    delete (firestoreUpdates as Partial<JournalEntry>).photo_url;
  }
  if (
    (!firestoreUpdates.photo_filenames || firestoreUpdates.photo_filenames.length === 0) &&
    updates.photo_urls &&
    updates.photo_urls.length > 0
  ) {
    firestoreUpdates.photo_filenames = updates.photo_urls
      .map((uri) => getFilenameFromUri(uri))
      .filter((filename): filename is string => !!filename);
  }
  // A moved entry date arrives as an ISO string; store it as a Timestamp like
  // every other entry, or orderBy('created_at') would sort it apart from them.
  const firestorePayload: Record<string, unknown> = { ...firestoreUpdates };
  if (updates.created_at) {
    firestorePayload.created_at = Timestamp.fromDate(new Date(updates.created_at));
  }
  const { queued } = await writeOrQueue(
    {
      collection: JOURNAL_COLLECTION,
      docId: id,
      op: 'update',
      payload: firestorePayload,
    },
    () => updateDoc(docRef, firestorePayload)
  );

  let result: JournalEntry;
  if (queued) {
    // Offline: build the optimistic record from the local copy
    const cachedForUpdate = await getData<JournalEntry>(KEYS.JOURNAL);
    const existing = cachedForUpdate.find((e) => e.id === id);
    if (!existing) throw new Error('Journal entry not found');
    result = { ...existing, ...updates } as JournalEntry;
  } else {
    // Use direct document read instead of query for better performance
    const docSnap = await withTimeoutAndRetry(() => getDoc(docRef), {
      timeoutMs: FIRESTORE_READ_TIMEOUT_MS,
    });

    if (!docSnap.exists()) throw new Error('Journal entry not found');

    const doc_data = docSnap.data();
    const legacyUrls = doc_data.photo_urls || (doc_data.photo_url ? [doc_data.photo_url] : []);
    const photoFilenames: string[] = Array.isArray(doc_data.photo_filenames)
      ? doc_data.photo_filenames
      : legacyUrls
          .map((uri: string) => getFilenameFromUri(uri))
          .filter((filename: string | null): filename is string => !!filename);
    const resolvedPhotoUrls =
      photoFilenames.length > 0
        ? await resolveLocalImageUris(photoFilenames)
        : await resolveLocalImageUris(legacyUrls);
    result = {
      id,
      ...doc_data,
      photo_filenames: photoFilenames,
      photo_urls: resolvedPhotoUrls,
      created_at: convertTimestamp(doc_data.created_at),
    } as JournalEntry;
  }

  // Update local cache
  const cachedEntries = await getData<JournalEntry>(KEYS.JOURNAL);
  const index = cachedEntries.findIndex((e) => e.id === id);
  if (index !== -1) {
    cachedEntries[index] = result;
    await setData(KEYS.JOURNAL, cachedEntries);
  }

  invalidate(CACHE_KEYS.JOURNAL_ENTRIES, CACHE_KEYS.JOURNAL_METADATA, CACHE_KEYS.JOURNAL_HARVESTS);

  return result;
};

export const deleteJournalEntry = async (id: string): Promise<void> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  await refreshAuthToken();

  // Verify ownership before deleting; offline, fall back to the local copy
  // (it only ever holds the signed-in user's own entries).
  const docRef = doc(db, JOURNAL_COLLECTION, id);
  const cachedEntries = await getData<JournalEntry>(KEYS.JOURNAL);
  try {
    const docSnap = await withTimeoutAndRetry(() => getDoc(docRef), {
      timeoutMs: FIRESTORE_READ_TIMEOUT_MS,
    });

    if (!docSnap.exists()) {
      logger.warn('Journal entry not found: ' + id);
      return;
    }

    if (docSnap.data().user_id !== user.uid) {
      throw new Error('Not authorized to delete this entry');
    }
  } catch (error) {
    if (!isOfflineWriteError(error)) throw error;
    if (!cachedEntries.some((e) => e.id === id)) {
      logger.warn('Journal entry not found: ' + id);
      return;
    }
  }

  // Get the entry to find its image URIs
  const entry = cachedEntries.find((e) => e.id === id);

  // Delete from Firestore (queued for replay when offline)
  await writeOrQueue(
    { collection: JOURNAL_COLLECTION, docId: id, op: 'delete', payload: null },
    () => deleteDoc(docRef)
  );

  // Delete all local image files
  if (entry?.photo_urls && entry.photo_urls.length > 0) {
    for (const photoUrl of entry.photo_urls) {
      await deleteImageLocally(photoUrl);
    }
  } else if (entry?.photo_filenames && entry.photo_filenames.length > 0) {
    for (const filename of entry.photo_filenames) {
      const localUri = await resolveLocalImageUri(filename);
      if (localUri) {
        await deleteImageLocally(localUri);
      }
    }
  }
  // Also handle legacy photo_url field
  else if (entry?.photo_url) {
    await deleteImageLocally(entry.photo_url);
  }

  // Update local cache
  const filtered = cachedEntries.filter((e) => e.id !== id);
  await setData(KEYS.JOURNAL, filtered);

  invalidate(CACHE_KEYS.JOURNAL_ENTRIES, CACHE_KEYS.JOURNAL_METADATA, CACHE_KEYS.JOURNAL_HARVESTS);
};

/**
 * Save an image to local storage and return local URI + filename
 * This should be called BEFORE creating/updating a journal entry
 * @param sourceUri - Source image URI (from picker or camera)
 * @returns Local file URI and filename for persistence
 */
export const saveJournalImage = async (sourceUri: string): Promise<SavedImage> => {
  return saveImageLocallyWithFilename(sourceUri, 'journal');
};

/**
 * Lightweight journal fetch — returns entries WITHOUT resolving images.
 * Ideal for CalendarScreen which only needs entry_type and metadata
 * (e.g. harvest entries), avoiding O(entries × photos) filesystem work.
 */
export const getJournalMetadata = async (): Promise<JournalEntry[]> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  // Return fresh in-memory data if available
  const cached = getCached<JournalEntry[]>(CACHE_KEYS.JOURNAL_METADATA);
  if (cached) return cached;

  // If full entries are already fresh, derive metadata from them
  const fullCached = getCached<JournalEntry[]>(CACHE_KEYS.JOURNAL_ENTRIES);
  if (fullCached) {
    setCached(CACHE_KEYS.JOURNAL_METADATA, fullCached);
    return fullCached;
  }

  await refreshAuthToken();

  try {
    const q = query(
      collection(db, JOURNAL_COLLECTION),
      where('user_id', '==', user.uid),
      orderBy('created_at', 'desc')
    );

    const snapshot = await withTimeoutAndRetry(() => getDocs(q), CACHED_READ_OPTIONS);

    const entries = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        // Skip image resolution — just keep filenames for metadata
        photo_filenames: data.photo_filenames || [],
        photo_urls: [],
        photo_url: null,
        created_at: convertTimestamp(data.created_at),
      } as unknown as JournalEntry;
    });

    setCached(CACHE_KEYS.JOURNAL_METADATA, entries);
    return entries;
  } catch (error) {
    logger.warn('Failed to fetch journal metadata, using cache', error as Error);
    const cachedEntries = await getData<JournalEntry>(KEYS.JOURNAL);
    return cachedEntries;
  }
};

/**
 * Harvest entries only — the Care Plan's Harvest Ready section.
 *
 * `getJournalMetadata()` reads every entry the user has ever written and the
 * Care Plan then discarded all but the harvests, so a farm with years of
 * observations, pest notes and milestones paid a document read for each one on
 * every load. Filtering server-side keeps the cost proportional to the harvests
 * actually used.
 *
 * Two equality filters and no `orderBy`: that combination needs no composite
 * index, so this cannot fail in production against a missing one. Sorting
 * happens in memory, matching how `tasks.ts` already avoids index requirements.
 */
export const getHarvestJournalMetadata = async (): Promise<JournalEntry[]> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  const cached = getCached<JournalEntry[]>(CACHE_KEYS.JOURNAL_HARVESTS);
  if (cached) return cached;

  // Arriving from a screen that already loaded the whole journal: derive rather
  // than issue a second query, the same shortcut getJournalMetadata takes.
  const fullCached =
    getCached<JournalEntry[]>(CACHE_KEYS.JOURNAL_METADATA) ??
    getCached<JournalEntry[]>(CACHE_KEYS.JOURNAL_ENTRIES);
  if (fullCached) {
    const derived = fullCached.filter(isHarvestJournalEntry);
    setCached(CACHE_KEYS.JOURNAL_HARVESTS, derived);
    return derived;
  }

  await refreshAuthToken();

  try {
    const q = query(
      collection(db, JOURNAL_COLLECTION),
      where('user_id', '==', user.uid),
      where('entry_type', '==', JournalEntryType.Harvest)
    );

    const snapshot = await withTimeoutAndRetry(() => getDocs(q), CACHED_READ_OPTIONS);

    const entries = snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        // Skip image resolution — callers only need the metadata
        photo_filenames: data.photo_filenames || [],
        photo_urls: [],
        photo_url: null,
        created_at: convertTimestamp(data.created_at),
      } as unknown as JournalEntry;
    });

    entries.sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));

    setCached(CACHE_KEYS.JOURNAL_HARVESTS, entries);
    return entries;
  } catch (error) {
    logger.warn('Failed to fetch harvest journal entries, using cache', error as Error);
    const cachedEntries = await getData<JournalEntry>(KEYS.JOURNAL);
    return cachedEntries.filter(isHarvestJournalEntry);
  }
};

/**
 * Warm read of the harvest entries for an instant first paint: the in-memory
 * list (fresh or not), otherwise the AsyncStorage journal copy filtered to
 * harvests. Never touches the network.
 */
export const getStoredHarvestJournalMetadata = async (): Promise<JournalEntry[]> => {
  const warm = peekCached<JournalEntry[]>(CACHE_KEYS.JOURNAL_HARVESTS);
  if (warm) return warm;
  const stored = await getData<JournalEntry>(KEYS.JOURNAL);
  return stored.filter(isHarvestJournalEntry);
};
