import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/colors';
import { border, eyebrow, font, radius, shadow } from '@/theme/styleTokens';

export const createStyles = (theme: Theme): ReturnType<typeof StyleSheet.create> =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    // --- Immersive hero header: floating buttons over the full-bleed photo,
    // --- swapped for a solid compact row once the tab bar pins. The pinned tab
    // --- bar lives here (outside the ScrollView) so Android doesn't drop taps
    // --- on a translated sticky header.
    headerOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      paddingBottom: 6,
    },
    headerOverlayRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
    },
    headerOverlayStuck: {
      backgroundColor: theme.background,
    },
    headerOverlaySpacer: {
      flex: 1,
    },
    floatingCircleButton: {
      width: 40,
      height: 40,
      borderRadius: radius(theme, 'iconButton'),
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadow(theme, 'iconButton'),
    },
    stuckHeaderTitle: {
      flex: 1,
      fontSize: 16,
      color: theme.text,
      textAlign: 'center',
      ...font(theme, 'title'),
    },
    photo: {
      width: '100%',
      height: 300,
    },
    photoPlaceholder: {
      backgroundColor: theme.backgroundSecondary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    content: {
      paddingHorizontal: 16,
      paddingVertical: 16,
    },
    keyInfoWrapper: {
      paddingHorizontal: 24,
      paddingTop: 16,
      paddingBottom: 4,
    },
    name: {
      fontSize: 32,
      color: theme.text,
      marginBottom: 4,
      ...font(theme, 'bodyBold'),
    },
    variety: {
      fontSize: 18,
      color: theme.textSecondary,
      fontStyle: 'italic',
      marginBottom: 16,
    },
    rowRecordBadge: {
      alignSelf: 'flex-start',
      backgroundColor: theme.primaryLight,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 4,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: theme.primary,
    },
    rowRecordBadgeText: {
      fontSize: 13,
      color: theme.primary,
      ...font(theme, 'bodyStrong'),
    },
    infoSection: {
      marginBottom: 24,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    infoText: {
      fontSize: 16,
      color: theme.textSecondary,
      marginLeft: 12,
      ...font(theme, 'body'),
    },
    notesText: {
      fontSize: 16,
      color: theme.textSecondary,
      lineHeight: 24,
      ...font(theme, 'body'),
    },
    // Phase 1 & 2 styles
    taskItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: theme.card,
      padding: 16,
      borderRadius: radius(theme, 'card'),
      marginBottom: 8,
      ...shadow(theme, 'card'),
    },
    taskLeft: {
      flex: 1,
    },
    taskType: {
      fontSize: 16,
      color: theme.text,
      ...font(theme, 'bodyStrong'),
    },
    taskFrequency: {
      fontSize: 14,
      color: theme.textSecondary,
      marginTop: 2,
      ...font(theme, 'body'),
    },
    taskStatus: {
      fontSize: 14,
      color: theme.primary,
      ...font(theme, 'bodyStrong'),
    },
    taskDisabled: {
      color: theme.textTertiary,
    },
    careTasksLabel: {
      color: theme.textSecondary,
      marginBottom: 10,
      ...eyebrow(theme),
    },
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    link: {
      color: theme.primary,
      fontSize: 16,
      marginTop: 16,
      ...font(theme, 'bodyStrong'),
    },
    // Last Care Summary
    lastCareGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 4,
    },
    lastCareItem: {
      flex: 1,
      minWidth: '45%',
      backgroundColor: theme.background,
      padding: 12,
      borderRadius: 8,
      alignItems: 'center',
    },
    lastCareLabel: {
      fontSize: 12,
      color: theme.textSecondary,
      marginTop: 6,
      ...font(theme, 'body'),
    },
    lastCareDate: {
      fontSize: 14,
      color: theme.text,
      marginTop: 2,
      ...font(theme, 'bodyStrong'),
    },
    // Coconut metrics
    metricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 4,
    },
    metricCard: {
      flex: 1,
      minWidth: '45%',
      backgroundColor: theme.background,
      padding: 12,
      borderRadius: 8,
      alignItems: 'center',
    },
    metricValue: {
      fontSize: 22,
      color: theme.primary,
      marginTop: 4,
      ...font(theme, 'bodyBold'),
    },
    metricLabel: {
      fontSize: 11,
      color: theme.textSecondary,
      marginTop: 4,
      textAlign: 'center',
      ...font(theme, 'body'),
    },
    metricWarning: {
      fontSize: 11,
      color: theme.error,
      marginTop: 2,
      ...font(theme, 'bodyStrong'),
    },
    // Companion planting
    companionRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 4,
    },
    companionChip: {
      backgroundColor: theme.primaryLight,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius(theme, 'chip'),
    },
    companionChipText: {
      fontSize: 13,
      color: theme.primary,
      ...font(theme, 'bodyMedium'),
    },
    incompatibleChip: {
      backgroundColor: theme.errorLight,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius(theme, 'chip'),
    },
    incompatibleChipText: {
      fontSize: 13,
      color: theme.error,
      ...font(theme, 'bodyMedium'),
    },
    // Coconut age care tips
    careTipItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 6,
    },
    careTipBullet: {
      fontSize: 14,
      color: theme.primary,
      marginRight: 8,
      marginTop: 1,
      ...font(theme, 'body'),
    },
    careTipText: {
      fontSize: 14,
      color: theme.textSecondary,
      flex: 1,
      lineHeight: 20,
      ...font(theme, 'body'),
    },
    // Nutrient deficiency
    nutrientSymptom: {
      fontSize: 13,
      color: theme.textSecondary,
      marginLeft: 8,
      marginBottom: 2,
      ...font(theme, 'body'),
    },
    nutrientCorrection: {
      fontSize: 13,
      color: theme.primary,
      marginLeft: 8,
      marginBottom: 2,
      ...font(theme, 'body'),
    },
    nutrientSubTitle: {
      fontSize: 13,
      color: theme.text,
      marginTop: 6,
      marginBottom: 4,
      ...font(theme, 'bodyStrong'),
    },
    subsectionTitle: {
      fontSize: 14,
      color: theme.textSecondary,
      marginBottom: 6,
      marginTop: 8,
      ...font(theme, 'bodyStrong'),
    },
    healthStatusHealthy: {
      color: theme.success,
      ...font(theme, 'bodyStrong'),
    },
    healthStatusSick: {
      color: theme.error,
      ...font(theme, 'bodyStrong'),
    },
    healthStatusWarning: {
      color: theme.warning,
      ...font(theme, 'bodyStrong'),
    },
    infoRowMarginTop: {
      marginTop: 12,
    },
    growthStageBadge: {
      backgroundColor: theme.primaryLight,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 2,
      marginLeft: 8,
    },
    growthStageBadgeText: {
      fontSize: 11,
      color: theme.primary,
      ...font(theme, 'bodyStrong'),
    },
    growthStageAction: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: 4,
      marginTop: 4,
      marginLeft: 28,
    },
    growthStageHint: {
      fontSize: 12,
      color: theme.textTertiary,
      fontStyle: 'italic' as const,
      marginTop: 6,
      marginLeft: 28,
    },
    growthStageActionText: {
      fontSize: 13,
      color: theme.primary,
      ...font(theme, 'bodyMedium'),
    },
    sectionDivider: {
      height: 1,
      backgroundColor: theme.border,
      marginVertical: 12,
    },
    pinModalOverlay: {
      flex: 1,
      justifyContent: 'center',
    },
    pinModalBackdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.overlay,
    },
    pinModalSheet: {
      marginHorizontal: 24,
      borderRadius: radius(theme, 'card'),
      backgroundColor: theme.backgroundSecondary,
      borderWidth: border(theme, 'card'),
      borderColor: theme.border,
      overflow: 'hidden',
      ...shadow(theme, 'card'),
    },
    pinModalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
    },
    pinModalTitle: {
      fontSize: 17,
      color: theme.text,
      ...font(theme, 'title'),
    },
    pinModalCloseButton: {
      width: 32,
      height: 32,
      borderRadius: radius(theme, 'iconButton'),
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pinModalItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 14,
      gap: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.borderLight,
    },
    pinModalItemLast: {
      borderBottomWidth: 0,
    },
    pinModalItemText: {
      fontSize: 15,
      color: theme.text,
      ...font(theme, 'bodyMedium'),
    },
    clearBedHint: {
      fontSize: 13,
      color: theme.textSecondary,
      marginBottom: 12,
      lineHeight: 18,
      ...font(theme, 'body'),
    },
    clearBedButton: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      gap: 6,
      borderWidth: 1,
      borderRadius: radius(theme, 'button'),
      padding: 12,
      borderColor: theme.warning,
      backgroundColor: theme.warning + '20',
    },
  });
