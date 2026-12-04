import { StyleSheet } from 'react-native';
import type { Theme } from '@/theme/colors';
import { border, eyebrow, font, radius, shadow } from '@/theme/styleTokens';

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
    stageLabel: {
      color: theme.textTertiary,
      paddingTop: 14,
      paddingBottom: 8,
      ...eyebrow(theme),
    },
    cardGrid: {
      flexDirection: 'row' as const,
      flexWrap: 'wrap' as const,
      gap: 10,
    },
    locationCard: {
      flexBasis: '47%' as const,
      flexGrow: 1,
      backgroundColor: theme.backgroundSecondary,
      borderRadius: radius(theme, 'card'),
      borderWidth: border(theme, 'card'),
      borderColor: theme.border,
      padding: 12,
      alignItems: 'center' as const,
      gap: 6,
      ...shadow(theme, 'card'),
    },
    locationCardSelected: {
      borderColor: theme.primary,
      backgroundColor: theme.primaryLight,
    },
    locationCardName: {
      fontSize: 13,
      color: theme.text,
      textAlign: 'center' as const,
      ...font(theme, 'bodyStrong'),
    },
    locationCardNameSelected: {
      color: theme.primary,
    },
    shortNameBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: radius(theme, 'chip'),
      backgroundColor: theme.backgroundTertiary,
    },
    shortNameBadgeText: {
      fontSize: 10,
      color: theme.textSecondary,
      ...font(theme, 'bodyStrong'),
    },
    chipRow: {
      flexDirection: 'row' as const,
      flexWrap: 'wrap' as const,
      gap: 8,
    },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: radius(theme, 'chip'),
      backgroundColor: theme.backgroundSecondary,
      borderWidth: border(theme, 'chip'),
      borderColor: theme.border,
    },
    chipSelected: {
      backgroundColor: theme.primaryLight,
      borderColor: theme.primary,
    },
    chipText: {
      fontSize: 13,
      color: theme.text,
      ...font(theme, 'body'),
    },
    chipTextSelected: {
      color: theme.primary,
      ...font(theme, 'bodyStrong'),
    },
    emptyState: {
      alignItems: 'center' as const,
      paddingVertical: 32,
    },
    emptyStateText: {
      fontSize: 13,
      color: theme.textTertiary,
      marginTop: 8,
      textAlign: 'center' as const,
      paddingHorizontal: 24,
      ...font(theme, 'body'),
    },
  });
