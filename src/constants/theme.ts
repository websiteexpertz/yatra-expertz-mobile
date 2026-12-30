/**
 * Yatra Expertz global design tokens — blue & white theme.
 * Single source of truth for colours, typography, spacing, radii and shadows.
 * Do not hardcode colour/spacing values in components; import from here.
 */

export const Colors = {
  // Brand
  primary: '#005BC4',
  primaryDark: '#004A9F',
  primaryLight: '#EAF4FF',
  deepNavy: '#073B75',
  skyBlue: '#DCEFFD',

  // Surfaces
  background: '#F5F8FC',
  surface: '#FFFFFF',
  surfaceMuted: '#F0F5FB',

  // Text
  textPrimary: '#101828',
  textSecondary: '#667085',
  textMuted: '#98A2B3',
  textOnPrimary: '#FFFFFF',
  textOnDark: '#FFFFFF',

  // Lines & borders
  border: '#E4E7EC',
  borderStrong: '#D0D5DD',

  // Semantic
  success: '#16A34A',
  successBackground: '#ECFDF3',
  warning: '#D97706',
  warningBackground: '#FFF7E6',
  error: '#DC2626',
  errorBackground: '#FEF2F2',
  info: '#0284C7',
  infoBackground: '#E0F2FE',

  // Overlays
  overlay: 'rgba(7, 59, 117, 0.55)',
  overlayLight: 'rgba(255, 255, 255, 0.14)',
} as const;

export type ColorToken = keyof typeof Colors;

export const Spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const ScreenPadding = Spacing.lg; // 16 — horizontal screen padding

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const Typography = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '700' as const },
  pageTitle: { fontSize: 26, lineHeight: 32, fontWeight: '700' as const },
  sectionHeading: { fontSize: 20, lineHeight: 26, fontWeight: '600' as const },
  cardTitle: { fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodySecondary: { fontSize: 13, lineHeight: 19, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 17, fontWeight: '400' as const },
  navLabel: { fontSize: 11, lineHeight: 14, fontWeight: '500' as const },
  button: { fontSize: 15, lineHeight: 20, fontWeight: '600' as const },
  buttonSmall: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
} as const;

export type TypographyVariant = keyof typeof Typography;

export const Layout = {
  buttonHeight: 50,
  buttonHeightSmall: 38,
  inputHeight: 50,
  tabBarHeight: 60,
  iconTileSize: 52,
  maxContentWidth: 800,
} as const;

export const Shadows = {
  card: {
    shadowColor: '#073B75',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  raised: {
    shadowColor: '#073B75',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
} as const;
