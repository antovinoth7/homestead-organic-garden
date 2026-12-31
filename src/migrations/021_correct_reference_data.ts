import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type QueryDocumentSnapshot,
  type UpdateData,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { withTimeoutAndRetry, FIRESTORE_READ_TIMEOUT_MS } from '@/utils/firestoreTimeout';
import { CACHE_KEYS, invalidate } from '@/lib/dataCache';
import { getData, setData, KEYS } from '@/lib/storage';
import { convertTimestamp } from '@/utils/dateHelpers';
import { logger } from '@/utils/logger';
import type { Plant, PlantProfiles, TaskTemplate } from '@/types/database.types';
import {
  plannedFeedingTaskFix,
  plannedReferencePlantFix,
  planReferenceEntryFixes,
} from './correctedReferenceDataLogic';

const SETTINGS_COLLECTION = 'user_settings';
const PLANTS_COLLECTION = 'plants';
const TASKS_COLLECTION = 'task_templates';
const PLANT_PROFILES_FIELD = 'plantProfiles';

/** Firestore caps a batch at 500 writes. */
const BATCH_LIMIT = 500;

/**
 * Carries the reference data corrected on 30 and 31 December 2026 to what is
 * already saved: catalog entries holding a copy of an old figure, trees fed on
 * the app's old interval, and those trees' feeding tasks.
 *
 * Idempotent: a corrected entry, plant or task no longer matches an old figure.
 */
export async function correctReferenceData(userId: string): Promise<void> {
  await fixStoredEntries(userId);
  await fixGarden(userId);
}

async function fixStoredEntries(userId: string): Promise<void> {
  const docRef = doc(db, SETTINGS_COLLECTION, userId);
  const snapshot = await withTimeoutAndRetry(() => getDoc(docRef), {
    timeoutMs: FIRESTORE_READ_TIMEOUT_MS,
  });

  const remote = snapshot.data()?.[PLANT_PROFILES_FIELD] as PlantProfiles | undefined;
  const next = remote ? planReferenceEntryFixes(remote) : null;
  if (next) {
    // Not a merge write: `merge: true` deep-merges nested maps, so a dropped
    // figure would survive in Firestore. The field is replaced whole.
    await withTimeoutAndRetry(
      () =>
        setDoc(docRef, { [PLANT_PROFILES_FIELD]: next }, { mergeFields: [PLANT_PROFILES_FIELD] }),
      { timeoutMs: FIRESTORE_READ_TIMEOUT_MS }
    );
    logger.info('Migration 021: corrected saved catalog entries');
  }

  // Keep the local copy in step, or the next read re-caches the old entry from
  // AsyncStorage before the Firestore sync lands.
  const [stored] = await getData<PlantProfiles>(KEYS.PLANT_PROFILES);
  const localNext = stored ? planReferenceEntryFixes(stored) : null;
  if (localNext) await setData(KEYS.PLANT_PROFILES, [localNext]);
}

async function fixGarden(userId: string): Promise<void> {
  const plantDocs = await readOwned(PLANTS_COLLECTION, userId);
  const plants = new Map<string, Plant>();
  const plantFixes = plantDocs.flatMap((snap) => {
    const data = snap.data();
    const patch = plannedReferencePlantFix(data);
    const created_at = convertTimestamp(data.created_at);
    plants.set(snap.id, { ...data, ...patch, id: snap.id, created_at } as Plant);
    return patch ? [{ ref: snap.ref, id: snap.id, patch }] : [];
  });

  // Read even when no plant needs a fix: a run cut off between the two writes
  // leaves corrected plants beside tasks that are not.
  const taskDocs = await readOwned(TASKS_COLLECTION, userId);
  const taskFixes = taskDocs.flatMap((snap) => {
    const data = snap.data();
    const next_due_at = convertTimestamp(data.next_due_at);
    const template = { ...data, id: snap.id, next_due_at } as TaskTemplate;
    const patch = plannedFeedingTaskFix(template, plants.get(template.plant_id ?? ''));
    return patch ? [{ ref: snap.ref, id: snap.id, patch }] : [];
  });

  await commitUpdates(plantFixes.map(({ ref, patch }) => ({ ref, data: { ...patch } })));
  await commitUpdates(
    taskFixes.map(({ ref, patch }) => ({
      ref,
      data: {
        ...patch,
        ...(patch.next_due_at
          ? { next_due_at: Timestamp.fromDate(new Date(patch.next_due_at)) }
          : {}),
      },
    }))
  );

  // Or a launch without a signal would paint the old ones from the phone's copy.
  await fixLocalCopy<Plant>(KEYS.PLANTS, plantFixes);
  await fixLocalCopy<TaskTemplate>(KEYS.TASKS, taskFixes);
  invalidate(CACHE_KEYS.ALL_PLANTS);
  invalidate(CACHE_KEYS.TASK_TEMPLATES);

  if (plantFixes.length + taskFixes.length > 0) {
    logger.info(
      `Migration 021: corrected ${plantFixes.length} plant(s) and ${taskFixes.length} feeding task(s)`
    );
  }
}

async function readOwned(
  collectionName: string,
  userId: string
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const snapshot = await withTimeoutAndRetry(
    () => getDocs(query(collection(db, collectionName), where('user_id', '==', userId))),
    { timeoutMs: FIRESTORE_READ_TIMEOUT_MS }
  );
  return snapshot.docs;
}

interface DocumentUpdate {
  ref: DocumentReference;
  data: UpdateData<DocumentData>;
}

async function commitUpdates(updates: readonly DocumentUpdate[]): Promise<void> {
  const commits: Promise<void>[] = [];
  for (let i = 0; i < updates.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const { ref, data } of updates.slice(i, i + BATCH_LIMIT)) batch.update(ref, data);
    commits.push(
      withTimeoutAndRetry(() => batch.commit(), { timeoutMs: FIRESTORE_READ_TIMEOUT_MS })
    );
  }
  await Promise.all(commits);
}

async function fixLocalCopy<T extends { id: string }>(
  key: string,
  fixes: readonly { id: string; patch: Partial<T> }[]
): Promise<void> {
  const patches = new Map(fixes.map(({ id, patch }) => [id, patch]));
  const stored = await getData<T>(key);
  if (!stored.some((item) => patches.has(item.id))) return;
  await setData(
    key,
    stored.map((item) => ({ ...item, ...patches.get(item.id) }))
  );
}
