import { Timestamp, collection, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { withTimeoutAndRetry, FIRESTORE_READ_TIMEOUT_MS } from '@/utils/firestoreTimeout';
import { CACHE_KEYS, invalidate } from '@/lib/dataCache';
import { getData, setData, KEYS } from '@/lib/storage';
import { convertTimestamp } from '@/utils/dateHelpers';
import { logger } from '@/utils/logger';
import type { Plant, TaskTemplate } from '@/types/database.types';
import { plannedLeafTaskFix } from './leafHarvestTaskLogic';

const TASKS_COLLECTION = 'task_templates';
const PLANTS_COLLECTION = 'plants';

/** Firestore caps a batch at 500 writes. */
const BATCH_LIMIT = 500;

/**
 * Switches off the "Harvest leaves" task older builds gave every perennial,
 * and dates the one on a real leaf crop to its own first cut and interval.
 *
 * Idempotent: a task that is off, or already in step with its plant, needs
 * nothing more.
 */
export async function correctLeafHarvestTasks(userId: string): Promise<void> {
  // One equality filter, and the task type is picked out here: a second one
  // would need an index of its own.
  const taskDocs = await withTimeoutAndRetry(
    () => getDocs(query(collection(db, TASKS_COLLECTION), where('user_id', '==', userId))),
    { timeoutMs: FIRESTORE_READ_TIMEOUT_MS }
  );
  const leafTasks = taskDocs.docs.filter((snap) => snap.data().task_type === 'harvest_leaves');
  if (leafTasks.length === 0) return;

  const plantDocs = await withTimeoutAndRetry(
    () => getDocs(query(collection(db, PLANTS_COLLECTION), where('user_id', '==', userId))),
    { timeoutMs: FIRESTORE_READ_TIMEOUT_MS }
  );
  const plants = new Map(
    plantDocs.docs.map((snap) => {
      const data = snap.data();
      const created_at = convertTimestamp(data.created_at);
      return [snap.id, { ...data, id: snap.id, created_at } as Plant] as const;
    })
  );

  const fixes = leafTasks.flatMap((snap) => {
    const data = snap.data();
    const next_due_at = convertTimestamp(data.next_due_at);
    const template = { ...data, id: snap.id, next_due_at } as TaskTemplate;
    const patch = plannedLeafTaskFix(template, plants.get(template.plant_id ?? ''));
    return patch ? [{ ref: snap.ref, id: snap.id, patch }] : [];
  });
  if (fixes.length === 0) return;

  const commits: Promise<void>[] = [];
  for (let i = 0; i < fixes.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const { ref, patch } of fixes.slice(i, i + BATCH_LIMIT)) {
      batch.update(ref, {
        ...patch,
        ...(patch.next_due_at
          ? { next_due_at: Timestamp.fromDate(new Date(patch.next_due_at)) }
          : {}),
      });
    }
    commits.push(
      withTimeoutAndRetry(() => batch.commit(), { timeoutMs: FIRESTORE_READ_TIMEOUT_MS })
    );
  }
  await Promise.all(commits);

  await fixLocalCopy(new Map(fixes.map(({ id, patch }) => [id, patch])));
  logger.info(`Migration 020: corrected ${fixes.length} leaf harvest task(s)`);
}

/** Or a launch without a signal would paint the old tasks from the phone's copy. */
async function fixLocalCopy(patches: ReadonlyMap<string, Partial<TaskTemplate>>): Promise<void> {
  const stored = await getData<TaskTemplate>(KEYS.TASKS);
  if (stored.some((task) => patches.has(task.id))) {
    await setData(
      KEYS.TASKS,
      stored.map((task) => ({ ...task, ...patches.get(task.id) }))
    );
  }
  invalidate(CACHE_KEYS.TASK_TEMPLATES);
}
