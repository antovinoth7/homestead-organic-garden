import { StyleSheet } from 'react-native';
import type { Theme } from '@/theme/colors';
import { font, radius, shadow } from '@/theme/styleTokens';

const SHADOW_COLOR = '#000';

/**
 * Floating pill bar: inset from the sides and the bottom, fully rounded,
 * lifted by its own shadow. The active tab's icon sits in a `primaryLight`
 * pill.
 */
export const createStyles = (theme: Theme): ReturnType<typeof StyleSheet.create> =>
  StyleSheet.create({
    container: {
      position: 'absolute',
      left: theme.style.tabBar.inset,
      right: theme.style.tabBar.inset,
      flexDirection: 'row',
      backgroundColor: theme.tabBarBackground,
      borderRadius: radius(theme, 'tabBar', 30),
      paddingTop: 8,
      paddingBottom: 9,
      paddingHorizontal: 6,
      ...shadow(theme, 'tabBar'),
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconWrap: {
      width: 46,
      height: 28,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconWrapActive: {
      backgroundColor: theme.primaryLight,
    },
    label: {
      fontSize: 10.5,
      ...font(theme, 'bodyStrong', '600'),
    },
    iconLabelSpacer: {
      height: 3,
    },
  });

export const fabStyles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: SHADOW_COLOR,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    zIndex: 10,
  },
  fabTouchable: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
