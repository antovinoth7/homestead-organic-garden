import { StyleSheet } from 'react-native';
import type { Theme } from '@/theme/colors';
import { eyebrow, font, radius } from '@/theme/styleTokens';

export const createStyles = (theme: Theme): ReturnType<typeof StyleSheet.create> =>
  StyleSheet.create({
    sheet: {
      backgroundColor: theme.background,
      borderTopLeftRadius: radius(theme, 'sheet'),
      borderTopRightRadius: radius(theme, 'sheet'),
      // maxHeight is computed at runtime (window height minus the top inset).
      paddingBottom: 24,
    },
    sheetTitle: {
      fontSize: 16,
      color: theme.text,
      textAlign: 'center' as const,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
      ...font(theme, 'title'),
    },
    scrollContent: {
      paddingHorizontal: 14,
      paddingBottom: 16,
    },
    sectionLabel: {
      color: theme.textTertiary,
      paddingTop: 14,
      paddingBottom: 8,
      ...eyebrow(theme),
    },
    row: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: theme.borderLight,
      gap: 12,
    },
    rowSelected: {
      backgroundColor: theme.primaryLight,
    },
    iconCircle: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.primaryLight,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    rowMeta: { flex: 1 },
    rowNameLine: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
    },
    rowName: {
      fontSize: 15,
      color: theme.text,
      ...font(theme, 'bodyStrong'),
    },
    rowDescription: {
      fontSize: 12,
      color: theme.textTertiary,
      marginTop: 2,
      lineHeight: 16,
      ...font(theme, 'body'),
    },
    currentBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: radius(theme, 'chip'),
      backgroundColor: theme.backgroundTertiary,
      marginLeft: 6,
    },
    currentBadgeText: {
      fontSize: 10,
      color: theme.textSecondary,
      ...font(theme, 'bodyStrong'),
    },
  });
