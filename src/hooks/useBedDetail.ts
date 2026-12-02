import { useState, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Bed, Plant, RotationStatus } from '@/types/database.types';
import { getBed, getCrossBedStatus, peekCachedBed } from '@/services/beds';
import { getPlantsByBed } from '@/services/plants';
import { logError } from '@/utils/errorLogging';

interface UseBedDetailResult {
  bed: Bed | null;
  plants: Plant[];
  rotationStatus: RotationStatus | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

/**
 * A bed with its plants and rotation status, refreshed on focus.
 *
 * Opening a bed paints at once from the in-memory bed list it was opened from
 * (`peekCachedBed`), and `getBed` revalidates behind it; the full-screen
 * spinner is only for a bed memory does not hold. The plants come from the
 * in-memory plant list as a rule, so they land without waiting on the bed's
 * network read.
 */
export function useBedDetail(bedId: string): UseBedDetailResult {
  const [bed, setBed] = useState<Bed | null>(() => peekCachedBed(bedId));
  const [plants, setPlants] = useState<Plant[]>([]);
  const [rotationStatus, setRotationStatus] = useState<RotationStatus | null>(null);
  const [loading, setLoading] = useState(bed === null);
  const [error, setError] = useState<string | null>(null);

  // The bed whose data is on screen. Only the first load of a bed shows the
  // full-screen spinner; a refocus or a post-action refresh updates in place —
  // the spinner used to unmount the top-down map and timeline every time.
  const loadedBedIdRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    const opening = loadedBedIdRef.current !== bedId;
    let silent = !opening;
    if (opening) {
      // An open, or the screen re-targeted at another bed (navigating to the
      // focused route name reuses it): show what memory holds for this bed —
      // never the previous one — and stay quiet if that is something.
      const cached = peekCachedBed(bedId);
      setBed(cached);
      if (loadedBedIdRef.current !== null) {
        setPlants([]);
        setRotationStatus(null);
      }
      silent = cached !== null;
    }
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const plantsRead = getPlantsByBed(bedId).then((fetchedPlants) => {
        setPlants(fetchedPlants);
        return fetchedPlants;
      });
      const [fetchedBed, fetchedPlants] = await Promise.all([getBed(bedId), plantsRead]);
      setBed(fetchedBed);

      if (fetchedBed) {
        const plantsByBedId: Record<string, Plant[]> = { [bedId]: fetchedPlants };
        const statuses = getCrossBedStatus([fetchedBed], plantsByBedId);
        setRotationStatus(statuses[0] ?? null);
      }
      loadedBedIdRef.current = bedId;
      if (silent) setError(null);
    } catch (err) {
      logError('network', 'useBedDetail: failed to load', err as Error, { bedId });
      // A failed background refresh keeps the bed on screen.
      if (!silent) setError('Failed to load bed');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [bedId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  return { bed, plants, rotationStatus, loading, error, refresh: load };
}
