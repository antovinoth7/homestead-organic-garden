import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { createStyles } from '@/styles/finishPlantStyles';
import { useTheme } from '@/theme';
import type { Plant } from '@/types/database.types';
import { finishDateKey } from '@/utils/cropFinish';
import { formatDateDisplay } from '@/utils/dateHelpers';
import { FINISH_REASON_LABELS } from '@/utils/plantLabels';

interface Props {
  plant: Plant;
  busy: boolean;
  onBringBack: () => void;
  onPlantAgain: () => void;
  /** Opens the crop's bed for its next crop. Left out when there is no bed to open. */
  onPlanNext?: () => void;
}

/** Heads a finished plant's detail: how it ended, when, and what can follow. */
export function FinishedPlantBanner({
  plant,
  busy,
  onBringBack,
  onPlantAgain,
  onPlanNext,
}: Readonly<Props>): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const finishedOn = finishDateKey(plant);
  // Crops finished before reasons were asked for have none on record.
  const outcome = plant.finish_reason ? FINISH_REASON_LABELS[plant.finish_reason] : 'Finished';

  return (
    <View style={styles.banner}>
      <Text style={styles.bannerTitle}>
        {finishedOn ? `${outcome} on ${formatDateDisplay(finishedOn)}` : outcome}
      </Text>
      <Text style={styles.bannerText}>
        This is a past crop. Its photos, journal and history are kept, and it has no care tasks.
      </Text>
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.action, styles.actionPrimary, busy && styles.actionBusy]}
          onPress={onPlantAgain}
          disabled={busy}
          accessibilityRole="button"
        >
          <Ionicons name="leaf" size={16} color={theme.textInverse} />
          <Text style={[styles.actionText, styles.actionTextPrimary]}>Plant again</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.action, busy && styles.actionBusy]}
          onPress={onBringBack}
          disabled={busy}
          accessibilityRole="button"
        >
          <Ionicons name="arrow-undo" size={16} color={theme.primary} />
          <Text style={styles.actionText}>{busy ? 'Bringing back…' : 'Bring back'}</Text>
        </TouchableOpacity>
      </View>
      {onPlanNext && (
        <TouchableOpacity
          style={styles.laterAction}
          onPress={onPlanNext}
          accessibilityRole="button"
          accessibilityHint="Opens the bed it grew in"
        >
          <Text style={styles.actionText}>What to plant next</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
