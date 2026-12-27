import { Bed, CropFamily, PestHistoryItem } from '@/types/database.types';
import { db, auth, refreshAuthToken } from '@/lib/firebase';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  query,
  where,
} from 'firebase/firestore';
import { getData, setData, KEYS } from '@/lib/storage';
import { writeOrQueue } from '@/lib/offlineWrite';
import { withTimeoutAndRetry, CACHED_READ_OPTIONS } from '@/utils/firestoreTimeout';
import { logError } from '@/utils/errorLogging';
import { logger } from '@/utils/logger';
import { getCached, peekCached, invalidate, dedup, CACHE_KEYS } from '@/lib/dataCache';
import {
  getTransitionInputs as getTransitionInputsConfig,
  validateCompanionPair as validateCompanionPairConfig,
} from '@/config/beds';
import { getPlantsByBed, deletePlantsForBed } from '@/services/plants';
import type { CompanionValidation } from '@/config/beds';
import { normalizeBed } from '@/services/bedLogic';

// Pure domain logic lives in `bedLogic.ts` (no Firestore/RN imports, unit-tested).
// Re-exported here so existing `@/services/beds` import sites keep working.
export { normalizeBed, getHarvestGapWarnings, getCrossBedStatus } from '@/services/bedLogic';

const BEDS_COLLECTION = 'beds';

// ─── CRUD ─────────────────────────────────────────────────────────────────────

export async function getBeds(): Promise<Bed[]> {
  const cached = getCached<Bed[]>(CACHE_KEYS.BEDS);
  if (cached) return cached;

  return dedup(CACHE_KEYS.BEDS, async () => {
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');
    await refreshAuthToken();

    try {
      // Soft deletes are filtered client-side, never with `where('is_deleted','==',false)`.
      // A Firestore equality filter does not match documents where the field is
      // absent, so a bed written without the flag would be silently omitted here
      // while being perfectly alive — and callers treat "missing from this list"
      // as "deleted". `normalizeBed` already defaults the flag on read.
      const q = query(collection(db, BEDS_COLLECTION), where('user_id', '==', user.uid));
      const snapshot = await withTimeoutAndRetry(() => getDocs(q), CACHED_READ_OPTIONS);

      const beds = snapshot.docs
        .map((d) => normalizeBed(d.id, d.data() as Record<string, unknown>))
        .filter((bed) => bed.is_deleted !== true);
      await setData(KEYS.BEDS, beds);
      return beds;
    } catch (error) {
      logger.warn('getBeds: Firestore failed, using cache', error as Error);
      logError('network', 'getBeds failed', error as Error, { userId: user.uid });
      return getData<Bed>(KEYS.BEDS);
    }
  });
}

/**
 * Warm read for an instant first paint: the in-memory list (fresh or not),
 * otherwise the AsyncStorage copy. Never touches the network — unlike
 * `getBeds`, which on a cold start waits on Firestore before falling back.
 */
export async function getStoredBeds(): Promise<Bed[]> {
  const warm = peekCached<Bed[]>(CACHE_KEYS.BEDS);
  if (warm) return warm;
  return getData<Bed>(KEYS.BEDS);
}

/**
 * One bed as the in-memory list holds it, whatever its age, or null.
 * Synchronous and network-free: an instant first paint for the bed detail
 * before `getBed` revalidates.
 */
export function peekCachedBed(id: string): Bed | null {
  return peekCached<Bed[]>(CACHE_KEYS.BEDS)?.find((bed) => bed.id === id) ?? null;
}

export async function getBed(id: string): Promise<Bed | null> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  await refreshAuthToken();

  try {
    // The cached-read policy, like the list reads: a stalled link reaches the
    // stored copy below after one read timeout, not three plus backoff.
    const snap = await withTimeoutAndRetry(
      () => getDoc(doc(db, BEDS_COLLECTION, id)),
      CACHED_READ_OPTIONS
    );
    if (!snap.exists()) return null;
    return normalizeBed(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    logger.warn('getBed: Firestore failed', error as Error);
    const cached = await getData<Bed>(KEYS.BEDS);
    return cached.find((b) => b.id === id) ?? null;
  }
}

export async function addBed(
  data: Omit<Bed, 'id' | 'user_id' | 'created_at' | 'updated_at'>
): Promise<Bed> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  await refreshAuthToken();

  const now = new Date().toISOString();
  const payload = {
    ...data,
    user_id: user.uid,
    is_deleted: false,
    created_at: now,
    updated_at: now,
  };

  // Client-generated id so the optimistic local record matches the synced one
  const docRef = doc(collection(db, BEDS_COLLECTION));
  await writeOrQueue(
    { collection: BEDS_COLLECTION, docId: docRef.id, op: 'create', payload },
    () => setDoc(docRef, payload)
  );

  invalidate(CACHE_KEYS.BEDS);
  const newBed: Bed = { id: docRef.id, ...payload };

  // Keep the AsyncStorage copy in sync so the bed is visible offline
  const cachedBeds = await getData<Bed>(KEYS.BEDS);
  await setData(KEYS.BEDS, [...cachedBeds, newBed]);

  return newBed;
}

export async function updateBed(
  id: string,
  updates: Partial<Omit<Bed, 'id' | 'user_id' | 'created_at'>>
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  await refreshAuthToken();

  const payload = { ...updates, updated_at: new Date().toISOString() };

  await writeOrQueue({ collection: BEDS_COLLECTION, docId: id, op: 'update', payload }, () =>
    updateDoc(doc(db, BEDS_COLLECTION, id), payload)
  );

  invalidate(CACHE_KEYS.BEDS);

  // Keep the AsyncStorage copy in sync so the change is visible offline
  const cachedBeds = await getData<Bed>(KEYS.BEDS);
  const index = cachedBeds.findIndex((b) => b.id === id);
  if (index !== -1) {
    cachedBeds[index] = { ...cachedBeds[index]!, ...payload };
    await setData(KEYS.BEDS, cachedBeds);
  }
}

export async function deleteBed(id: string): Promise<void> {
  await updateBed(id, { is_deleted: true });
  // Remove the bed's plants from the system too (soft-delete + task cascade),
  // batched in one shot so the cascade doesn't stall the UI thread.
  const plants = await getPlantsByBed(id);
  if (plants.length > 0) await deletePlantsForBed(plants);
  // Bed-level tasks (Water/soil inputs) carry no plant_id, so the plant cascade
  // above misses them — delete them (and their logs) explicitly so they don't
  // linger in the Care Plan as orphaned "General" tasks. Dynamic import avoids a
  // beds↔tasks static import cycle.
  const { deleteTasksForBedIds } = await import('@/services/tasks');
  await deleteTasksForBedIds([id]);
}

export async function restoreBed(id: string): Promise<void> {
  // Un-delete a soft-deleted bed so it (and any restored plants) reappear.
  await updateBed(id, { is_deleted: false });
}

export async function getDeletedBeds(): Promise<Bed[]> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');
  await refreshAuthToken();

  try {
    const q = query(
      collection(db, BEDS_COLLECTION),
      where('user_id', '==', user.uid),
      where('is_deleted', '==', true)
    );
    const snapshot = await withTimeoutAndRetry(() => getDocs(q), CACHED_READ_OPTIONS);
    return snapshot.docs.map((d) => normalizeBed(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    logger.warn('getDeletedBeds: Firestore failed, using cache', error as Error);
    const cached = await getData<Bed>(KEYS.BEDS);
    return cached.filter((b) => b.is_deleted);
  }
}

export async function markBedAsResting(id: string, durationDays: number = 45): Promise<void> {
  const restingUntil = new Date();
  restingUntil.setDate(restingUntil.getDate() + durationDays);
  await updateBed(id, { is_resting: true, resting_until: restingUntil.toISOString() });
}

export async function endBedRest(id: string): Promise<void> {
  await updateBed(id, { is_resting: false, resting_until: null });
}

/** A new crop went into the bed, so a rest it was given is over. No write when it was not resting. */
export async function endBedRestForNewCrop(id: string): Promise<void> {
  const bed = await getBed(id);
  if (bed?.is_resting) await endBedRest(id);
}

// Bed soil-input dates (last_water_date / last_jeevamrutha_date / last_weeding_date)
// are now stamped by completing the matching bed task in the Care Plan
// (see markTaskDone in services/tasks.ts) — the single completion surface.

// ─── Domain helpers ───────────────────────────────────────────────────────────

export function getTransitionInputs(
  from: CropFamily,
  to: CropFamily,
  pestHistory: PestHistoryItem[]
): string[] {
  return getTransitionInputsConfig(from, to, pestHistory);
}

export function validateCompanionPair(a: string, b: string): CompanionValidation {
  return validateCompanionPairConfig(a, b);
}

