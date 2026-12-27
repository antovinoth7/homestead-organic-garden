import { StyleSheet } from 'react-native';
import type { Theme } from '@/theme/colors';
import { border, font, radius, shadow } from '@/theme/styleTokens';

/** The Past crops screen and its rows. */
export const createStyles = (theme: Theme): ReturnType<typeof StyleSheet.create> =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      paddingBottom: 12,
      backgroundColor: theme.tabBarBackground,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    title: {
      flex: 1,
      fontSize: 20,
      color: theme.text,
      ...font(theme, 'title'),
    },
    listContent: {
      padding: 16,
    },

    // ── Sections ──
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 8,
      paddingTop: 8,
      paddingBottom: 10,
      backgroundColor: theme.background,
    },
    sectionTitle: {
      fontSize: 17,
      color: theme.text,
      ...font(theme, 'title'),
    },
    sectionCount: {
      fontSize: 13,
      color: theme.textSecondary,
      ...font(theme, 'body'),
    },

    // ── Rows ──
    card: {
      marginBottom: 10,
      padding: 12,
      borderRadius: radius(theme, 'card'),
      borderWidth: border(theme, 'card'),
      borderColor: theme.border,
      backgroundColor: theme.card,
      ...shadow(theme, 'card'),
    },
    cardWaiting: {
      borderColor: theme.warningBorder,
    },
    cardMain: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    photo: {
      width: 64,
      height: 64,
      borderRadius: 10,
    },
    photoPlaceholder: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.primaryLight,
    },
    body: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    name: {
      flex: 1,
      fontSize: 16,
      color: theme.text,
      ...font(theme, 'bodyStrong'),
    },
    reason: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      overflow: 'hidden',
      borderRadius: radius(theme, 'chip'),
      backgroundColor: theme.backgroundTertiary,
      fontSize: 11.5,
      color: theme.textSecondary,
      ...font(theme, 'bodyStrong'),
    },
    meta: {
      fontSize: 13,
      color: theme.textSecondary,
      ...font(theme, 'body'),
    },
    harvest: {
      fontSize: 13,
      color: theme.successDark,
      ...font(theme, 'bodyStrong'),
    },
    actions: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 12,
    },
    action: {
      flex: 1,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius(theme, 'button'),
      borderWidth: 1,
      borderColor: theme.primary,
      backgroundColor: theme.primaryLight,
    },
    actionPrimary: {
      backgroundColor: theme.primary,
    },
    actionBusy: {
      opacity: 0.6,
    },
    actionText: {
      fontSize: 14,
      color: theme.primary,
      ...font(theme, 'bodyBold'),
    },
    actionTextPrimary: {
      color: theme.textInverse,
    },

    // ── Empty ──
    emptyState: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 64,
      paddingHorizontal: 32,
    },
    emptyTitle: {
      fontSize: 18,
      color: theme.text,
      marginTop: 16,
      textAlign: 'center',
      ...font(theme, 'title'),
    },
    emptyText: {
      fontSize: 14,
      lineHeight: 20,
      color: theme.textSecondary,
      marginTop: 8,
      textAlign: 'center',
      ...font(theme, 'body'),
    },
    emptyLink: {
      fontSize: 15,
      color: theme.primary,
      marginTop: 16,
      ...font(theme, 'bodyStrong'),
    },
  });
