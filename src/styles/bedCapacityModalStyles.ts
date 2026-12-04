import { StyleSheet } from 'react-native';
import type { Theme } from '@/theme/colors';
import { font, radius, shadow } from '@/theme/styleTokens';

export const createStyles = (theme: Theme): ReturnType<typeof StyleSheet.create> =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: theme.overlay,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      paddingHorizontal: 32,
    },
    card: {
      backgroundColor: theme.backgroundSecondary,
      borderRadius: radius(theme, 'dialog'),
      padding: 28,
      alignItems: 'center' as const,
      width: '100%',
      maxWidth: 340,
      ...shadow(theme, 'dialog'),
    },
    iconWrap: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: theme.warningLight,
      justifyContent: 'center' as const,
      alignItems: 'center' as const,
      marginBottom: 16,
    },
    title: {
      fontSize: 19,
      color: theme.text,
      textAlign: 'center' as const,
      marginBottom: 8,
      ...font(theme, 'title'),
    },
    message: {
      fontSize: 14,
      color: theme.textSecondary,
      textAlign: 'center' as const,
      lineHeight: 21,
      marginBottom: 24,
      ...font(theme, 'body'),
    },
    overflowBadge: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: 6,
      backgroundColor: theme.warningLight,
      borderWidth: 1,
      borderColor: theme.warningBorder,
      borderRadius: radius(theme, 'chip'),
      paddingHorizontal: 14,
      paddingVertical: 8,
      marginBottom: 24,
    },
    overflowBadgeText: {
      fontSize: 13,
      color: theme.warningDark,
      ...font(theme, 'bodyBold'),
    },
    overflowLabel: {
      fontSize: 12,
      color: theme.warningDark,
      ...font(theme, 'body'),
    },
    button: {
      width: '100%',
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: 8,
      paddingVertical: 14,
      borderRadius: radius(theme, 'button'),
      backgroundColor: theme.warning,
    },
    buttonText: {
      fontSize: 15,
      color: theme.textInverse,
      ...font(theme, 'bodyBold'),
    },
  });
