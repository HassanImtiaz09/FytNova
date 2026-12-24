import { describe, expect, it } from "vitest";
import { cutBoxPath } from "../components/ds/cut-box-path";
import { clockText, counted, listed, parseEntry, spokenTime } from "../components/ds/format";
import { PALETTES, setUIColorScheme, UI } from "../constants/ui-colors";
import { contrast } from "../design/contrast";
import { themeColors } from "../theme.config";

describe.each(["dark", "light"] as const)("colours in the %s theme", (scheme) => {
  const c = PALETTES[scheme];

  it("gives Tailwind class names the same colours", () => {
    const role = {
      primary: c.action, background: c.canvas, surface: c.surface, foreground: c.text, muted: c.textSecondary, border: c.borderDecorative,
      success: c.success, warning: c.warning, error: c.danger, tint: c.selected, ice: c.selected, mint: c.success, rose: c.pink,
    };
    for (const [name, value] of Object.entries(role)) expect(themeColors[name as keyof typeof themeColors][scheme], name).toBe(value);
    expect(Object.keys(themeColors).sort()).toEqual(Object.keys(role).sort());
  });

  it("keeps every kind of text readable", () => {
    for (const ground of [c.canvas, c.surface, c.raised])
      for (const ink of [c.text, c.textSecondary, c.selected, c.success, c.warning, c.danger, c.achievement])
        expect(contrast(ink, ground), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps button labels readable on every part of the button", () => {
    for (const ground of [c.action, c.actionPressed, ...c.actionGradient]) expect(contrast(c.onAction, ground), ground).toBeGreaterThanOrEqual(4.5);
    for (const ground of [c.secondaryAction, ...c.cobaltGradient]) expect(contrast(c.onSecondaryAction, ground), ground).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.onSelected, c.selected)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the edges of controls visible", () => {
    for (const ground of [c.canvas, c.surface]) expect(contrast(c.borderControl, ground), ground).toBeGreaterThanOrEqual(3);
  });
});

it("switches every colour with the theme", () => {
  setUIColorScheme("light");
  expect([UI.canvas, UI.bg, UI.action]).toEqual([PALETTES.light.canvas, PALETTES.light.canvas, PALETTES.light.action]);
  setUIColorScheme("dark");
  expect([UI.canvas, UI.bg, UI.action]).toEqual([PALETTES.dark.canvas, PALETTES.dark.canvas, PALETTES.dark.action]);
});

describe("cut corners", () => {
  it("cuts the corners asked for and rounds the others", () => {
    const path = cutBoxPath(100, 40, 14, ["tl", "br"]);
    expect(path.startsWith("M14 0")).toBe(true);
    expect(path.match(/Q/g)).toHaveLength(2);
    expect(path).toContain("L86 40");
  });

  it("never lets a cut reach past the middle of a small box", () => {
    expect(cutBoxPath(20, 10, 14, ["tl", "br"])).toContain("M5 0");
    expect(cutBoxPath(0, 0, 14, ["tl"])).not.toContain("NaN");
  });
});

describe("times and typed numbers", () => {
  it("writes times the way a clock shows them and the way they are said", () => {
    expect([0, 5_000, 65_999, 3_729_000, -10].map(clockText)).toEqual(["0:00", "0:05", "1:05", "1:02:09", "0:00"]);
    expect([0, 1_000, 60_000, 125_000].map(spokenTime)).toEqual(["0 seconds", "1 second", "1 minute", "2 minutes 5 seconds"]);
  });

  it("counts and lists things in words", () => {
    expect([counted(0, "workout"), counted(1, "workout"), counted(2, "entry", "entries")]).toEqual(["0 workouts", "1 workout", "2 entries"]);
    expect([listed([]), listed(["a plan"]), listed([false, "a", "b"]), listed(["a", "b", "c"])]).toEqual(["", "a plan", "a and b", "a, b and c"]);
  });

  it("reads commas and points, and refuses what is not a number", () => {
    expect([parseEntry("12,5", 2), parseEntry(" 12.5 ", 2), parseEntry("7.126", 2), parseEntry("8.6", 0), parseEntry(".5", 1)]).toEqual([12.5, 12.5, 7.13, 9, 0.5]);
    for (const text of ["", ".", "-3", "1e5", "ten", "1.2.3"]) expect(parseEntry(text, 2), text).toBeNull();
  });
});
