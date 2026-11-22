/**
 * First-plant card — what the Today screen shows in place of the plot cards on
 * a farm with nothing in it yet.
 *
 * The frame is the plot card's own (`plotCardStyles.card`), so it rides up onto
 * the hero green exactly as that card does and the page keeps its shape when
 * the first plant turns one into the other.
 */

import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/colors';
import { border, font, radius, shadow } from '@/theme/styleTokens';
import { CARD_GUTTER } from './todayScreenStyles';

export const createStyles = (theme: Theme): ReturnType<typeof StyleSheet.create> =>
  StyleSheet.create({
    card: {
      marginHorizontal: CARD_GUTTER,
      marginTop: 12,
      backgroundColor: theme.card,
      borderRadius: radius(theme, 'card', 20),
      borderWidth: border(theme, 'card', StyleSheet.hairlineWidth),
      borderColor: theme.borderLight,
      padding: 15,
      ...shadow(theme, 'card'),
    },
    title: {
      fontSize: 17,
      letterSpacing: -0.2,
      color: theme.text,
      ...font(theme, 'bodyBold', '700'),
    },
    body: {
      fontSize: 13.5,
      lineHeight: 19,
      color: theme.textSecondary,
      marginTop: 5,
      ...font(theme, 'body'),
    },
    // The one filled button on the screen: on an empty farm there is a single
    // thing worth doing, and everything else on the page is reading.
    button: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 46,
      marginTop: 14,
      paddingHorizontal: 16,
      borderRadius: 12,
      backgroundColor: theme.primary,
    },
    buttonText: {
      fontSize: 14.5,
      color: theme.textInverse,
      ...font(theme, 'bodyStrong', '600'),
    },
    // Beds are the other way in, for a grower who lays the ground out first.
    // A link, not a second button, so the two are not weighed against each other.
    link: {
      alignSelf: 'center',
      marginTop: 12,
    },
    linkText: {
      fontSize: 12.5,
      color: theme.primary,
      ...font(theme, 'bodyStrong', '600'),
    },
  });
