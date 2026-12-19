/**
 * FytNova design tokens: the single source for spacing, shape, type, motion
 * and elevation. Colours stay in constants/ui-colors.ts (theme-aware proxy)
 * so all existing screens follow palette changes made there.
 *
 * Use these through the components in components/ds rather than hard-coding
 * numbers in screens.
 */
import { Platform, type TextStyle, type ViewStyle } from "react-native";

/** 4-point spacing scale. */
export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

/** Corner radii. Cards use `lg`, sheets `xxl`, chips `pill`. */
export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 22,
  xxl: 28,
  pill: 999,
} as const;

/** Type scale (DM Sans). Tight tracking on large sizes reads as premium. */
export const type = {
  display: { fontFamily: "DMSans_800ExtraBold", fontSize: 34, lineHeight: 40, letterSpacing: -1 },
  title: { fontFamily: "DMSans_700Bold", fontSize: 26, lineHeight: 32, letterSpacing: -0.6 },
  headline: { fontFamily: "DMSans_700Bold", fontSize: 19, lineHeight: 25, letterSpacing: -0.3 },
  body: { fontFamily: "DMSans_400Regular", fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  bodyStrong: { fontFamily: "DMSans_600SemiBold", fontSize: 15, lineHeight: 22, letterSpacing: 0 },
  caption: { fontFamily: "DMSans_500Medium", fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  label: {
    fontFamily: "DMSans_700Bold",
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  metric: { fontFamily: "DMSans_800ExtraBold", fontSize: 28, lineHeight: 32, letterSpacing: -0.8 },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

/** Motion timings (ms) and the default spring for press and reveal. */
export const motion = {
  fast: 150,
  base: 240,
  slow: 420,
  spring: { damping: 18, stiffness: 240, mass: 0.9 },
  pressScale: 0.97,
} as const;

/** Soft, low shadows for depth; `glow` tints a shadow with an accent colour. */
export const elevation = {
  card: Platform.select<ViewStyle>({
    ios: { shadowColor: "#000", shadowOpacity: 0.28, shadowRadius: 18, shadowOffset: { width: 0, height: 10 } },
    android: { elevation: 3 },
    default: {},
  }),
  glow: (color: string): ViewStyle =>
    Platform.select<ViewStyle>({
      ios: { shadowColor: color, shadowOpacity: 0.45, shadowRadius: 22, shadowOffset: { width: 0, height: 0 } },
      android: { elevation: 6, shadowColor: color },
      default: {},
    }),
} as const;

/** Hex colour plus alpha (0–1) as an rgba() string. */
export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const n = parseInt(clean, 16);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
