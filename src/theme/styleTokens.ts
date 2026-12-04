/**
 * Read the theme's shape / type / shadow tokens inside a `createStyles(theme)`
 * factory.
 *
 * Each helper takes the value the factory used before tokens existed as its
 * fallback; it is returned only for a token the theme leaves unset.
 *
 *   card: {
 *     borderRadius: radius(theme, 'card', 12),
 *     borderWidth: border(theme, 'card', 1),
 *     ...shadow(theme, 'card', LEGACY_CARD_SHADOW),
 *   },
 *   title: { fontSize: typeSize(theme, 'h3', 16), ...font(theme, 'title', '700') },
 */
import type { TextStyle, ViewStyle } from 'react-native';
import type { Theme } from './colors';
import type { BorderRole, FontRole, RadiusRole, ShadowRole, TypeRole } from './themeStyle';

type FontWeight = NonNullable<TextStyle['fontWeight']>;

export const radius = (theme: Theme, role: RadiusRole, fallback: number): number =>
  theme.style.radii[role] ?? fallback;

export const border = (theme: Theme, role: BorderRole, fallback: number): number =>
  theme.style.borders[role] ?? fallback;

export const typeSize = (theme: Theme, role: TypeRole, fallback: number): number =>
  theme.style.type[role] ?? fallback;

const NO_SHADOW: ViewStyle = {};

// Clears the platform shadow props a factory may have set before the spread,
// so a theme `boxShadow` is not drawn on top of a legacy elevation.
const RESET_LEGACY_SHADOW: ViewStyle = {
  shadowOpacity: 0,
  elevation: 0,
};

/**
 * The theme's shadow for `role`, or `fallback` (default: none) when the theme
 * does not define one. A theme shadow is a `boxShadow` and carries no legacy
 * `shadow*` / `elevation` keys, so spread it last.
 */
export const shadow = (
  theme: Theme,
  role: ShadowRole,
  fallback: ViewStyle = NO_SHADOW
): ViewStyle => {
  const themed = theme.shadows[role];
  return themed ? { ...RESET_LEGACY_SHADOW, ...themed } : fallback;
};

/** True when the theme draws `role` with its own shadow (vs the legacy fallback). */
export const hasShadow = (theme: Theme, role: ShadowRole): boolean =>
  theme.shadows[role] !== undefined;

/**
 * Type face for `role`. With a custom family the weight lives in the face
 * itself, so `fontWeight` is reset to normal — pairing a bold weight with a
 * single-weight custom family makes iOS fall back to the system font and
 * Android synthesise a faux bold. Spread it after any `fontWeight` in the
 * style. Without a family it returns `fallbackWeight` unchanged.
 */
export const font = (theme: Theme, role: FontRole, fallbackWeight?: FontWeight): TextStyle => {
  const family = theme.style.fonts[role];
  if (family) return { fontFamily: family, fontWeight: 'normal' };
  return fallbackWeight ? { fontWeight: fallbackWeight } : {};
};

/**
 * Small section label ("eyebrow"): sentence case, 13 / semibold, no tracking.
 * Spread it after the label's own `fontSize` / `letterSpacing` /
 * `textTransform`.
 */
export const eyebrow = (
  theme: Theme,
  fallback: { fontSize: number; letterSpacing: number; fontWeight?: FontWeight }
): TextStyle => {
  const { type } = theme.style;
  return {
    fontSize: type.eyebrowSize ?? fallback.fontSize,
    letterSpacing: type.eyebrowTracking ?? fallback.letterSpacing,
    ...(type.eyebrowUppercase ? {} : { textTransform: 'none' as const }),
    ...font(theme, 'bodyStrong', fallback.fontWeight),
  };
};

/**
 * Section / group labels in sentence case with no tracking. Spread it after
 * the label's `textTransform` / `letterSpacing`. Not for badges or micro
 * labels, which stay uppercase.
 */
export const labelCase = (theme: Theme): TextStyle =>
  theme.style.type.eyebrowUppercase ? {} : { textTransform: 'none', letterSpacing: 0 };
