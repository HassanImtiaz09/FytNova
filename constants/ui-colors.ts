/**
 * FytNova colours: the V5 "Nova Editorial" roles (board O-16).
 *
 * New code uses the role names below, such as `UI.action` or `UI.textSecondary`.
 * Older screens still use names like `UI.gold`; `earlierNames` points each one
 * at the role it plays today, so every screen changes together.
 *
 * `UI` reads the active theme each time a colour is used. Components that use
 * it start with `"use no memo"; useThemeScheme();` so they redraw on a change.
 */

export interface ColorRoles {
  canvas: string;
  surface: string;
  raised: string;
  text: string;
  textSecondary: string;
  /** The one main action on a screen. Text on it is always `onAction`. */
  action: string;
  onAction: string;
  actionPressed: string;
  secondaryAction: string;
  onSecondaryAction: string;
  /** Selection, progress and focus. */
  selected: string;
  onSelected: string;
  /** Earned milestones only. */
  achievement: string;
  success: string;
  /** warning and danger are never used about food, weight or missed sessions. */
  warning: string;
  danger: string;
  borderControl: string;
  borderDecorative: string;
  focus: string;
  /** Behind text that sits on artwork. Dark in both themes. */
  sceneTextPlate: string;
}

const DARK_ROLES: ColorRoles = {
  canvas: "#0B1426",
  surface: "#132238",
  raised: "#20314B",
  text: "#F2F6FC",
  textSecondary: "#A9B8CE",
  action: "#FF6C32",
  onAction: "#0B1426",
  actionPressed: "#E65B27",
  secondaryAction: "#164B99",
  onSecondaryAction: "#F2F6FC",
  selected: "#13D7EB",
  onSelected: "#0B1426",
  achievement: "#DDB875",
  success: "#55D6B0",
  warning: "#FFCF80",
  danger: "#FF8D98",
  borderControl: "#8498B5",
  borderDecorative: "#40516B",
  focus: "#13D7EB",
  sceneTextPlate: "#0B1426",
};

const LIGHT_ROLES: ColorRoles = {
  canvas: "#F0F5FB",
  surface: "#FFFFFF",
  raised: "#E4EDF8",
  text: "#0B1426",
  textSecondary: "#465A75",
  action: "#A8380E",
  onAction: "#FFFFFF",
  actionPressed: "#8F2E0A",
  secondaryAction: "#164B99",
  onSecondaryAction: "#FFFFFF",
  selected: "#06657B",
  onSelected: "#FFFFFF",
  achievement: "#805710",
  success: "#00674D",
  warning: "#80520A",
  danger: "#A02738",
  borderControl: "#63748A",
  borderDecorative: "#C0CDDC",
  focus: "#06657B",
  sceneTextPlate: "#0B1426",
};

/** Colours outside the written roles: button gradients and category hues. */
interface Extras {
  actionGradient: readonly [string, string, string];
  cobaltGradient: readonly [string, string, string];
  /** Unfilled part of a progress bar. */
  track: string;
  recovery: string;
  sky: string;
  pink: string;
}

const DARK_EXTRAS: Extras = {
  actionGradient: ["#FF8A4D", "#FF6C32", "#E65B27"],
  cobaltGradient: ["#205DAE", "#164B99", "#12386D"],
  track: "#1B3C70",
  recovery: "#B9A5FF",
  sky: "#7CB0FF",
  pink: "#FF9EC7",
};

const LIGHT_EXTRAS: Extras = {
  actionGradient: ["#B8420F", "#A8380E", "#8F2E0A"],
  cobaltGradient: ["#205DAE", "#164B99", "#12386D"],
  track: "#C6D6EC",
  recovery: "#5B3FB8",
  sky: "#164B99",
  pink: "#A8326B",
};

function tint(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** What each earlier colour name means in the new system. Do not use in new code. */
function earlierNames(c: ColorRoles, x: Extras) {
  return {
    bg: c.canvas,
    surface2: c.raised,
    surfacePrimary: c.surface,
    card: c.surface,
    border: c.borderDecorative,
    border2: c.borderDecorative,
    borderPrimary: c.borderDecorative,
    borderGold: c.borderDecorative,
    borderGold2: c.borderDecorative,
    borderGold3: c.borderDecorative,
    borderGold4: c.borderControl,
    borderBright: c.borderDecorative,
    outline: c.borderDecorative,
    // Text
    fg: c.text,
    cream: c.text,
    gold3: c.text,
    emerald3: c.text,
    label: c.selected,
    muted: c.textSecondary,
    mutedGold: c.textSecondary,
    mutedBright: c.textSecondary,
    secondary: c.textSecondary,
    secondaryLight: c.textSecondary,
    secondaryDim: c.textSecondary,
    // Accent
    gold: c.action,
    gold1: c.action,
    gold2: c.action,
    emerald2: c.action,
    primary: c.action,
    primaryGlow: c.action,
    orange: c.action,
    orange2: c.action,
    // Status
    red: c.danger,
    red2: c.danger,
    green: c.success,
    emerald: c.success,
    mint: c.success,
    teal: c.success,
    // Selection and data
    ice: c.selected,
    cyan: c.selected,
    chartLine: c.selected,
    chartFill: tint(c.selected, 0.15),
    chartGrid: tint(c.borderControl, 0.2),
    searchActive: tint(c.selected, 0.7),
    searchHighlight: tint(c.selected, 0.35),
    blue: x.sky,
    purple: x.recovery,
    rose: x.pink,
    macroProtein: c.selected,
    macroCarbs: x.sky,
    macroFat: x.recovery,
    bodyStroke: tint(c.textSecondary, 0.5),
    // Quiet fills
    inactive: c.raised,
    dim: tint(c.borderControl, 0.12),
    goldDim: tint(c.borderControl, 0.12),
    surfaceBright: tint(c.borderControl, 0.1),
    systemBg: tint(c.borderControl, 0.1),
    myBubble: tint(c.secondaryAction, 0.55),
    otherBubble: c.raised,
    goldAlpha4: tint(c.borderControl, 0.06),
    goldAlpha5: tint(c.borderControl, 0.07),
    goldAlpha6: tint(c.borderControl, 0.08),
    goldAlpha10: tint(c.borderControl, 0.12),
    goldAlpha12: tint(c.borderControl, 0.14),
    goldAlpha20: tint(c.action, 0.18),
    goldAlpha30: tint(c.action, 0.28),
    goldAlpha40: tint(c.action, 0.38),
    goldAlpha50: tint(c.action, 0.5),
    goldAlpha85: tint(c.action, 0.85),
    slateAlpha25: tint(c.raised, 0.35),
    slateAlpha40: tint(c.raised, 0.5),
    slateAlpha50: tint(c.raised, 0.6),
  };
}

export type UIColorMap = ColorRoles & Extras & ReturnType<typeof earlierNames>;
export type UIColorKey = keyof UIColorMap;

export const PALETTES: Record<"light" | "dark", UIColorMap> = {
  dark: { ...earlierNames(DARK_ROLES, DARK_EXTRAS), ...DARK_EXTRAS, ...DARK_ROLES },
  light: { ...earlierNames(LIGHT_ROLES, LIGHT_EXTRAS), ...LIGHT_EXTRAS, ...LIGHT_ROLES },
};

let activeScheme: "light" | "dark" = "dark";

/** Called by ThemeProvider before children render, so they read the right palette. */
export function setUIColorScheme(scheme: "light" | "dark") {
  activeScheme = scheme;
}

export function getUIColorScheme(): "light" | "dark" {
  return activeScheme;
}

/** The active theme's colours, read at the moment of use. */
export const UI: UIColorMap = new Proxy(PALETTES.dark, {
  get: (_target, key) => PALETTES[activeScheme][key as UIColorKey],
  getOwnPropertyDescriptor: (_target, key) => Reflect.getOwnPropertyDescriptor(PALETTES[activeScheme], key),
});

/** Earlier aliases for the same object. */
export const SF = UI;
export const C = UI;
