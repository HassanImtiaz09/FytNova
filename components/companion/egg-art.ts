/** The egg's shapes and colours, drawn on 132 by 168. Shared by the app and the Android widget. */
import { STAR_PATH } from "../ds/star-path";

/** The shell keeps its own colours in both themes, like any character art. */
export const EGG_COLORS = { light: "#F2FBFF", mid: "#7ED3EE", deep: "#1F6FB5", mark: "#FF8A4D", glow: "#13D7EB", outline: "#0B1426", shine: "#FFFFFF" };
export const EGG_PATH = "M66 2 C30 2 4 62 4 104 C4 142 32 166 66 166 C100 166 128 142 128 104 C128 62 102 2 66 2 Z";
export const MARK_PATH = "M8 118 L28 104 L42 122 L60 106 L78 124 L96 106 L112 120 L125 112";
export const SHINE_PATH = "M36 50 C42 34 52 24 61 20";
export const STAR_PLACE = "translate(45 52) scale(1.75)";

/** The egg as one still picture, for a widget, which cannot run React drawings. */
export const EGG_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <defs>
    <linearGradient id="shell" x1="0.15" y1="0" x2="0.85" y2="1">
      <stop offset="0" stop-color="${EGG_COLORS.light}"/>
      <stop offset="0.5" stop-color="${EGG_COLORS.mid}"/>
      <stop offset="1" stop-color="${EGG_COLORS.deep}"/>
    </linearGradient>
  </defs>
  <ellipse cx="60" cy="106" rx="54" ry="9" fill="${EGG_COLORS.glow}" fill-opacity="0.16"/>
  <ellipse cx="60" cy="106" rx="44" ry="6" fill="none" stroke="${EGG_COLORS.glow}" stroke-width="1.5"/>
  <g transform="translate(20.4 4) scale(0.6)">
    <path d="${EGG_PATH}" fill="url(#shell)" stroke="${EGG_COLORS.outline}" stroke-opacity="0.55" stroke-width="3"/>
    <path d="${MARK_PATH}" fill="none" stroke="${EGG_COLORS.mark}" stroke-width="5" stroke-linejoin="round"/>
    <g transform="${STAR_PLACE}"><path d="${STAR_PATH}" fill="${EGG_COLORS.shine}"/></g>
    <path d="${SHINE_PATH}" fill="none" stroke="${EGG_COLORS.shine}" stroke-opacity="0.75" stroke-width="6" stroke-linecap="round"/>
  </g>
</svg>`;
