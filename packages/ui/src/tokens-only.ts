// Design tokens — RythuLink "warm harvest" system (v3, 2026-12-16).
// Warm cream canvas, leaf/teal/burnt-orange gradients per app, turmeric amber
// accent, pastel category tints. Contrast (WCAG, verified in tokens.test.ts):
// ink on canvas 14:1, muted on canvas >5:1, white on every accent and on both
// button-gradient stops >=4.5:1. Bright gradient ends are decoration behind
// large display text only (>=3:1). Kept RN-free for pure-node tests.
export const tokens = {
  // Canvas & surfaces
  bg: '#FFFBF3',
  bgWarm: '#FFF6E9',
  surface: '#FFFFFF',
  ink: '#1A2E1F',
  muted: '#4F6152',
  border: '#F0E4D3',
  borderStrong: '#E2CFA9',
  // Semantic
  danger: '#B3261E',
  dangerBg: '#FDECEA',
  warnBg: '#FFF1D6',
  warnInk: '#7A4A00',
  okBg: '#E1F4E5',
  okInk: '#0B5D2E',
  amber: '#FFB020',
  amberInk: '#7A4A00',
  coral: '#FF6B35',
  coralInk: '#8A3410',
  // Shape & targets
  radius: 24,
  radiusSm: 16,
  radiusPill: 999,
  minTarget: 48,
  // Per-app identity. `accent` = deep stop (AA with white), `gradient` =
  // hero deep->mid->bright, `button` = deep->mid (both AA with white),
  // `tint` = pastel wash for tiles/badges, `tintInk` = text on tint.
  accents: { farmer: '#0B5D2E', shop: '#065F56', delivery: '#C2410C', admin: '#1E4634' },
  themes: {
    farmer: {
      accent: '#0B5D2E', mid: '#0E7A38', bright: '#17A34A',
      gradient: ['#0B5D2E', '#0E7A38', '#17A34A'],
      button: ['#0B5D2E', '#0E7A38'],
      tint: '#DFF5E3', tintInk: '#0B5D2E', onAccentMuted: '#D8F3DF',
    },
    shop: {
      accent: '#065F56', mid: '#087F6F', bright: '#0A9B84',
      gradient: ['#065F56', '#087F6F', '#0A9B84'],
      button: ['#065F56', '#087F6F'],
      tint: '#D9F2EC', tintInk: '#065F56', onAccentMuted: '#CDEEE7',
    },
    delivery: {
      accent: '#C2410C', mid: '#C94F0C', bright: '#F06414',
      gradient: ['#B93A0A', '#C94F0C', '#F06414'],
      button: ['#B93A0A', '#C2410C'],
      tint: '#FFE5D6', tintInk: '#8A3410', onAccentMuted: '#FFE3D1',
    },
    admin: {
      accent: '#1E4634', mid: '#256B4A', bright: '#2E8B5E',
      gradient: ['#1E4634', '#256B4A', '#2E8B5E'],
      button: ['#1E4634', '#256B4A'],
      tint: '#DFF5E3', tintInk: '#1E4634', onAccentMuted: '#D8F3DF',
    },
  },
  // Pastel category tints (bg + AA ink) for tiles, badges, icon wells.
  pastels: [
    { bg: '#DFF5E3', ink: '#0B5D2E' }, // mint
    { bg: '#FFF0C9', ink: '#7A4A00' }, // butter
    { bg: '#FFE5D6', ink: '#8A3410' }, // peach
    { bg: '#DDEFFB', ink: '#0B4F6C' }, // sky
    { bg: '#E9E4FB', ink: '#43307A' }, // lavender
    { bg: '#FDE3EC', ink: '#8A1E4A' }, // rose
  ],
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 },
  // v3 typography: Plus Jakarta Sans (Latin) + Noto Sans Telugu, loaded via
  // expo-font in each app (see fonts.ts). Family per weight; AppText picks
  // Latin vs Telugu family from the active language + requested weight.
  fonts: {
    latin: { regular: 'Jakarta-Regular', semibold: 'Jakarta-SemiBold', bold: 'Jakarta-Bold', extrabold: 'Jakarta-ExtraBold' },
    telugu: { regular: 'Telugu-Regular', semibold: 'Telugu-SemiBold', bold: 'Telugu-Bold', extrabold: 'Telugu-ExtraBold' },
  },
  // v3 motion tokens: one spring/duration language across all three apps.
  motion: {
    spring: { damping: 18, stiffness: 260, mass: 0.7 },
    springSoft: { damping: 20, stiffness: 170, mass: 0.8 },
    springBouncy: { damping: 13, stiffness: 320, mass: 0.7 },
    durationFast: 180, durationBase: 320, durationSlow: 650,
    staggerMs: 55, pressScale: 0.97,
  },
  // Soft layered shadows, tinted warm-green instead of grey.
  shadow: {
    shadowColor: '#7A5A2E', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.10, shadowRadius: 16, elevation: 3,
  },
  shadowSm: {
    shadowColor: '#7A5A2E', shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08, shadowRadius: 10, elevation: 2,
  },
  shadowLg: {
    shadowColor: '#5C4318', shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16, shadowRadius: 24, elevation: 6,
  },
} as const;

export type AccentName = keyof typeof tokens.accents;
export type Theme = (typeof tokens.themes)[AccentName];
