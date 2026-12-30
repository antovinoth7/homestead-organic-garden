import { useEffect, useState } from 'react';
import { getBed, peekCachedBed } from '@/services/beds';
import type { Bed } from '@/types/database.types';
import { logger } from '@/utils/logger';

/**
 * The bed a plant names, or null when it names none, or when the bed was deleted
 * and so has no screen to open. Paints from memory, then checks with the server.
 */
export function useLiveBed(bedId: string | null | undefined): Bed | null {
  const [checked, setChecked] = useState<Bed | null>(null);

  useEffect(() => {
    if (!bedId) return;
    let cancelled = false;
    getBed(bedId)
      .then((bed) => {
        if (!cancelled) setChecked(bed);
      })
      .catch((error: unknown) => logger.warn('useLiveBed: bed unavailable', error as Error));
    return () => {
      cancelled = true;
    };
  }, [bedId]);

  if (!bedId) return null;
  const bed = checked?.id === bedId ? checked : peekCachedBed(bedId);
  return bed && !bed.is_deleted ? bed : null;
}
