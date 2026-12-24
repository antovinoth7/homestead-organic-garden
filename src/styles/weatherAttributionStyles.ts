/**
 * Weather credit — the line naming Open-Meteo beside its figures.
 *
 * It sits on three screens because the licence asks for it there, so it is set
 * as a caption: readable and tappable, but never louder than the forecast.
 */

import { StyleSheet } from 'react-native';
import type { Theme } from '../theme/colors';
import { font } from '@/theme/styleTokens';

export const createStyles = (theme: Theme): ReturnType<typeof StyleSheet.create> =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
    },
    link: {
      paddingVertical: 10,
      fontSize: 11,
      color: theme.textTertiary,
      textDecorationLine: 'underline',
      ...font(theme, 'body'),
    },
    separator: {
      paddingHorizontal: 5,
      fontSize: 11,
      color: theme.textTertiary,
      ...font(theme, 'body'),
    },
  });
