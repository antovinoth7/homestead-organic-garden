import { StyleSheet, Dimensions } from 'react-native';
import type { Theme } from '../theme/colors';
import { border, eyebrow, font, radius, shadow, typeSize } from '@/theme/styleTokens';

export const createStyles = (theme: Theme): ReturnType<typeof StyleSheet.create> =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingTop: 12,
      paddingBottom: 12,
      backgroundColor: theme.tabBarBackground,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    headerTitle: {
      fontSize: typeSize(theme, 'title'),
      color: theme.text,
      ...font(theme, 'title'),
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },

    sheetOverlay: {
      flex: 1,
      backgroundColor: theme.overlay,
      justifyContent: 'flex-end',
      zIndex: 1000,
      elevation: 1000,
    },
    sheetContainer: {
      backgroundColor: theme.background,
      borderTopLeftRadius: radius(theme, 'sheet'),
      borderTopRightRadius: radius(theme, 'sheet'),
    },
    sheetHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    sheetTitle: {
      fontSize: 18,
      color: theme.text,
      ...font(theme, 'title'),
    },
    sheetClearBtn: {
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: radius(theme, 'button'),
      backgroundColor: theme.errorLight,
    },
    sheetClearText: {
      fontSize: 13,
      color: theme.error,
      ...font(theme, 'bodyStrong'),
    },
    sheetScroll: {
      paddingHorizontal: 20,
      maxHeight: Dimensions.get('window').height * 0.55,
    },
    sheetSectionTitle: {
      color: theme.textSecondary,
      marginTop: 16,
      marginBottom: 8,
      ...eyebrow(theme),
    },
    sheetSubSectionTitle: {
      fontSize: 12,
      color: theme.textSecondary,
      marginTop: 8,
      marginBottom: 6,
      ...font(theme, 'bodyStrong'),
    },
    sheetChipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    sheetChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: radius(theme, 'chip'),
      backgroundColor: theme.backgroundSecondary,
      borderWidth: border(theme, 'chip'),
      borderColor: theme.border,
      ...shadow(theme, 'chip'),
    },
    sheetChipActive: {
      backgroundColor: theme.primaryLight,
      borderColor: theme.primary,
    },
    // Repeated icons (e.g. water droplets) read as one glyph, so they sit tighter
    // together than the chip's own icon-to-label gap.
    sheetChipIconGroup: {
      flexDirection: 'row',
      gap: 1,
    },
    sheetChipText: {
      fontSize: 14,
      color: theme.textSecondary,
      ...font(theme, 'bodyMedium'),
    },
    sheetChipTextActive: {
      color: theme.primary,
      ...font(theme, 'bodyStrong'),
    },
    // A facet that would empty the list still shows its "(0)", muted.
    sheetChipCountZero: {
      color: theme.textTertiary,
    },
    // Health-status tone quartet — mirrors the edit form's chips (plantFormStyles)
    // so a status reads identically wherever it appears.
    sheetChipActiveSuccess: {
      backgroundColor: theme.successLight,
      borderColor: theme.successBorder,
    },
    sheetChipActiveWarning: {
      backgroundColor: theme.warningLight,
      borderColor: theme.warningBorder,
    },
    sheetChipActiveInfo: {
      backgroundColor: theme.infoLight,
      borderColor: theme.infoBorder,
    },
    sheetChipActiveError: {
      backgroundColor: theme.errorLight,
      borderColor: theme.errorBorder,
    },
    sheetChipTextSuccess: {
      color: theme.successDark,
      ...font(theme, 'bodyStrong'),
    },
    sheetChipTextWarning: {
      color: theme.warningDark,
      ...font(theme, 'bodyStrong'),
    },
    sheetChipTextInfo: {
      color: theme.infoDark,
      ...font(theme, 'bodyStrong'),
    },
    sheetChipTextError: {
      color: theme.errorDark,
      ...font(theme, 'bodyStrong'),
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    statusDotSuccess: { backgroundColor: theme.success },
    statusDotWarning: { backgroundColor: theme.warning },
    statusDotInfo: { backgroundColor: theme.info },
    statusDotError: { backgroundColor: theme.error },

    resultsHeader: {
      flexDirection: 'row',
      justifyContent: 'flex-start',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 8,
      backgroundColor: theme.background,
    },
    segmentRow: {
      flexDirection: 'row',
      flex: 1,
      gap: 2,
      padding: 2,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.backgroundSecondary,
      overflow: 'hidden',
    },
    segmentChip: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius(theme, 'chip'),
    },
    segmentChipActive: {
      backgroundColor: theme.primaryLight,
    },
    segmentChipText: {
      fontSize: 12,
      color: theme.textSecondary,
      ...font(theme, 'bodyStrong'),
    },
    segmentChipTextActive: {
      color: theme.primary,
    },
    segmentBadge: {
      minWidth: 18,
      height: 18,
      borderRadius: radius(theme, 'chip'),
      backgroundColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    segmentBadgeActive: {
      backgroundColor: theme.primary,
    },
    segmentBadgeText: {
      fontSize: 10,
      color: theme.textTertiary,
      ...font(theme, 'bodyBold'),
    },
    segmentBadgeTextActive: {
      color: theme.textInverse,
    },
    listContent: {
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 120,
    },
    emptyState: {
      alignItems: 'center',
      justifyContent: 'center',
      padding: 48,
      marginTop: 48,
    },
    emptyText: {
      fontSize: 20,
      color: theme.text,
      marginTop: 16,
      ...font(theme, 'bodyStrong'),
    },
    emptySubtext: {
      fontSize: 14,
      color: theme.textSecondary,
      marginTop: 4,
      ...font(theme, 'body'),
    },
    clearFiltersEmptyButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 20,
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: radius(theme, 'button'),
      backgroundColor: theme.primaryLight,
    },
    clearFiltersEmptyText: {
      fontSize: 14,
      color: theme.primary,
      ...font(theme, 'bodyStrong'),
    },
    filterBottomSpacer: {
      height: 12,
    },
    groupHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 4,
      paddingVertical: 8,
      marginTop: 8,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
      marginBottom: 4,
    },
    groupHeaderText: {
      color: theme.textSecondary,
      ...eyebrow(theme),
    },
  });
