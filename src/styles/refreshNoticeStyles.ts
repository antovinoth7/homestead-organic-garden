/**
 * Refresh notice — the strip between the Today hero and the plot cards when a
 * refresh failed while the phone still reports a connection.
 *
 * Warning tones rather than error ones: the data on screen is still usable,
 * only older than it looks. The shape follows the Care Plan's stale banner so
 * the two read as the same message on two screens.
 */

import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/colors';
import { font } from '@/theme/styleTokens';
import { CARD_GUTTER } from './todayScreenStyles';

export const createStyles = (theme: Theme): ReturnType<typeof StyleSheet.create> =>
  StyleSheet.create({
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginHorizontal: CARD_GUTTER,
      marginTop: 12,
      paddingLeft: 12,
      paddingVertical: 6,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.warningBorder,
      backgroundColor: theme.warningLight,
    },
    body: {
      flex: 1,
      paddingVertical: 4,
    },
    title: {
      fontSize: 13,
      color: theme.text,
      ...font(theme, 'bodyBold', '700'),
    },
    detail: {
      fontSize: 12,
      color: theme.textSecondary,
      marginTop: 2,
      ...font(theme, 'body'),
    },
    retry: {
      minWidth: 60,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
    },
    retryText: {
      fontSize: 13,
      color: theme.warningDark,
      ...font(theme, 'bodyBold', '700'),
    },
  });
