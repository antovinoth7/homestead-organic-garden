/**
 * Shared type tokens.
 *
 * Numbers shown as readings — dates, counts, plot facts, forecast figures — use
 * the theme's `readout` face (Outfit 600) with tabular figures, so they align
 * down a column. (The `mono` names predate the readout face, when these lines
 * were set in the platform monospace.)
 */

import type { TextStyle } from 'react-native';
import type { Theme } from '@/theme/colors';

/** Face for numbers shown as readings (counts, dates, temperatures). */
export const mono = (theme: Theme): TextStyle => ({
  fontFamily: theme.style.fonts.readout,
  fontWeight: 'normal',
  fontVariant: ['tabular-nums'],
});

/** `mono` for a meta line, with no extra tracking; pair with a colour and size. */
export const monoMeta = (theme: Theme): TextStyle => ({ ...mono(theme), letterSpacing: 0 });
