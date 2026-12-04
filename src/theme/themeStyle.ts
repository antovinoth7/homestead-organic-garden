/**
 * Non-colour identity of the theme: type faces, type sizes, shape, shadows and
 * the floating tab bar's inset.
 *
 * Style factories read these tokens through the helpers in
 * `@/theme/styleTokens`.
 *
 * Font names are the Expo Google Fonts exports loaded in `App.tsx`. Radii,
 * widths and sizes are in dp. Shadows are CSS `boxShadow` strings, which RN
 * supports on all three platforms under the New Architecture.
 */

export type FontRole =
  | 'display'
  | 'title'
  | 'body'
  | 'bodyMedium'
  | 'bodyStrong'
  | 'bodyBold'
  | 'readout';

export type RadiusRole =
  | 'card'
  | 'tile'
  | 'chip'
  | 'button'
  | 'input'
  | 'photo'
  | 'bar'
  | 'sheet'
  | 'iconButton'
  | 'dialog'
  | 'hero'
  | 'tabBar';

export type BorderRole = 'card' | 'chip' | 'rule' | 'input';

export type TypeRole =
  | 'title'
  | 'compactTitle'
  | 'hero'
  | 'h3'
  | 'cardTitle'
  | 'sheetTitle'
  | 'modalTitle'
  | 'dialogTitle';

export type ShadowRole =
  | 'card'
  | 'button'
  | 'iconButton'
  | 'chip'
  | 'tabBar'
  | 'sheet'
  | 'dialog'
  | 'photo';

/** One shadow layer set, spread into a style object. */
export interface ShadowStyle {
  boxShadow?: string;
}

export type ThemeShadows = Partial<Record<ShadowRole, ShadowStyle>>;

export interface ThemeStyle {
  fonts: Partial<Record<FontRole, string>>;
  type: Partial<Record<TypeRole, number>> & {
    /** Small section labels in tracked uppercase; false sets them in sentence case. */
    eyebrowUppercase: boolean;
    eyebrowSize?: number;
    eyebrowTracking?: number;
  };
  radii: Partial<Record<RadiusRole, number>>;
  borders: Partial<Record<BorderRole, number>>;
  tabBar: {
    /** Gap between the floating bar and the screen edges / safe-area bottom. */
    inset: number;
  };
}

export const meadowStyle: ThemeStyle = {
  fonts: {
    display: 'Outfit_500Medium',
    title: 'Outfit_600SemiBold',
    readout: 'Outfit_600SemiBold',
    body: 'Figtree_400Regular',
    bodyMedium: 'Figtree_500Medium',
    bodyStrong: 'Figtree_600SemiBold',
    bodyBold: 'Figtree_700Bold',
  },
  type: {
    title: 28,
    compactTitle: 21,
    hero: 31,
    h3: 17,
    cardTitle: 15.5,
    sheetTitle: 19,
    modalTitle: 18,
    dialogTitle: 20,
    eyebrowUppercase: false,
    eyebrowSize: 13,
    eyebrowTracking: 0,
  },
  radii: {
    card: 24,
    tile: 18,
    chip: 999,
    button: 999,
    input: 16,
    photo: 22,
    bar: 999,
    sheet: 28,
    iconButton: 999,
    dialog: 24,
    hero: 38,
    tabBar: 30,
  },
  borders: { card: 0, chip: 0, rule: 1, input: 1.5 },
  tabBar: { inset: 12 },
};

/** `rgba()` of a 6-digit hex colour. */
const tint = (hex: string, alpha: number): string => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
};

/** Meadow light shadows are tinted with the palette primary (#287647). */
const MEADOW_PRIMARY = '#287647';

export const meadowLightShadows: ThemeShadows = {
  card: {
    boxShadow: `0 8px 26px ${tint(MEADOW_PRIMARY, 0.1)}, 0 1px 3px ${tint(MEADOW_PRIMARY, 0.07)}`,
  },
  button: { boxShadow: `0 8px 18px ${tint(MEADOW_PRIMARY, 0.28)}` },
  iconButton: { boxShadow: `0 4px 12px ${tint(MEADOW_PRIMARY, 0.26)}` },
  chip: { boxShadow: `0 2px 8px ${tint(MEADOW_PRIMARY, 0.1)}` },
  tabBar: { boxShadow: `0 10px 30px ${tint(MEADOW_PRIMARY, 0.18)}` },
  sheet: { boxShadow: '0 -10px 30px rgba(0,0,0,0.18)' },
  dialog: { boxShadow: '0 18px 44px rgba(0,0,0,0.30)' },
  photo: { boxShadow: `0 8px 20px ${tint(MEADOW_PRIMARY, 0.16)}` },
};

export const meadowDarkShadows: ThemeShadows = {
  card: { boxShadow: '0 10px 26px rgba(0,0,0,0.38)' },
  button: { boxShadow: '0 8px 18px rgba(0,0,0,0.35)' },
  iconButton: { boxShadow: '0 4px 12px rgba(0,0,0,0.40)' },
  chip: { boxShadow: '0 2px 8px rgba(0,0,0,0.30)' },
  tabBar: { boxShadow: '0 10px 30px rgba(0,0,0,0.50)' },
  sheet: { boxShadow: '0 -10px 30px rgba(0,0,0,0.18)' },
  dialog: { boxShadow: '0 18px 44px rgba(0,0,0,0.30)' },
  photo: {},
};
