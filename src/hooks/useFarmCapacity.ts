import { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { FarmConfig } from '@/types/database.types';
import { getFarmConfig, saveFarmConfig } from '@/services/farmCapacity';
import { logError } from '@/utils/errorLogging';

/**
 * The farm config the Profile screen edits. The land-capacity engine in
 * `services/farmCapacity.ts` (usable area, bed count, category mix, year plan)
 * has no screen since the Today dashboard dropped its capacity card — see
 * IMPLEMENTATION_ROADMAP §9, "Built, not wired".
 */
export interface UseFarmCapacityResult {
  config: FarmConfig | null;
  loading: boolean;
  error: string | null;
  save: (config: FarmConfig) => Promise<void>;
  refresh: () => void;
}

export function useFarmCapacity(): UseFarmCapacityResult {
  const [config, setConfig] = useState<FarmConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setConfig(await getFarmConfig());
    } catch (err) {
      logError('network', 'useFarmCapacity: failed to load', err as Error);
      setError('Failed to load farm configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const save = useCallback(async (newConfig: FarmConfig) => {
    try {
      const saved = await saveFarmConfig(newConfig);
      setConfig(saved);
    } catch (err) {
      logError('network', 'useFarmCapacity: failed to save', err as Error);
      setError('Failed to save farm configuration');
    }
  }, []);

  return { config, loading, error, save, refresh: load };
}
