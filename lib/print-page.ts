/** What printouts and share pictures have in common. Paper is white, so these colours don't follow the app's theme. */
import { PALETTES } from "@/constants/ui-colors";

const { dark, light } = PALETTES;

export const PRINT = {
  /** The dark band at the top, and what stands on it. */
  band: dark.canvas,
  bandRaised: dark.raised,
  onBand: dark.text,
  quietOnBand: dark.textSecondary,
  accentOnBand: dark.action,
  /** White paper, and what stands on it. */
  ink: light.text,
  quiet: light.textSecondary,
  accent: light.action,
  pale: light.canvas,
  line: light.track,
  cobalt: light.secondaryAction,
  protein: light.macroProtein,
  carbs: light.macroCarbs,
  fat: light.macroFat,
};

/** Keeps typed text from being read as page code. */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
