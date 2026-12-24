import { describe, it, expect, beforeEach } from "vitest";
import { setUIColorScheme, getUIColorScheme, UI, SF, C } from "../constants/ui-colors";

describe("Reactive UI Colors", () => {
  beforeEach(() => {
    // Reset to dark mode before each test
    setUIColorScheme("dark");
  });

  it("should default to dark scheme", () => {
    expect(getUIColorScheme()).toBe("dark");
  });

  it("SF should be an alias for UI", () => {
    setUIColorScheme("dark");
    expect(SF.bg).toBe(UI.bg);
    expect(SF.fg).toBe(UI.fg);
    expect(SF.gold).toBe(UI.gold);

    setUIColorScheme("light");
    expect(SF.bg).toBe(UI.bg);
    expect(SF.fg).toBe(UI.fg);
  });

  it("C should be an alias for UI", () => {
    setUIColorScheme("dark");
    expect(C.bg).toBe(UI.bg);
    expect(C.fg).toBe(UI.fg);

    setUIColorScheme("light");
    expect(C.bg).toBe(UI.bg);
  });

  it("should have all expected color keys in dark mode", () => {
    setUIColorScheme("dark");
    const keys = Object.keys(UI);
    expect(keys).toContain("bg");
    expect(keys).toContain("fg");
    expect(keys).toContain("surface");
    expect(keys).toContain("gold");
    expect(keys).toContain("muted");
    expect(keys).toContain("border");
    expect(keys).toContain("primary");
    expect(keys).toContain("success");
    expect(keys).toContain("red");
    expect(keys).toContain("macroProtein");
    expect(keys).toContain("macroCarbs");
    expect(keys).toContain("macroFat");
  });

  it("should have all expected color keys in light mode", () => {
    setUIColorScheme("light");
    const keys = Object.keys(UI);
    expect(keys).toContain("bg");
    expect(keys).toContain("fg");
    expect(keys).toContain("surface");
    expect(keys).toContain("gold");
    expect(keys).toContain("muted");
    expect(keys).toContain("border");
    expect(keys).toContain("primary");
    expect(keys).toContain("success");
    expect(keys).toContain("red");
  });

  it("dark mode colors should have proper contrast (bg is dark, fg is light)", () => {
    setUIColorScheme("dark");
    // Dark bg should start with #0
    expect(UI.bg).toMatch(/^#0/);
    // Light fg should start with #E or #F
    expect(UI.fg).toMatch(/^#[E-F]/);
  });

});

describe("Rest Timer Haptic Enhancement", () => {
  it("should have rest timer settings with default durations", async () => {
    const { loadRestTimerSettings, DEFAULT_REST_TIMERS } = await import("../lib/rest-timer-settings");
    const settings = await loadRestTimerSettings();
    expect(settings).toBeDefined();
    expect(settings.compound).toBe(DEFAULT_REST_TIMERS.compound);
  });
});
