import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DetailCard } from '@/components/plantDetail/DetailCard';
import { createStyles } from '@/styles/finishPlantStyles';
import { useTheme } from '@/theme';
import { FINISH_SNOOZE_DAYS } from '@/utils/cropFinish';
import type { CropFinishDue } from '@/utils/cropFinish';

interface Props {
  /** Set when the crop is past its season and waiting for an answer. */
  due: CropFinishDue | null;
  busy: boolean;
  /** Its harvest is over and it can be ratooned: adds a quiet button for that. */
  canRatoon?: boolean;
  onFinish: () => void;
  onStillGrowing: () => void;
  onKeepRatoon?: () => void;
}

/**
 * Closing a growing plant. A seasonal crop past its season is asked about; any
 * other plant gets one quiet button, since a perennial or a tree ends too.
 */
export function FinishPlantCard({
  due,
  busy,
  canRatoon = false,
  onFinish,
  onStillGrowing,
  onKeepRatoon,
}: Readonly<Props>): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!due) {
    return (
      <>
        {canRatoon && (
          <TouchableOpacity
            style={[styles.quietAction, busy && styles.actionBusy]}
            onPress={onKeepRatoon}
            disabled={busy}
            accessibilityRole="button"
          >
            <Ionicons name="refresh-outline" size={18} color={theme.textSecondary} />
            <Text style={styles.quietActionText}>Keep as a ratoon</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.quietAction, busy && styles.actionBusy]}
          onPress={onFinish}
          disabled={busy}
          accessibilityRole="button"
        >
          <Ionicons name="checkmark-done-outline" size={18} color={theme.textSecondary} />
          <Text style={styles.quietActionText}>Finish this plant</Text>
        </TouchableOpacity>
      </>
    );
  }

  return (
    <DetailCard title="Is this crop finished?" icon="checkmark-done-outline">
      <Text style={styles.cardText}>
        It was planted {due.daysSincePlanting} days ago and is past its usual season. Finish it to
        keep its record under Past Crops, or say it is still growing and be asked again in{' '}
        {FINISH_SNOOZE_DAYS} days.
      </Text>
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.action, styles.actionPrimary, busy && styles.actionBusy]}
          onPress={onFinish}
          disabled={busy}
          accessibilityRole="button"
        >
          <Text style={[styles.actionText, styles.actionTextPrimary]}>Finish</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.action, busy && styles.actionBusy]}
          onPress={onStillGrowing}
          disabled={busy}
          accessibilityRole="button"
        >
          <Text style={styles.actionText}>Still growing</Text>
        </TouchableOpacity>
      </View>
    </DetailCard>
  );
}
