/**
 * Read the theme's shape / type / shadow tokens inside a `createStyles(theme)`
 * factory. Every role has a value (see `themeStyle.ts`), so the helpers take
 * no fallback.
 *
 *   card: {
 *     borderRadius: radius(theme, 'card'),
 *     borderWidth: border(theme, 'card'),
 *     ...shadow(theme, 'card'),
 *   },
 *   title: { fontSize: typeSize(theme, 'h3'), ...font(theme, 'title') },
 */
import type { TextStyle, ViewStyle } from 'react-native';
import type { Theme } from './colors';
import type { BorderRole, FontRole, RadiusRole, ShadowRole, TypeRole } from './themeStyle';

export const radius = (theme: Theme, role: RadiusRole): number => theme.style.radii[role];

export const border = (theme: Theme, role: BorderRole): number => theme.style.borders[role];

export const typeSize = (theme: Theme, role: TypeRole): number => theme.style.type[role];

// Clears the platform shadow props a style may also carry (directly or from an
// earlier entry in a style array), so the theme `boxShadow` is not drawn on
// top of a legacy elevation.
const RESET_LEGACY_SHADOW: ViewStyle = {
  shadowOpacity: 0,
  elevation: 0,
};

/**
 * The theme's shadow for `role`. A theme shadow is a `boxShadow` and carries
 * no legacy `shadow*` / `elevation` keys, so spread it last.
 */
export const shadow = (theme: Theme, role: ShadowRole): ViewStyle => ({
  ...RESET_LEGACY_SHADOW,
  ...theme.shadows[role],
});

/**
 * Type face for `role`. Each family carries its weight in the face itself, so
 * `fontWeight` is reset to normal — pairing a bold weight with a single-weight
 * custom family makes iOS fall back to the system font and Android synthesise
 * a faux bold. Spread it after any `fontWeight` in the style.
 */
export const font = (theme: Theme, role: FontRole): TextStyle => ({
  fontFamily: theme.style.fonts[role],
  fontWeight: 'normal',
});

/**
 * Small section label ("eyebrow"): sentence case, 13 / semibold, no tracking.
 * Spread it after the label's other text props.
 */
export const eyebrow = (theme: Theme): TextStyle => ({
  fontSize: theme.style.type.eyebrowSize,
  letterSpacing: theme.style.type.eyebrowTracking,
  textTransform: 'none',
  ...font(theme, 'bodyStrong'),
});
