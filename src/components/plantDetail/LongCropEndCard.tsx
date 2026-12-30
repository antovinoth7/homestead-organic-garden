import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { DetailCard } from '@/components/plantDetail/DetailCard';
import { createStyles } from '@/styles/finishPlantStyles';
import { useTheme } from '@/theme';
import { FINISH_SNOOZE_DAYS } from '@/utils/cropFinish';
import type { LongCropEnd } from '@/utils/longCropEnd';

interface Props {
  end: LongCropEnd;
  busy: boolean;
  onKeepRatoon: () => void;
  onReplace: () => void;
  onStillGrowing: () => void;
}

/**
 * What follows a long crop's harvest: a ratoon from the same plant, or a new
 * plant in its place. "Still growing" puts either question off for a while.
 */
export function LongCropEndCard({
  end,
  busy,
  onKeepRatoon,
  onReplace,
  onStillGrowing,
}: Readonly<Props>): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isRatoon = end.question === 'ratoon';

  return (
    <DetailCard
      title={isRatoon ? 'Keep it as a ratoon?' : 'Time to replace it?'}
      icon={isRatoon ? 'refresh-outline' : 'swap-horizontal-outline'}
    >
      <Text style={styles.cardText}>{end.message}</Text>
      <View style={styles.actions}>
        {isRatoon && (
          <TouchableOpacity
            style={[styles.action, styles.actionPrimary, busy && styles.actionBusy]}
            onPress={onKeepRatoon}
            disabled={busy}
            accessibilityRole="button"
          >
            <Text style={[styles.actionText, styles.actionTextPrimary]}>Keep as ratoon</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.action, !isRatoon && styles.actionPrimary, busy && styles.actionBusy]}
          onPress={onReplace}
          disabled={busy}
          accessibilityRole="button"
        >
          <Text style={[styles.actionText, !isRatoon && styles.actionTextPrimary]}>Replace</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity
        style={[styles.laterAction, busy && styles.actionBusy]}
        onPress={onStillGrowing}
        disabled={busy}
        accessibilityRole="button"
        accessibilityHint={`Asks again in ${FINISH_SNOOZE_DAYS} days`}
      >
        <Text style={styles.actionText}>Still growing</Text>
      </TouchableOpacity>
    </DetailCard>
  );
}
