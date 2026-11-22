/**
 * RefreshNotice — says that Today's last refresh failed, and how old the data on
 * screen is.
 *
 * Only for a failure while the phone reports a connection: a Firestore timeout
 * on a weak signal, or a server error. Being offline is the global
 * `OfflineBanner`'s to say, and saying it twice would stack two strips at the
 * top of the screen.
 *
 * Without this a failed background refresh was silent, and yesterday's brief
 * looked like today's.
 */

import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '@/theme';
import { createStyles } from '@/styles/refreshNoticeStyles';

interface Props {
  /** From `refreshNoticeDetail` — how old the data on screen is. */
  detail: string;
  onRetry: () => void;
}

export const RefreshNotice = React.memo(function RefreshNotice({
  detail,
  onRetry,
}: Props): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.notice} accessibilityRole="alert">
      <Ionicons name="cloud-offline-outline" size={18} color={theme.warningDark} />
      <View style={styles.body}>
        <Text style={styles.title}>Couldn&apos;t refresh</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      <TouchableOpacity
        style={styles.retry}
        onPress={onRetry}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Retry refreshing Today"
      >
        <Text style={styles.retryText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );
});
