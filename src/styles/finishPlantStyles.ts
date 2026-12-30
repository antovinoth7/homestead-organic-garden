import { Platform, StyleSheet } from 'react-native';
import type { Theme } from '@/theme/colors';
import { border, eyebrow, font, radius, shadow, typeSize } from '@/theme/styleTokens';

/** Closing a crop: the Finish sheet, plus the card and banner on plant detail. */
export const createStyles = (theme: Theme): ReturnType<typeof StyleSheet.create> =>
  StyleSheet.create({
    // ── Sheet ──
    sheet: {
      backgroundColor: theme.background,
      borderTopLeftRadius: radius(theme, 'sheet'),
      borderTopRightRadius: radius(theme, 'sheet'),
      paddingHorizontal: 20,
      ...Platform.select({
        ios: {
          shadowColor: theme.shadow,
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.15,
          shadowRadius: 12,
        },
        android: { elevation: 16 },
      }),
    },
    // Shrinks inside the sheet's maxHeight so the buttons stay on screen.
    scroll: {
      flexGrow: 0,
      flexShrink: 1,
    },
    scrollContent: {
      gap: 10,
      paddingTop: 4,
      paddingBottom: 12,
    },
    title: {
      fontSize: typeSize(theme, 'sheetTitle'),
      color: theme.text,
      ...font(theme, 'title'),
    },
    intro: {
      fontSize: 14.5,
      lineHeight: 21,
      color: theme.textSecondary,
      ...font(theme, 'body'),
    },
    label: {
      color: theme.textTertiary,
      marginTop: 6,
      ...eyebrow(theme),
    },
    option: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: radius(theme, 'card'),
      backgroundColor: theme.card,
      borderWidth: 1.5,
      borderColor: theme.borderDark,
    },
    optionActive: {
      backgroundColor: theme.primaryLight,
      borderColor: theme.primary,
    },
    optionBody: {
      flex: 1,
      minWidth: 0,
    },
    optionLabel: {
      fontSize: 16,
      color: theme.text,
      ...font(theme, 'bodyBold'),
    },
    optionHint: {
      fontSize: 13,
      color: theme.textSecondary,
      ...font(theme, 'bodyMedium'),
    },
    dateRow: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 14,
      borderRadius: radius(theme, 'card'),
      backgroundColor: theme.card,
      borderWidth: 1.5,
      borderColor: theme.borderDark,
    },
    dateValue: {
      flex: 1,
      fontSize: 16,
      color: theme.text,
      ...font(theme, 'bodyBold'),
    },
    dateChange: {
      fontSize: 14,
      color: theme.primary,
      ...font(theme, 'bodyStrong'),
    },
    confirmButton: {
      minHeight: 54,
      marginTop: 6,
      borderRadius: radius(theme, 'button'),
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.primary,
      ...shadow(theme, 'button'),
    },
    confirmButtonDisabled: {
      opacity: 0.5,
    },
    confirmText: {
      fontSize: 17,
      color: theme.textInverse,
      ...font(theme, 'bodyBold'),
    },
    cancelButton: {
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelText: {
      fontSize: 16,
      color: theme.textSecondary,
      ...font(theme, 'bodyStrong'),
    },

    // ── Plant detail: the question, and the quiet action ──
    cardText: {
      fontSize: 14,
      lineHeight: 20,
      color: theme.textSecondary,
      marginBottom: 12,
      ...font(theme, 'body'),
    },
    actions: {
      flexDirection: 'row',
      gap: 8,
    },
    action: {
      flex: 1,
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 12,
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
    laterAction: {
      minHeight: 44,
      marginTop: 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quietAction: {
      minHeight: 48,
      marginBottom: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderRadius: radius(theme, 'button'),
      borderWidth: 1,
      borderColor: theme.borderDark,
    },
    quietActionText: {
      fontSize: 14,
      color: theme.textSecondary,
      ...font(theme, 'bodyStrong'),
    },

    // ── Plant detail: a finished crop ──
    banner: {
      marginHorizontal: 16,
      marginBottom: 14,
      padding: 14,
      gap: 4,
      borderRadius: radius(theme, 'card'),
      borderWidth: border(theme, 'card'),
      borderColor: theme.borderDark,
      backgroundColor: theme.backgroundTertiary,
    },
    bannerTitle: {
      fontSize: 16,
      color: theme.text,
      ...font(theme, 'bodyBold'),
    },
    bannerText: {
      fontSize: 13.5,
      lineHeight: 19,
      color: theme.textSecondary,
      marginBottom: 8,
      ...font(theme, 'body'),
    },
  });
