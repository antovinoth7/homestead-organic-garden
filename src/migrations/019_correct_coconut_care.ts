import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { withTimeoutAndRetry, FIRESTORE_READ_TIMEOUT_MS } from '@/utils/firestoreTimeout';
import { getData, setData, KEYS } from '@/lib/storage';
import { logger } from '@/utils/logger';
import type { PlantProfiles } from '@/types/database.types';
import { plannedPalmCareFix, planCoconutEntryFix } from './correctedCoconutCareLogic';

const SETTINGS_COLLECTION = 'user_settings';
const PLANTS_COLLECTION = 'plants';
const PLANT_PROFILES_FIELD = 'plantProfiles';

/** Firestore caps a batch at 500 writes. */
const BATCH_LIMIT = 500;

/**
 * Moves saved coconut palms onto the corrected watering and manure intervals,
 * where the numbers on them are still the app's own, and does the same for a
 * saved Coconut catalog entry.
 *
 * Existing care tasks keep their old interval until the plant is saved again or
 * the grower taps Rebuild Care Schedule in Settings.
 *
 * Idempotent: a corrected palm or entry no longer matches an old set.
 */
export async function correctCoconutCare(userId: string): Promise<void> {
  await fixGardenPalms(userId);
  await fixStoredEntry(userId);
}

async function fixGardenPalms(userId: string): Promise<void> {
  const snapshot = await withTimeoutAndRetry(
    () =>
      getDocs(
        query(
          collection(db, PLANTS_COLLECTION),
          where('user_id', '==', userId),
          where('plant_type', '==', 'coconut_tree')
        )
      ),
    { timeoutMs: FIRESTORE_READ_TIMEOUT_MS }
  );

  const targets = snapshot.docs.flatMap((snap) => {
    const patch = plannedPalmCareFix(snap.data());
    return patch ? [{ ref: snap.ref, patch }] : [];
  });
  if (targets.length === 0) return;

  const commits: Promise<void>[] = [];
  for (let i = 0; i < targets.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const { ref, patch } of targets.slice(i, i + BATCH_LIMIT)) {
      batch.update(ref, patch);
    }
    commits.push(
      withTimeoutAndRetry(() => batch.commit(), { timeoutMs: FIRESTORE_READ_TIMEOUT_MS })
    );
  }
  await Promise.all(commits);

  logger.info(`Migration 019: corrected the care intervals of ${targets.length} coconut palm(s)`);
}

async function fixStoredEntry(userId: string): Promise<void> {
  const docRef = doc(db, SETTINGS_COLLECTION, userId);
  const snapshot = await withTimeoutAndRetry(() => getDoc(docRef), {
    timeoutMs: FIRESTORE_READ_TIMEOUT_MS,
  });
  if (!snapshot.exists()) return;

  const remote = snapshot.data()[PLANT_PROFILES_FIELD] as PlantProfiles | undefined;
  const next = remote ? planCoconutEntryFix(remote) : null;

  if (next) {
    // Not a merge write: `merge: true` deep-merges nested maps, so a dropped
    // figure would survive in Firestore. The field is replaced whole.
    await withTimeoutAndRetry(
      () =>
        setDoc(docRef, { [PLANT_PROFILES_FIELD]: next }, { mergeFields: [PLANT_PROFILES_FIELD] }),
      { timeoutMs: FIRESTORE_READ_TIMEOUT_MS }
    );
  }

  // Keep the local copy in step, or the next read re-caches the old entry from
  // AsyncStorage before the Firestore sync lands.
  const stored = await getData<PlantProfiles>(KEYS.PLANT_PROFILES);
  if (stored.length > 0 && stored[0]) {
    const localNext = planCoconutEntryFix(stored[0]);
    if (localNext) await setData(KEYS.PLANT_PROFILES, [localNext]);
  }

  if (next) logger.info('Migration 019: corrected the saved Coconut catalog entry');
}
