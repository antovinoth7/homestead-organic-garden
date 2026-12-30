import {
  Bed,
  FinishReason,
  Plant,
  GrowthStage,
  GrowthStageHistoryEntry,
  PlantLifecycle,
  BedLayer,
} from '../types/database.types';
import { deriveInstanceLifecycle, isLivePlant } from '../utils/plantHelpers';
import {
  bedEffectOfBringBack,
  bedEffectOfFinish,
  finishSnoozeUntil,
  resolveFinishDate,
  wasFinishedByDelete,
} from '@/utils/cropFinish';
import { ratoonPatch } from '@/utils/longCropEnd';
import { getPlantCareProfile } from '../utils/plantCareDefaults';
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
  limit,
  startAfter,
  writeBatch,
  QueryDocumentSnapshot,
  Timestamp,
} from 'firebase/firestore';
import {
  saveImageLocallyWithFilename,
  resolveLocalImageUri,
  deleteImageLocally,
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
import { resolvePhotoFilename } from '../utils/photoFilename';
import { getCached, setCached, peekCached, invalidate, dedup, CACHE_KEYS } from '../lib/dataCache';
import { reuseUnchanged } from '@/utils/structuralShare';
import { writeOrQueue, isOfflineWriteError } from '../lib/offlineWrite';
import { LAYER_ORDER as BED_LAYER_ORDER } from '../config/beds/layerMeta';

const PLANTS_COLLECTION = 'plants';
const DEFAULT_PAGE_SIZE = 50;
const FETCH_ALL_PAGE_SIZE = 100;

/** Clears a finish: what a plant that is growing again holds in the finish fields. */
const UNFINISHED_FIELDS = {
  archived_at: null,
  cleared_date: null,
  finish_reason: null,
  finish_snoozed_until: null,
} satisfies Partial<Plant>;

/** Read a single plant from the AsyncStorage copy (finished plants included, deleted ones not). */
const getCachedPlant = async (id: string): Promise<Plant | null> => {
  const cachedPlants = await getData<Plant>(KEYS.PLANTS);
  return cachedPlants.find((p) => p.id === id) ?? null;
};

/** Merge a patch into the AsyncStorage copy of a plant, if present. */
const patchCachedPlant = async (id: string, patch: Partial<Plant>): Promise<void> => {
  const cachedPlants = await getData<Plant>(KEYS.PLANTS);
  const index = cachedPlants.findIndex((p) => p.id === id);
  if (index === -1) return;
  cachedPlants[index] = { ...cachedPlants[index]!, ...patch };
  await setData(KEYS.PLANTS, cachedPlants);
};

/**
 * Apply a patch to every local copy of a plant, warm list included. Patching the
 * warm list keeps the next read off the network: answering "finished?" for a
 * dozen crops would otherwise re-read the whole collection a dozen times.
 */
const patchLocalPlant = async (id: string, patch: Partial<Plant>): Promise<void> => {
  const warm = peekCached<Plant[]>(CACHE_KEYS.ALL_PLANTS);
  if (warm) {
    setCached(
      CACHE_KEYS.ALL_PLANTS,
      warm.map((plant) => (plant.id === id ? { ...plant, ...patch } : plant))
    );
  } else {
    invalidate(CACHE_KEYS.ALL_PLANTS);
  }
  await patchCachedPlant(id, patch);
};

/**
 * Verify the signed-in user owns the plant. Online this checks Firestore;
 * offline it falls back to the local cache, which only ever holds the
 * signed-in user's own plants.
 */
const verifyPlantOwnership = async (id: string, userUid: string, action: string): Promise<void> => {
  let owned: boolean;
  try {
    const snap = await withTimeoutAndRetry(() => getDoc(doc(db, PLANTS_COLLECTION, id)), {
      timeoutMs: FIRESTORE_READ_TIMEOUT_MS,
    });
    owned = snap.exists() && snap.data().user_id === userUid;
  } catch (error) {
    if (!isOfflineWriteError(error)) throw error;
    owned = (await getCachedPlant(id)) !== null;
  }
  if (!owned) throw new Error(`Not authorized to ${action} this plant`);
};

interface PlantsPage {
  plants: Plant[];
  lastDoc?: QueryDocumentSnapshot;
  fetchedCount?: number;
}

/**
 * Get all plants with offline-first approach and pagination support
 * @param pageSize - Number of plants to fetch per page (default: 50)
 * @param lastDoc - Last document from previous page (for pagination)
 * First returns cached data, then fetches from Firestore if online
 */
export const getPlants = async (
  pageSize: number = DEFAULT_PAGE_SIZE,
  lastDoc?: QueryDocumentSnapshot
): Promise<PlantsPage> => fetchPlantsPage(pageSize, lastDoc, true);

/**
 * One page of plants. `persistSinglePage` lets a caller that persists the
 * assembled set itself (`getAllPlants`) skip the single-page write — otherwise
 * a garden that fits in one page was `JSON.stringify`'d to AsyncStorage twice
 * on every refetch.
 */
const fetchPlantsPage = async (
  pageSize: number,
  lastDoc: QueryDocumentSnapshot | undefined,
  persistSinglePage: boolean
): Promise<PlantsPage> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  // Refresh token to prevent expiration issues (tokens expire after 1 hour)
  await refreshAuthToken();

  try {
    // Build query with pagination
    let q = query(
      collection(db, PLANTS_COLLECTION),
      where('user_id', '==', user.uid),
      orderBy('created_at', 'desc'),
      limit(pageSize)
    );

    if (lastDoc) {
      q = query(
        collection(db, PLANTS_COLLECTION),
        where('user_id', '==', user.uid),
        orderBy('created_at', 'desc'),
        startAfter(lastDoc),
        limit(pageSize)
      );
    }

    // Wrap Firestore call with timeout
    const snapshot = await withTimeoutAndRetry(() => getDocs(q), CACHED_READ_OPTIONS);

    // Batch image resolution for better performance
    const plantsData = snapshot.docs.map((doc) => {
      const data = doc.data();
      const photoFilename = resolvePhotoFilename(data.photo_filename, data.photo_url);
      return {
        id: doc.id,
        ...data,
        photo_filename: photoFilename ?? null,
        photoIdentifier: data.photo_filename ?? data.photo_url ?? null,
        plant_type: data.plant_type || 'vegetable',
        created_at: convertTimestamp(data.created_at),
        deleted_at: convertTimestamp(data.deleted_at),
        is_deleted: data.is_deleted ?? false,
      };
    });

    // Resolve all images in parallel
    const resolvedUrls = await Promise.all(
      plantsData.map(async (p) => {
        try {
          return await resolveLocalImageUri(p.photoIdentifier);
        } catch (error) {
          logger.warn('Failed to resolve plant image', error as Error);
          return null;
        }
      })
    );

    const plants = plantsData.map((plant, index) => {
      const { photoIdentifier: _photoIdentifier, ...plantData } = plant;
      return {
        ...plantData,
        photo_url: resolvedUrls[index] ?? null,
      } as Plant;
    });
    const activePlants = plants.filter((plant) => !plant.is_deleted);

    // Persist only when this single page provably holds the whole collection
    // (first page, not full). A partial page must never overwrite the store —
    // the offline copy always mirrors the complete active-plant set, which
    // getAllPlants writes after assembling every page.
    if (persistSinglePage && !lastDoc && snapshot.docs.length < pageSize) {
      await setData(KEYS.PLANTS, activePlants);
    }

    return {
      plants: activePlants,
      lastDoc: snapshot.docs.at(-1),
      // Raw doc count (before the is_deleted filter) so callers can paginate on
      // pages, not on the filtered active count — a full page of raw docs may
      // contain soft-deleted docs and yield fewer active plants.
      fetchedCount: snapshot.docs.length,
    };
  } catch (error) {
    logger.warn('Failed to fetch plants, using cached data', error as Error);
    logError('network', 'Failed to fetch plants from Firestore', error as Error, {
      userId: user.uid,
    });
    // Fall back to cached data if offline
    const cachedPlants = await getData<Plant>(KEYS.PLANTS);
    // Batch resolve cached images for performance
    const photoIdentifiers = cachedPlants.map((p) => p.photo_filename ?? p.photo_url ?? null);
    const resolvedUrls = await Promise.all(
      photoIdentifiers.map(async (id) => {
        try {
          return await resolveLocalImageUri(id);
        } catch (error) {
          logger.warn('Failed to resolve cached plant image', error as Error);
          return null;
        }
      })
    );

    const resolvedCached = cachedPlants.map((plant, index) => ({
      ...plant,
      photo_filename: plant.photo_filename ?? resolvePhotoFilename(null, plant.photo_url) ?? null,
      photo_url: resolvedUrls[index] ?? null,
    }));
    return { plants: resolvedCached.filter((plant) => !plant.is_deleted) };
  }
};

/**
 * Drop the in-memory plant list so the next `getAllPlants` asks Firestore —
 * for pull-to-refresh, which otherwise returns what was read moments ago.
 */
export const invalidatePlantsCache = (): void => invalidate(CACHE_KEYS.ALL_PLANTS);

/** Synchronous cache read — returns the warm plant list or null if stale/absent. */
export const getCachedPlants = (): Plant[] | null => getCached<Plant[]>(CACHE_KEYS.ALL_PLANTS);

/**
 * Offline-first warm read for an instant first paint: the fresh in-memory cache
 * if present, otherwise the AsyncStorage copy. Unlike `getAllPlants` this never
 * touches the network or resolves images — callers that render thumbnails must
 * still use `getAllPlants`. The dashboard only needs ids/names/health, so this
 * keeps image resolution off the cold-start critical path.
 */
export const getStoredPlants = async (): Promise<Plant[]> => {
  const warm = getCached<Plant[]>(CACHE_KEYS.ALL_PLANTS);
  if (warm) return warm;
  return getData<Plant>(KEYS.PLANTS);
};

/**
 * The last list `getAllPlants` returned. Unlike the dataCache entry it survives
 * `invalidate()`, so the refetch that follows a mutation can still reuse the
 * objects that the mutation did not touch.
 */
let lastAllPlants: Plant[] | null = null;

export const getAllPlants = async (pageSize: number = FETCH_ALL_PAGE_SIZE): Promise<Plant[]> => {
  // Return fresh in-memory data if available (< STALE_MS old)
  const cached = getCached<Plant[]>(CACHE_KEYS.ALL_PLANTS);
  if (cached) return cached;

  return dedup(CACHE_KEYS.ALL_PLANTS, async () => {
    const allPlants: Plant[] = [];
    let lastDoc: QueryDocumentSnapshot | undefined = undefined;
    let hasMore = true;
    let complete = true;

    while (hasMore) {
      try {
        const response = await fetchPlantsPage(pageSize, lastDoc, false);
        allPlants.push(...(response.plants ?? []));

        // `fetchedCount` is undefined only when getPlants served its offline
        // AsyncStorage fallback — that result may be partial or overlap pages
        // already collected, so it must not be persisted as the full set.
        if (response.fetchedCount === undefined) complete = false;

        // Decide on the RAW page size, not the filtered active count: a page full
        // of docs can still yield <pageSize active plants once soft-deleted docs
        // exist, which would otherwise stop paging early and undercount.
        if (
          response.fetchedCount === undefined ||
          response.fetchedCount < pageSize ||
          !response.lastDoc
        ) {
          hasMore = false;
          continue;
        }

        lastDoc = response.lastDoc;
      } catch (error) {
        logger.warn('getAllPlants: page fetch failed, returning partial results', error as Error);
        complete = false;
        break;
      }
    }

    // De-dupe by id: an offline fallback mid-pagination returns the whole
    // stored copy, which can repeat plants from earlier pages.
    const uniquePlants = Array.from(new Map(allPlants.map((p) => [p.id, p])).values());

    // Hand back the previous object for every plant that did not change (and
    // the previous array when nothing did), so memoized rows and derived
    // memos downstream skip work on a refetch that found the same data.
    const shared = reuseUnchanged(
      peekCached<Plant[]>(CACHE_KEYS.ALL_PLANTS) ?? lastAllPlants,
      uniquePlants
    );
    lastAllPlants = shared;

    // Persist the fully-assembled set so offline cold-starts see every plant,
    // not just the newest page (pot/ground plants older than the first page
    // used to vanish from the offline copy).
    if (complete) {
      await setData(KEYS.PLANTS, shared);
    }

    return shared;
  });
};

/**
 * One plant as the in-memory list holds it, whatever its age, or null.
 * Synchronous and network-free: an instant first paint for the plant detail,
 * whose list holds this very object with its photo already resolved, before
 * `getPlant` revalidates. Falls back to the last `getAllPlants` result, which
 * outlives `invalidate()`. Active plants only — an archived or deleted plant
 * opened from elsewhere gets null and waits for `getPlant`.
 */
export const peekCachedPlant = (id: string): Plant | null =>
  (peekCached<Plant[]>(CACHE_KEYS.ALL_PLANTS) ?? lastAllPlants)?.find((p) => p.id === id) ?? null;

export const getPlant = async (id: string): Promise<Plant | null> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  await refreshAuthToken();

  const docRef = doc(db, PLANTS_COLLECTION, id);

  try {
    // The cached-read policy, like the list reads: a stalled link reaches the
    // local copy below after one read timeout, not three plus backoff (~33 s
    // of skeleton on the plant detail).
    const docSnap = await withTimeoutAndRetry(() => getDoc(docRef), CACHED_READ_OPTIONS);

    if (!docSnap.exists()) return null;

    const data = docSnap.data();

    // Security: Verify the plant belongs to the current user
    if (data.user_id !== user.uid) {
      logger.warn('Attempted to access plant belonging to another user');
      return null;
    }

    if (data.is_deleted) return null;

    const photoIdentifier = data.photo_filename ?? data.photo_url ?? null;
    const resolvedPhotoUrl = await resolveLocalImageUri(photoIdentifier);
    const photoFilename = resolvePhotoFilename(data.photo_filename, data.photo_url);

    return {
      id: docSnap.id,
      ...data,
      photo_filename: photoFilename ?? null,
      photo_url: resolvedPhotoUrl ?? null,
      created_at: convertTimestamp(data.created_at),
      deleted_at: convertTimestamp(data.deleted_at),
      is_deleted: data.is_deleted ?? false,
    } as Plant;
  } catch (error) {
    logger.warn('Failed to fetch plant, using cached copy', error as Error);
    logError('network', 'Failed to fetch plant from Firestore', error as Error, {
      userId: user.uid,
      plantId: id,
    });
    const cached = await getCachedPlant(id);
    // Never cached: callers must see the failure, not a false "plant not found".
    if (!cached) throw error;

    let resolvedPhotoUrl: string | null = null;
    try {
      resolvedPhotoUrl = await resolveLocalImageUri(cached.photo_filename ?? cached.photo_url ?? null);
    } catch (resolveError) {
      logger.warn('Failed to resolve cached plant image', resolveError as Error);
    }
    return {
      ...cached,
      photo_filename:
        cached.photo_filename ?? resolvePhotoFilename(null, cached.photo_url) ?? null,
      photo_url: resolvedPhotoUrl,
    };
  }
};

export const getArchivedPlants = async (): Promise<Plant[]> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  try {
    const q = query(
      collection(db, PLANTS_COLLECTION),
      where('user_id', '==', user.uid),
      where('is_deleted', '==', true)
    );

    const snapshot = await withTimeoutAndRetry(() => getDocs(q), CACHED_READ_OPTIONS);

    const plants = snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        plant_type: data.plant_type || 'vegetable',
        created_at: convertTimestamp(data.created_at),
        deleted_at: convertTimestamp(data.deleted_at),
        is_deleted: data.is_deleted ?? false,
      };
    }) as Plant[];

    plants.sort((a, b) => {
      const aDate = new Date(a.deleted_at || a.created_at).getTime();
      const bDate = new Date(b.deleted_at || b.created_at).getTime();
      return bDate - aDate;
    });

    return plants;
  } catch (error) {
    logger.warn('Failed to fetch archived plants, using cached data', error as Error);
    const cachedPlants = await getData<Plant>(KEYS.PLANTS);
    return cachedPlants.filter((plant) => plant.is_deleted);
  }
};

export const createPlant = async (
  plant: Omit<Plant, 'id' | 'user_id' | 'created_at'>
): Promise<Plant> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  // CRITICAL: photo_filename should already be set for local images
  // Only the filename (not the image data) is stored in Firestore
  const { photo_url: _photoUrl, ...rest } = plant;
  const photoFilename = resolvePhotoFilename(plant.photo_filename, plant.photo_url);

  // Derive lifecycle_type from catalog profile if caller didn't set it explicitly
  let lifecycle_type: PlantLifecycle | null = rest.lifecycle_type ?? null;
  if (!lifecycle_type) {
    const profile = getPlantCareProfile(rest.plant_variety ?? '', rest.plant_type);
    lifecycle_type = deriveInstanceLifecycle(profile?.lifecycle, rest.plant_type);
  }

  const newPlant = {
    ...rest,
    lifecycle_type,
    photo_filename: photoFilename ?? null,
    user_id: user.uid,
    created_at: Timestamp.now(),
  };

  // Client-generated id so the optimistic local record matches the synced one
  const docRef = doc(collection(db, PLANTS_COLLECTION));
  await writeOrQueue(
    { collection: PLANTS_COLLECTION, docId: docRef.id, op: 'create', payload: newPlant },
    () => setDoc(docRef, newPlant)
  );

  const resolvedPhotoUrl = await resolveLocalImageUri(photoFilename ?? null);
  const result = {
    id: docRef.id,
    ...newPlant,
    photo_url: resolvedPhotoUrl ?? null,
    created_at: convertTimestamp(newPlant.created_at),
  } as Plant;

  // Invalidate in-memory cache so next getAllPlants re-fetches
  invalidate(CACHE_KEYS.ALL_PLANTS);

  // Update local cache
  const cachedPlants = await getData<Plant>(KEYS.PLANTS);
  await setData(KEYS.PLANTS, [...cachedPlants, result]);

  return result;
};

/**
 * Atomically create multiple plants in a single Firestore writeBatch.
 *
 * Used by the bed wizard to persist all plants for a bed in one shot —
 * cuts a typical leafy bed from ~30 writes to 3-6 row-record writes,
 * which matters on free-tier quota and on flaky mobile networks.
 *
 * Resolves photo URIs and derives lifecycle per plant just like
 * createPlant; commits as one atomic batch; invalidates cache and
 * updates AsyncStorage once at the end.
 */
export const createPlantBatch = async (
  plants: Omit<Plant, 'id' | 'user_id' | 'created_at'>[]
): Promise<Plant[]> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  if (plants.length === 0) return [];

  const batch = writeBatch(db);
  const createdAt = Timestamp.now();

  const prepared = plants.map((plant) => {
    const { photo_url: _photoUrl, ...rest } = plant;
    const photoFilename = resolvePhotoFilename(plant.photo_filename, plant.photo_url);

    let lifecycle_type: PlantLifecycle | null = rest.lifecycle_type ?? null;
    if (!lifecycle_type) {
      const profile = getPlantCareProfile(rest.plant_variety ?? '', rest.plant_type);
      lifecycle_type = deriveInstanceLifecycle(profile?.lifecycle, rest.plant_type);
    }

    const docRef = doc(collection(db, PLANTS_COLLECTION));
    const newPlant = {
      ...rest,
      lifecycle_type,
      photo_filename: photoFilename ?? null,
      user_id: user.uid,
      created_at: createdAt,
    };
    batch.set(docRef, newPlant);
    return { docRef, newPlant, photoFilename };
  });

  await writeOrQueue(
    prepared.map(({ docRef, newPlant }) => ({
      collection: PLANTS_COLLECTION,
      docId: docRef.id,
      op: 'create' as const,
      payload: newPlant,
    })),
    () => batch.commit()
  );

  const results = await Promise.all(
    prepared.map(async ({ docRef, newPlant, photoFilename }) => {
      const resolvedPhotoUrl = await resolveLocalImageUri(photoFilename ?? null);
      return {
        id: docRef.id,
        ...newPlant,
        photo_url: resolvedPhotoUrl ?? null,
        created_at: convertTimestamp(newPlant.created_at),
      } as Plant;
    })
  );

  invalidate(CACHE_KEYS.ALL_PLANTS);

  const cachedPlants = await getData<Plant>(KEYS.PLANTS);
  await setData(KEYS.PLANTS, [...cachedPlants, ...results]);

  return results;
};

export const updatePlant = async (id: string, updates: Partial<Plant>): Promise<Plant> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  await refreshAuthToken();

  const docRef = doc(db, PLANTS_COLLECTION, id);

  await verifyPlantOwnership(id, user.uid, 'update');

  // CRITICAL: photo_filename should already be set for local images
  // Only the filename (not the image data) is stored in Firestore
  const firestoreUpdates: Partial<Plant> = { ...updates };
  if ('photo_url' in firestoreUpdates) {
    delete (firestoreUpdates as Partial<Plant>).photo_url;
  }
  const { queued } = await writeOrQueue(
    {
      collection: PLANTS_COLLECTION,
      docId: id,
      op: 'update',
      payload: firestoreUpdates as Record<string, unknown>,
    },
    () => updateDoc(docRef, firestoreUpdates as Record<string, unknown>)
  );

  let updated: Plant | null;
  if (queued) {
    // Offline: build the optimistic record from the local copy
    const cached = await getCachedPlant(id);
    updated = cached ? ({ ...cached, ...updates } as Plant) : null;
  } else {
    updated = await getPlant(id);
  }
  if (!updated) throw new Error('Plant not found');

  // Invalidate in-memory cache so next getAllPlants re-fetches
  invalidate(CACHE_KEYS.ALL_PLANTS);

  // Update local cache
  const cachedPlants = await getData<Plant>(KEYS.PLANTS);
  const index = cachedPlants.findIndex((p) => p.id === id);
  if (index !== -1) {
    cachedPlants[index] = updated;
    await setData(KEYS.PLANTS, cachedPlants);
  }

  return updated;
};

export const updatePlantLocation = async (id: string, location: string): Promise<void> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  const docRef = doc(db, PLANTS_COLLECTION, id);

  await verifyPlantOwnership(id, user.uid, 'update');

  await writeOrQueue(
    { collection: PLANTS_COLLECTION, docId: id, op: 'update', payload: { location } },
    () => updateDoc(docRef, { location })
  );

  invalidate(CACHE_KEYS.ALL_PLANTS);

  await patchCachedPlant(id, { location });
};

export const updatePlantVariety = async (id: string, plantVariety: string): Promise<void> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  const docRef = doc(db, PLANTS_COLLECTION, id);

  await verifyPlantOwnership(id, user.uid, 'update');

  await writeOrQueue(
    {
      collection: PLANTS_COLLECTION,
      docId: id,
      op: 'update',
      payload: { plant_variety: plantVariety },
    },
    () => updateDoc(docRef, { plant_variety: plantVariety })
  );

  invalidate(CACHE_KEYS.ALL_PLANTS);

  await patchCachedPlant(id, { plant_variety: plantVariety });
};

/**
 * Soft-delete a plant — the record stays restorable from Archived Plants.
 *
 * Its care tasks are **disabled, not deleted**. A reversible action must not
 * destroy data: this previously cascaded to `deleteTasksForPlantIds`, which
 * removed the templates and their whole completion history, so a restore
 * returned a plant with no schedule and no record of past work. `restorePlant`
 * re-derives the schedule via `syncCareTasksForPlant`. The hard cascade belongs
 * to `permanentlyDeletePlant`, where the loss is the point.
 */
export const deletePlant = async (id: string): Promise<void> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  const docRef = doc(db, PLANTS_COLLECTION, id);

  await verifyPlantOwnership(id, user.uid, 'delete');

  const deletePayload = { is_deleted: true, deleted_at: Timestamp.now() };
  await writeOrQueue(
    { collection: PLANTS_COLLECTION, docId: id, op: 'update', payload: deletePayload },
    () => updateDoc(docRef, deletePayload)
  );

  // Invalidate in-memory cache
  invalidate(CACHE_KEYS.ALL_PLANTS);

  // Update local cache
  const cachedPlants = await getData<Plant>(KEYS.PLANTS);
  const filtered = cachedPlants.filter((p) => p.id !== id);
  await setData(KEYS.PLANTS, filtered);

  // Reversible: silence the tasks, keep the templates and their history.
  try {
    const { disableTasksForPlantIds } = await import('./tasks');
    await disableTasksForPlantIds([id]);
  } catch (error) {
    logger.warn('Failed to disable tasks for soft-deleted plant', error as Error);
  }
};

/**
 * Permanently remove a plant (hard delete) — from the Archived Plants screen.
 * Unlike deletePlant (which soft-deletes and keeps the record restorable), this
 * removes the Firestore document, cascades its tasks/logs, and purges the local
 * photo file. Not reversible. Journal entries are intentionally kept.
 */
export const permanentlyDeletePlant = async (id: string): Promise<void> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  const docRef = doc(db, PLANTS_COLLECTION, id);
  await verifyPlantOwnership(id, user.uid, 'delete');

  // Resolve the local photo before removing the record so we can purge it.
  const cached = await getCachedPlant(id);
  const photoIdentifier = cached?.photo_filename ?? cached?.photo_url ?? null;

  await writeOrQueue(
    { collection: PLANTS_COLLECTION, docId: id, op: 'delete', payload: null },
    () => deleteDoc(docRef)
  );

  invalidate(CACHE_KEYS.ALL_PLANTS);

  const cachedPlants = await getData<Plant>(KEYS.PLANTS);
  await setData(
    KEYS.PLANTS,
    cachedPlants.filter((p) => p.id !== id)
  );

  // Cascade: delete orphaned tasks and logs for this plant
  try {
    const { deleteTasksForPlantIds } = await import('./tasks');
    await deleteTasksForPlantIds([id]);
  } catch (error) {
    logger.warn('Failed to cascade-delete tasks for plant', error as Error);
  }

  // Best-effort: remove the plant's local photo file
  if (photoIdentifier) {
    try {
      const uri = await resolveLocalImageUri(photoIdentifier);
      await deleteImageLocally(uri);
    } catch (error) {
      logger.warn('Failed to delete local plant image', error as Error);
    }
  }
};

/**
 * Soft-delete every plant in a bed in one shot — used when a bed is deleted.
 *
 * Collapses what would be N×(ownership getDoc + updateDoc + AsyncStorage rewrite +
 * task cascade) into a single writeBatch, one cache invalidate, one AsyncStorage
 * rewrite, and one task cascade — keeping the JS thread free so the UI stays
 * responsive. Callers pass plants already fetched for the user's bed, so per-plant
 * ownership re-verification is skipped.
 */
export const deletePlantsForBed = async (plants: Plant[]): Promise<void> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  if (plants.length === 0) return;

  await refreshAuthToken();

  const ids = plants.map((p) => p.id);
  const deletedAt = Timestamp.now();

  const batch = writeBatch(db);
  for (const id of ids) {
    batch.update(doc(db, PLANTS_COLLECTION, id), {
      is_deleted: true,
      deleted_at: deletedAt,
    });
  }
  await writeOrQueue(
    ids.map((id) => ({
      collection: PLANTS_COLLECTION,
      docId: id,
      op: 'update' as const,
      payload: { is_deleted: true, deleted_at: deletedAt },
    })),
    () => batch.commit()
  );

  // Surgical in-memory cache update: filter deleted ids out of the warm cache
  // rather than invalidating it entirely, so the Plants tab can still serve
  // from cache without triggering a full Firestore re-fetch + image resolution.
  const idSet = new Set(ids);
  const warmPlants = getCached<Plant[]>(CACHE_KEYS.ALL_PLANTS);
  if (warmPlants !== null) {
    setCached(CACHE_KEYS.ALL_PLANTS, warmPlants.filter((p) => !idSet.has(p.id)));
  }

  // Update local AsyncStorage cache once.
  const cachedPlants = await getData<Plant>(KEYS.PLANTS);
  await setData(
    KEYS.PLANTS,
    cachedPlants.filter((p) => !idSet.has(p.id))
  );

  // Reversible (see `deletePlant`): silence the tasks, keep templates and history.
  try {
    const { disableTasksForPlantIds } = await import('./tasks');
    await disableTasksForPlantIds(ids);
  } catch (error) {
    logger.warn('Failed to disable tasks for soft-deleted bed plants', error as Error);
  }
};

export const restorePlant = async (id: string): Promise<Plant> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  const docRef = doc(db, PLANTS_COLLECTION, id);

  // Verify ownership before restoring
  const existingSnap = await withTimeoutAndRetry(() => getDoc(docRef), {
    timeoutMs: FIRESTORE_READ_TIMEOUT_MS,
  });
  if (!existingSnap.exists() || existingSnap.data().user_id !== user.uid) {
    throw new Error('Not authorized to restore this plant');
  }
  const existing = existingSnap.data();
  const reopened = wasFinishedByDelete({
    archived_at: existing.archived_at,
    deleted_at: convertTimestamp(existing.deleted_at),
    finish_reason: existing.finish_reason,
  });

  await withTimeoutAndRetry(
    () =>
      updateDoc(docRef, {
        is_deleted: false,
        deleted_at: null,
        ...(reopened ? UNFINISHED_FIELDS : {}),
      }),
    { timeoutMs: FIRESTORE_READ_TIMEOUT_MS }
  );

  const docSnap = await withTimeoutAndRetry(() => getDoc(docRef), {
    timeoutMs: FIRESTORE_READ_TIMEOUT_MS,
  });

  if (!docSnap.exists()) throw new Error('Plant not found');

  const data = docSnap.data();
  const photoIdentifier = data.photo_filename ?? data.photo_url ?? null;
  const resolvedPhotoUrl = await resolveLocalImageUri(photoIdentifier);
  const photoFilename = resolvePhotoFilename(data.photo_filename, data.photo_url);
  const restored = {
    id: docSnap.id,
    ...data,
    photo_filename: photoFilename ?? null,
    photo_url: resolvedPhotoUrl ?? null,
    plant_type: data.plant_type || 'vegetable',
    created_at: convertTimestamp(data.created_at),
    deleted_at: convertTimestamp(data.deleted_at),
    is_deleted: data.is_deleted ?? false,
  } as Plant;

  invalidate(CACHE_KEYS.ALL_PLANTS);

  const cachedPlants = await getData<Plant>(KEYS.PLANTS);
  const index = cachedPlants.findIndex((p) => p.id === id);
  if (index !== -1) {
    cachedPlants[index] = restored;
  } else {
    cachedPlants.push(restored);
  }
  await setData(KEYS.PLANTS, cachedPlants);
  if (reopened) await reopenBedForPlant(restored);

  // Bring the care schedule back. Sync rather than a blunt re-enable: the plant's
  // own care settings stay the source of truth for which task types belong on it,
  // and `computeNextDueAt` re-bases the due dates so a plant restored after a long
  // gap does not return showing weeks of overdue work it never missed.
  try {
    const { syncCareTasksForPlant } = await import('./tasks');
    await syncCareTasksForPlant(restored);
  } catch (error) {
    logger.warn('Failed to restore care tasks for plant', error as Error);
  }

  return restored;
};

/**
 * Restore every plant in a group in one shot — the "Restore all" action on the
 * Archived Plants screen.
 *
 * Collapses what used to be a sequential loop of N×(ownership getDoc + updateDoc +
 * getDoc re-read + image resolve + AsyncStorage rewrite) into a single writeBatch,
 * one cache invalidate, and one AsyncStorage rewrite. Callers pass plants already
 * fetched for the user, so per-plant ownership re-verification is skipped. The
 * caller re-fetches fresh state afterward, so this does not need to return the
 * hydrated plants.
 */
export const restorePlantsForBed = async (plants: Plant[]): Promise<void> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  if (plants.length === 0) return;

  await refreshAuthToken();

  const patches = new Map<string, Partial<Plant>>(
    plants.map((plant) => [
      plant.id,
      {
        is_deleted: false,
        deleted_at: null,
        ...(wasFinishedByDelete(plant) ? UNFINISHED_FIELDS : {}),
      },
    ])
  );
  const restored = plants.map((plant) => ({ ...plant, ...patches.get(plant.id) }));

  const batch = writeBatch(db);
  for (const [id, patch] of patches) {
    batch.update(doc(db, PLANTS_COLLECTION, id), patch);
  }
  await writeOrQueue(
    [...patches].map(([id, patch]) => ({
      collection: PLANTS_COLLECTION,
      docId: id,
      op: 'update' as const,
      payload: { ...patch },
    })),
    () => batch.commit()
  );

  // The restored plants become active again — invalidate so the Plants tab
  // re-fetches them instead of serving a stale (deleted-out) warm cache.
  invalidate(CACHE_KEYS.ALL_PLANTS);

  // Update local AsyncStorage cache once: clear the deletion flags on matching rows.
  const cachedPlants = await getData<Plant>(KEYS.PLANTS);
  await setData(
    KEYS.PLANTS,
    cachedPlants.map((p) => ({ ...p, ...patches.get(p.id) }))
  );

  // Bring each plant's care schedule back — same reasoning as `restorePlant`.
  // `rebuildCareTasksForAllPlants` is the sequential fan-out over the same sync.
  try {
    const { rebuildCareTasksForAllPlants } = await import('./tasks');
    await rebuildCareTasksForAllPlants(restored);
  } catch (error) {
    logger.warn('Failed to restore care tasks for bed plants', error as Error);
  }
};

/**
 * Permanently remove every plant in a group (hard delete) — the "Delete all"
 * action on the Archived Plants screen.
 *
 * Bulk counterpart to permanentlyDeletePlant: collapses N×(ownership getDoc +
 * deleteDoc + AsyncStorage rewrite + task cascade) into a single writeBatch, one
 * cache invalidate, one AsyncStorage rewrite, and one task cascade. Callers pass
 * plants already fetched for the user, so per-plant ownership re-verification is
 * skipped. Not reversible. Journal entries are intentionally kept.
 */
export const permanentlyDeletePlantsForBed = async (plants: Plant[]): Promise<void> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  if (plants.length === 0) return;

  await refreshAuthToken();

  const ids = plants.map((p) => p.id);

  const batch = writeBatch(db);
  for (const id of ids) {
    batch.delete(doc(db, PLANTS_COLLECTION, id));
  }
  await writeOrQueue(
    ids.map((id) => ({
      collection: PLANTS_COLLECTION,
      docId: id,
      op: 'delete' as const,
      payload: null,
    })),
    () => batch.commit()
  );

  invalidate(CACHE_KEYS.ALL_PLANTS);

  // Update local AsyncStorage cache once.
  const idSet = new Set(ids);
  const cachedPlants = await getData<Plant>(KEYS.PLANTS);
  await setData(
    KEYS.PLANTS,
    cachedPlants.filter((p) => !idSet.has(p.id))
  );

  // Cascade: delete orphaned tasks and logs for all plants at once.
  try {
    const { deleteTasksForPlantIds } = await import('./tasks');
    await deleteTasksForPlantIds(ids);
  } catch (error) {
    logger.warn('Failed to cascade-delete tasks for deleted plants', error as Error);
  }

  // Best-effort: purge each plant's local photo file. We already hold full Plant
  // objects, so no getCachedPlant lookup is needed.
  for (const plant of plants) {
    const photoIdentifier = plant.photo_filename ?? plant.photo_url ?? null;
    if (!photoIdentifier) continue;
    try {
      const uri = await resolveLocalImageUri(photoIdentifier);
      await deleteImageLocally(uri);
    } catch (error) {
      logger.warn('Failed to delete local plant image', error as Error);
    }
  }
};

/**
 * Save an image to local storage and return local URI + filename
 * This should be called BEFORE creating/updating a plant
 * @param sourceUri - Source image URI (from picker or camera)
 * @returns Local file URI and filename for persistence
 */
export const savePlantImage = async (sourceUri: string): Promise<SavedImage> => {
  return saveImageLocallyWithFilename(sourceUri, 'plant');
};

/**
 * Pin a manual growth stage override on a plant.
 * Records the event in growth_stage_history.
 */
export const pinGrowthStage = async (plantId: string, stage: GrowthStage): Promise<void> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  await refreshAuthToken();

  const plantRef = doc(db, PLANTS_COLLECTION, plantId);
  let existing: Plant | null;
  try {
    const snap = await withTimeoutAndRetry(() => getDoc(plantRef), {
      timeoutMs: FIRESTORE_READ_TIMEOUT_MS,
    });
    existing = snap.exists() ? (snap.data() as Plant) : null;
  } catch (error) {
    if (!isOfflineWriteError(error)) throw error;
    existing = await getCachedPlant(plantId);
  }
  if (!existing) throw new Error('Plant not found');

  const history: GrowthStageHistoryEntry[] = [
    ...(existing.growth_stage_history ?? []),
    { stage, pinnedAt: new Date().toISOString() },
  ];

  const pinPayload = { growth_stage_pinned: stage, growth_stage_history: history };
  await writeOrQueue(
    { collection: PLANTS_COLLECTION, docId: plantId, op: 'update', payload: pinPayload },
    () => updateDoc(plantRef, pinPayload as Record<string, unknown>)
  );

  invalidate(CACHE_KEYS.ALL_PLANTS);

  await patchCachedPlant(plantId, pinPayload);
};

/**
 * Remove a pinned growth stage override — reverts to computed stage.
 * Records the unpin timestamp on the last history entry.
 */
export const unpinGrowthStage = async (plantId: string): Promise<void> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  await refreshAuthToken();

  const plantRef = doc(db, PLANTS_COLLECTION, plantId);
  let existing: Plant | null;
  try {
    const snap = await withTimeoutAndRetry(() => getDoc(plantRef), {
      timeoutMs: FIRESTORE_READ_TIMEOUT_MS,
    });
    existing = snap.exists() ? (snap.data() as Plant) : null;
  } catch (error) {
    if (!isOfflineWriteError(error)) throw error;
    existing = await getCachedPlant(plantId);
  }
  if (!existing) throw new Error('Plant not found');

  const history = [...(existing.growth_stage_history ?? [])];
  // Mark the last pin entry as unpinned
  if (history.length > 0) {
    const lastEntry = history.at(-1)!;
    if (!lastEntry.unpinnedAt) {
      history[history.length - 1] = {
        ...lastEntry,
        unpinnedAt: new Date().toISOString(),
      };
    }
  }

  const unpinPayload = { growth_stage_pinned: null, growth_stage_history: history };
  await writeOrQueue(
    { collection: PLANTS_COLLECTION, docId: plantId, op: 'update', payload: unpinPayload },
    () => updateDoc(plantRef, unpinPayload as Record<string, unknown>)
  );

  invalidate(CACHE_KEYS.ALL_PLANTS);

  await patchCachedPlant(plantId, unpinPayload);
};

const bedLayerRank = (l: BedLayer | null | undefined): number => {
  if (!l) return BED_LAYER_ORDER.length;
  const i = BED_LAYER_ORDER.indexOf(l);
  return i === -1 ? BED_LAYER_ORDER.length : i;
};

/**
 * The plants growing in a given bed, ordered by layer (canopy→ground_cover) then by
 * user-controlled `sort_order` within each layer. Filters from in-memory cache.
 *
 * Finished crops are left out. They used to come back too, so the bed's layout and
 * edit form showed them as planted, and deleting the bed deleted its crop history.
 */
export const getPlantsByBed = async (bedId: string): Promise<Plant[]> => {
  const all = await getAllPlants();
  const filtered = all.filter((p) => p.bed_id === bedId && isLivePlant(p));
  return filtered.sort((a, b) => {
    const layerDiff = bedLayerRank(a.bed_layer) - bedLayerRank(b.bed_layer);
    if (layerDiff !== 0) return layerDiff;
    return (a.sort_order ?? 0) - (b.sort_order ?? 0);
  });
};

/** The user's own plant, from Firestore or — offline — the local copy. Throws when it is neither. */
const readOwnPlant = async (plantId: string, action: string): Promise<Plant> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  await refreshAuthToken();

  let plant: Plant | null;
  try {
    const snap = await withTimeoutAndRetry(() => getDoc(doc(db, PLANTS_COLLECTION, plantId)), {
      timeoutMs: FIRESTORE_READ_TIMEOUT_MS,
    });
    plant =
      snap.exists() && snap.data().user_id === user.uid
        ? ({ id: plantId, ...snap.data() } as Plant)
        : null;
  } catch (error) {
    if (!isOfflineWriteError(error)) throw error;
    plant = await getCachedPlant(plantId);
  }
  if (!plant) throw new Error(`Not authorized to ${action} this plant`);
  return plant;
};

/** Write a patch to the plant (queued when offline) and to every local copy. */
const writePlantPatch = async (plantId: string, patch: Partial<Plant>): Promise<void> => {
  await writeOrQueue(
    { collection: PLANTS_COLLECTION, docId: plantId, op: 'update', payload: { ...patch } },
    () => updateDoc(doc(db, PLANTS_COLLECTION, plantId), patch)
  );
  await patchLocalPlant(plantId, patch);
};

/** The plant's bed with every plant on record for it, finished crops included; null without one. */
const readBedOfPlant = async (plant: Plant): Promise<{ bed: Bed; bedPlants: Plant[] } | null> => {
  if (!plant.bed_id) return null;
  const { getBed } = await import('./beds');
  const bed = await getBed(plant.bed_id);
  if (!bed) return null;
  const stored = await getStoredPlants();
  return { bed, bedPlants: stored.filter((other) => other.bed_id === plant.bed_id) };
};

/**
 * A crop is back in its bed: end the bed's rest and undo what finishing it wrote.
 * A bed deleted since comes back too, or the plant would sit in a bed nobody can
 * open. Best effort.
 */
const reopenBedForPlant = async (plant: Plant): Promise<void> => {
  try {
    const context = await readBedOfPlant(plant);
    if (!context) return;
    const { updateBed } = await import('./beds');
    const { updates, endRest } = bedEffectOfBringBack({ plant, ...context });
    const bedPatch = {
      ...updates,
      ...(endRest ? { is_resting: false, resting_until: null } : {}),
      ...(context.bed.is_deleted ? { is_deleted: false } : {}),
    };
    if (Object.keys(bedPatch).length > 0) await updateBed(context.bed.id, bedPatch);
  } catch (error) {
    logger.warn('Failed to reopen the bed of a plant brought back', error as Error);
  }
};

export interface FinishPlantOptions {
  reason?: FinishReason;
  /** Farm date (YYYY-MM-DD) the crop ended; today when left out or still to come. */
  finishedOn?: string;
}

/**
 * Finish a plant of any lifecycle: it leaves the garden and keeps its record.
 * - Sets archived_at, the finish date (`cleared_date`) and the reason
 * - Disables its care tasks
 * - Updates the bed's rotation history, and rests the bed once nothing grows in it
 *
 * Not a delete: the record moves to Past crops and can be brought back with
 * `unarchivePlant`.
 */
export const archivePlant = async (
  plantId: string,
  options: FinishPlantOptions = {}
): Promise<void> => {
  const plant = await readOwnPlant(plantId, 'finish');
  const finishedOn = resolveFinishDate(options.finishedOn);

  await writePlantPatch(plantId, {
    cleared_date: finishedOn,
    archived_at: new Date().toISOString(),
    finish_reason: options.reason ?? 'harvested',
    finish_snoozed_until: null,
  });

  // Disable all care task templates for this plant
  try {
    const { disableTasksForPlant } = await import('./tasks');
    await disableTasksForPlant(plantId);
  } catch (error) {
    logger.warn('archivePlant: failed to disable tasks', error as Error);
  }

  // Update bed rotation history, and start its rest once the last crop is out
  try {
    const context = await readBedOfPlant(plant);
    if (!context) return;
    const { markBedAsResting, updateBed } = await import('./beds');
    const { updates, restDays } = bedEffectOfFinish({ plant, finishedOn, ...context });
    if (Object.keys(updates).length > 0) await updateBed(context.bed.id, updates);
    if (restDays !== null) await markBedAsResting(context.bed.id, restDays);
  } catch (error) {
    logger.warn('archivePlant: failed to update bed', error as Error);
  }
};

/**
 * Bring a finished plant back to the garden with its care schedule, for a crop
 * finished by mistake or one that sprouted again.
 */
export const unarchivePlant = async (plantId: string): Promise<void> => {
  const plant = await readOwnPlant(plantId, 'bring back');

  await writePlantPatch(plantId, UNFINISHED_FIELDS);
  const revived: Plant = { ...plant, ...UNFINISHED_FIELDS };
  await reopenBedForPlant(revived);

  // Sync, not a blunt re-enable — same reasoning as `restorePlant`.
  try {
    const { syncCareTasksForPlant } = await import('./tasks');
    await syncCareTasksForPlant(revived);
  } catch (error) {
    logger.warn('unarchivePlant: failed to restore care tasks', error as Error);
  }
};

/**
 * Keep a harvested crop as a ratoon: the same plant and record, one round
 * further, with its stage and next harvest counted from the new start.
 */
export const startRatoon = async (plantId: string): Promise<void> => {
  const plant = await readOwnPlant(plantId, 'update');
  await writePlantPatch(plantId, ratoonPatch(plant));
};

/** "Still growing": hold the question about the end of a crop back for a while. */
export const snoozeCropFinish = async (plantId: string): Promise<void> => {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  await verifyPlantOwnership(plantId, user.uid, 'update');
  await writePlantPatch(plantId, { finish_snoozed_until: finishSnoozeUntil() });
};
