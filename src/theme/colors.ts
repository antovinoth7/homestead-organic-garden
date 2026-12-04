/**
 * Theme colours for light and dark mode: the Meadow palette — sage and leaf
 * greens with a sky accent. The values are copied exactly from the Meadow
 * design handoff's `themes.ts`.
 *
 * Every text pair the app uses passes WCAG AA in both modes (see
 * `__tests__/theme/themes.test.ts`). In dark mode `textInverse` and
 * `buttonText` are dark ink, because `primary` is a light tint: anything that
 * puts text on `primary`, `error`, `info` or `accent` must use `textInverse`,
 * never a literal white.
 */

import type { BedLayer, TaskType } from '@/types/database.types';
import { meadowDarkShadows, meadowLightShadows, meadowStyle } from './themeStyle';

type LayerColorMap = Record<BedLayer, { color: string; bg: string }>;

// Per-layer accent (border) + tile background colours. Dark values are
// low-saturation tints, like the `*Light` status tokens, so tiles stay readable
// on dark surfaces.
const lightLayerColors: LayerColorMap = {
  canopy: { color: '#26733f', bg: '#e5f2e8' },
  climber: { color: '#6f45a0', bg: '#f0e9f8' },
  understory: { color: '#54802a', bg: '#edf4e1' },
  root: { color: '#a8500f', bg: '#fbeee0' },
  ground_cover: { color: '#946519', bg: '#f8f0db' },
};

const darkLayerColors: LayerColorMap = {
  canopy: { color: '#7fdc9b', bg: '#173626' },
  climber: { color: '#cdb2f1', bg: '#2d1f42' },
  understory: { color: '#b4dc82', bg: '#243219' },
  root: { color: '#f5b56e', bg: '#3a2616' },
  ground_cover: { color: '#e3bc7c', bg: '#3a2e1a' },
};

// One colour per task type (Care Plan bars, task detail), tuned per mode so
// each reaches 3:1 on `card`. Read through `taskColor(theme, type)`.
const lightTaskColors: Record<TaskType, string> = {
  water: '#2480cf',
  fertilise: '#c47400',
  prune: '#8f55c2',
  repot: '#3d9a5e',
  spray: '#12918d',
  mulch: '#8b6a4f',
  harvest: '#5d9020',
  harvest_leaves: '#3f9b68',
  weeding: '#6a9a2f',
  transplanting: '#1f9a82',
  cultivating: '#8a6f5c',
};

const darkTaskColors: Record<TaskType, string> = {
  water: '#6ab4f2',
  fertilise: '#f3b24c',
  prune: '#c79bf0',
  repot: '#7fd49a',
  spray: '#5fd3cf',
  mulch: '#c7a487',
  harvest: '#b4e060',
  harvest_leaves: '#8fdcaa',
  weeding: '#a9d86a',
  transplanting: '#6fdcc0',
  cultivating: '#cdb09c',
};

export const lightTheme = {
  // Background colors
  background: '#f2f7ef',
  backgroundSecondary: '#ffffff',
  backgroundTertiary: '#e4eedf',

  // Text colors
  text: '#16261d',
  textSecondary: '#3c5446',
  textTertiary: '#566b5e',
  textInverse: '#ffffff',

  // Primary colors
  primary: '#287647',
  primaryLight: '#e5f3e8',
  primaryDark: '#1b5a36',

  // Accent colors
  accent: '#1a6bad',
  accentLight: '#e3f1fa',

  // Border colors
  border: '#d5e3cf',
  borderLight: '#e6efe1',
  borderDark: '#bcd0b4',

  // Status colors
  success: '#26733f',
  warning: '#9a5500',
  error: '#bf2f2a',
  info: '#1a6bad',
  warningLight: '#fdf0d8',
  errorLight: '#fde8e6',
  coconut: '#85603f',

  // Semantic chip colors
  successLight: '#e1f3e5',
  successBorder: '#bfe0c7',
  successDark: '#1d5c33',
  errorDark: '#a12620',
  errorDarkest: '#7f1d19',
  errorBorder: '#f4c4bf',
  warningBorder: '#f0d29a',
  warningDark: '#7a4200',
  cautionLight: '#fbf3cf',
  cautionBorder: '#efe0a0',
  cautionDark: '#6b5300',
  infoLight: '#e3f1fa',
  infoBorder: '#b5d8f1',
  infoDark: '#134f82',
  purpleLight: '#efe6f8',
  purpleBorder: '#d9c6ee',
  purpleDark: '#5f2d93',
  // Plot weather banner ground on the Care Plan — paler than `infoLight` so the
  // `infoDark` text and button on it read as one calm block.
  infoSurface: '#e8f4fc',

  // Best-time chips on Care Plan cards: warm for morning / any-time windows,
  // cool for the evening ones. Background + text pairs, AA on both.
  timeWarmBg: '#fdf0d8',
  timeWarmText: '#7a4200',
  timeCoolBg: '#dcedf9',
  timeCoolText: '#134f82',

  // Month-sheet day dots: a few tasks, a busy day (4+). Today with overdue work uses `error`.
  calendarDotLight: '#9fd4ad',
  calendarDotBusy: '#287647',

  // Special colors
  overlay: 'rgba(14,36,24,0.46)',
  shadow: '#143a26',
  // Deep green faded under white text on photos. Not `primaryDark`: in dark
  // mode that is a light green white text cannot sit on.
  scrim: '#14402a',

  // Card & button
  card: '#ffffff',
  buttonText: '#ffffff',

  // Input colors
  inputBackground: '#ffffff',
  inputText: '#16261d',
  inputPlaceholder: '#5d7266',
  inputBorder: '#7a9686',

  // Picker colors
  pickerBackground: '#ffffff',
  pickerBorder: '#bcd0b4',

  // Tab bar
  tabBarActive: '#1f6b42',
  tabBarInactive: '#5d7266',
  tabBarBackground: '#ffffff',

  // Hero headers (Today, More) — a deep-green gradient block that always
  // carries light content, so text and track values are near-white in both
  // modes and only the green ground and the ring fill shift.
  heroGradientStart: '#27744a',
  heroGradientEnd: '#1a5f55',
  heroText: '#ffffff',
  heroTextMuted: 'rgba(255,255,255,0.9)',
  heroTextFaint: 'rgba(255,255,255,0.86)',
  // Alert text on the hero green. The `error*` ramp is tuned for light
  // surfaces and is too dark on the green ground, so this is the one hero value
  // that is a colour rather than white-alpha.
  heroTextAlert: '#ffe3de',
  // Raised chip ground on the hero green — a translucent white so it lifts on
  // either green without carrying a colour of its own.
  heroSurface: 'rgba(255,255,255,0.14)',
  heroDivider: 'rgba(255,255,255,0.24)',
  heroRingFill: '#c4ecd1',
  heroBarTrack: 'rgba(255,255,255,0.24)',

  // Bed layer accent + tile background colors
  layerColors: lightLayerColors,

  // Strong line colour (dividers, the frame on photos).
  rule: '#bcd0b4',
  // One colour per task type (Care Plan bars, task detail).
  taskColors: lightTaskColors,
  // Bottom fade over photos ("soft wash").
  photoWash: 'rgba(20,90,60,0.30)',
  // Soft circles drawn over the hero gradient (`HeroBackdrop`).
  heroGlow: 'rgba(255,255,255,0.20)',
  heroSky: 'rgba(170,225,255,0.34)',

  // Shape, type and shadow tokens — see `themeStyle.ts`.
  style: meadowStyle,
  shadows: meadowLightShadows,
};

export const darkTheme: Theme = {
  // Background colors
  background: '#0e1913',
  backgroundSecondary: '#15241c',
  backgroundTertiary: '#1d3126',

  // Text colors
  text: '#edf6ee',
  textSecondary: '#c4d6c9',
  textTertiary: '#9fb6a6',
  textInverse: '#0b1a11',

  // Primary colors
  primary: '#6dcf8d',
  primaryLight: '#1c3a29',
  primaryDark: '#93e0aa',

  // Accent colors
  accent: '#6bc0f1',
  accentLight: '#12303f',

  // Border colors
  border: '#2a4034',
  borderLight: '#213528',
  borderDark: '#3b5748',

  // Status colors
  success: '#7fdc9b',
  warning: '#f3b552',
  error: '#ff9088',
  info: '#7cc6f5',
  warningLight: '#3a2d12',
  errorLight: '#411d1b',
  coconut: '#c49a74',

  // Semantic chip colors
  successLight: '#173626',
  successBorder: '#25563a',
  successDark: '#a3ebb8',
  errorDark: '#ffb3ad',
  errorDarkest: '#ff9a93',
  errorBorder: '#612b28',
  warningBorder: '#5c4519',
  warningDark: '#f9c978',
  cautionLight: '#3b3411',
  cautionBorder: '#5c5019',
  cautionDark: '#f6e07a',
  infoLight: '#15324a',
  infoBorder: '#1f4f74',
  infoDark: '#a8d8f9',
  purpleLight: '#2d1f42',
  purpleBorder: '#47306a',
  purpleDark: '#cdb2f1',
  infoSurface: '#112a3c',

  timeWarmBg: '#3a2d12',
  timeWarmText: '#f9c978',
  timeCoolBg: '#15324a',
  timeCoolText: '#a8d8f9',

  calendarDotLight: '#3d7a52',
  calendarDotBusy: '#a3ebb8',

  // Special colors
  overlay: 'rgba(0,0,0,0.7)',
  shadow: '#000000',
  scrim: '#0f2f1f',

  // Card & button
  card: '#15241c',
  buttonText: '#0b1a11',

  // Input colors
  inputBackground: '#122019',
  inputText: '#edf6ee',
  inputPlaceholder: '#97ae9d',
  inputBorder: '#6f8f7c',

  // Picker colors
  pickerBackground: '#1a2c22',
  pickerBorder: '#3b5748',

  // Tab bar
  tabBarActive: '#6dcf8d',
  tabBarInactive: '#93ab9a',
  tabBarBackground: '#15241c',

  // Hero headers — deepened so the block reads as a raised surface against
  // the near-black background rather than glowing off it.
  heroGradientStart: '#1b4a33',
  heroGradientEnd: '#123a3c',
  heroText: '#f4fbf5',
  heroTextMuted: 'rgba(244,251,245,0.9)',
  heroTextFaint: 'rgba(244,251,245,0.78)',
  heroTextAlert: '#ffc9c3',
  heroSurface: 'rgba(255,255,255,0.10)',
  heroDivider: 'rgba(255,255,255,0.18)',
  heroRingFill: '#8be3a8',
  heroBarTrack: 'rgba(255,255,255,0.18)',

  // Bed layer accent + tile background colors
  layerColors: darkLayerColors,

  rule: '#3b5748',
  taskColors: darkTaskColors,
  photoWash: 'rgba(0,0,0,0.35)',
  heroGlow: 'rgba(255,255,255,0.20)',
  heroSky: 'rgba(120,200,240,0.20)',

  style: meadowStyle,
  shadows: meadowDarkShadows,
};

export type Theme = typeof lightTheme;
