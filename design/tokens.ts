/**
 * FytNova design tokens: spacing, shape, type and motion from the V5 "Nova
 * Editorial" spec (O-16). Colours are in constants/ui-colors.ts.
 *
 * Use these through components/ds rather than hard-coding numbers in screens.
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

/** Side margin for a screen of this width. */
export function gutterFor(width: number): number {
  return width < 360 ? 16 : width >= 600 ? 24 : 20;
}

export const radius = {
  sm: 8,
  md: 12, // buttons, inputs
  lg: 16, // cards
  xl: 20,
  xxl: 24, // sheets
  pill: 999,
} as const;

/** How far a cut corner reaches in from the edge. */
export const cut = { chip: 8, control: 14, card: 16 } as const;

export const size = {
  /** Smallest comfortable touch target. */
  target: 48,
  primaryButton: 56,
  tabRail: 64,
  readableWidth: 720,
} as const;

export const font = {
  /** Short display titles only. Never instructions, prices or safety text. */
  display: "BarlowCondensed_800ExtraBold_Italic",
  /** Timers and other sparse read-outs only. */
  dots: "Doto_900Black",
  regular: "DMSans_400Regular",
  medium: "DMSans_500Medium",
  semibold: "DMSans_600SemiBold",
  bold: "DMSans_700Bold",
  heavy: "DMSans_800ExtraBold",
} as const;

const digits: TextStyle = { fontVariant: ["tabular-nums"] };

export const type = {
  hero: { fontFamily: font.display, fontSize: 36, lineHeight: 40, letterSpacing: 0.2, textTransform: "uppercase" },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: 34, letterSpacing: 0.2, textTransform: "uppercase" },
  /** Small slanted headings above a group. */
  eyebrow: { fontFamily: font.display, fontSize: 18, lineHeight: 22, letterSpacing: 0.6, textTransform: "uppercase" },
  section: { fontFamily: font.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24 },
  button: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: font.medium, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: font.medium, fontSize: 12, lineHeight: 18 },
  metric: { fontFamily: font.bold, fontSize: 32, lineHeight: 38, letterSpacing: -0.5, ...digits },
  workoutMetric: { fontFamily: font.bold, fontSize: 48, lineHeight: 54, letterSpacing: -1, ...digits },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

/** Milliseconds, plus the spring for presses. */
export const motion = {
  press: 100,
  selection: 160,
  route: 220,
  sheet: 280,
  milestone: 1000,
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
