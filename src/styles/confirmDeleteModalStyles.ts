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
      backgroundColor: theme.errorLight,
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
    buttonRow: {
      flexDirection: 'row' as const,
      gap: 12,
      width: '100%',
    },
    button: {
      flex: 1,
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      gap: 8,
      paddingVertical: 14,
      borderRadius: radius(theme, 'button'),
    },
    cancelButton: {
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
    },
    cancelButtonText: {
      fontSize: 15,
      color: theme.text,
      flexShrink: 1,
      ...font(theme, 'bodyBold'),
    },
    deleteButton: {
      backgroundColor: theme.error,
    },
    disabledButton: {
      opacity: 0.6,
    },
    deleteButtonText: {
      fontSize: 15,
      color: theme.textInverse,
      flexShrink: 1,
      ...font(theme, 'bodyBold'),
    },
  });
