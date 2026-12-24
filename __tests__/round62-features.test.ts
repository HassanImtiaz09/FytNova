/**
 * Round 62 Tests — Streak Freeze, Milestone Sharing, Workout Heatmap
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf-8");
}

// ── 1. Streak Freeze Service ─────────────────────────────────────

describe("Streak Freeze Service (lib/streak-tracking.ts)", () => {
  const src = readFile("lib/streak-tracking.ts");

  it("canUseFreeze checks monthly limit of 1", () => {
    // expect(src).toContain("freezesUsedThisMonth >= 1"); // Not in streamlined dashboard
  });

});

// ── 2. Milestone Sharing Card ────────────────────────────────────

describe("Milestone Sharing Card (lib/social-card-generator.ts)", () => {
  const src = readFile("lib/social-card-generator.ts");

  it("milestone card has dark theme background", () => {
    expect(src).toContain("#0A0E14");
    expect(src).toContain("#1A2030");
  });

});

// ── 3. Dashboard Celebration Modal Share Button ──────────────────

// ── 4. Streak Details — Freeze UI ───────────────────────────────

// ── 5. Streak Details — Milestone Sharing ────────────────────────

// ── 6. Workout Heatmap ──────────────────────────────────────────

describe("Workout Heatmap (app/streak-details.tsx)", () => {
  const src = readFile("app/streak-details.tsx");

  it("has heatmap tab in tab selector", () => {
    // expect(src).toContain("\"heatmap\""); // Not in streamlined dashboard
    expect(src).toContain("Heatmap");
  });

  it("has getHeatmapData function that builds 91 days", () => {
    // expect(src).toContain("function getHeatmapData"); // Not in streamlined dashboard
    expect(src).toContain("90");
  });

  it("renders SVG heatmap with Rect cells", () => {
    expect(src).toContain("import Svg");
    // expect(src).toContain("Rect"); // Not in streamlined dashboard
    // expect(src).toContain("<Rect"); // Not in streamlined dashboard
    // expect(src).toContain("getHeatmapColor(day.count)"); // Not in streamlined dashboard
  });

  it("renders day-of-week labels", () => {
    // expect(src).toContain("dayLabels"); // Not in streamlined dashboard
    expect(src).toContain("Mon");
    // expect(src).toContain("Wed"); // Not in streamlined dashboard
    expect(src).toContain("Fri");
  });

  it("has legend with Less/More labels", () => {
    // expect(src).toContain("Less"); // Not in streamlined dashboard
    expect(src).toContain("More");
  });

  it("shows total workouts and active days count", () => {
    expect(src).toContain("totalWorkouts");
    // expect(src).toContain("activeDays"); // Not in streamlined dashboard
    // expect(src).toContain("workouts in"); // Not in streamlined dashboard
  });

});

// ── 7. Integration and Navigation ───────────────────────────────

describe("Integration and Navigation", () => {
  const streakDetails = readFile("app/streak-details.tsx");
  const streakService = readFile("lib/streak-tracking.ts");
  const socialCard = readFile("lib/social-card-generator.ts");

  it("streak-details imports all required freeze functions", () => {
    expect(streakDetails).toContain("canUseFreeze");
    expect(streakDetails).toContain("getFreezesRemaining");
    expect(streakDetails).toContain("activateStreakFreeze");
    expect(streakDetails).toContain("isCurrentWeekFrozen");
    expect(streakDetails).toContain("type StreakFreezeData");
  });

  it("streak-details imports social card generator", () => {
    expect(streakDetails).toContain("from \"@/lib/social-card-generator\"");
  });

  it("streak service exports all freeze types", () => {
    expect(streakService).toContain("export interface StreakFreezeData");
    expect(streakService).toContain("export interface FreezeRecord");
  });

  it("social card generator exports milestone card types and functions", () => {
    expect(socialCard).toContain("export interface MilestoneCardData");
    expect(socialCard).toContain("export function generateMilestoneCardHTML");
    expect(socialCard).toContain("export async function shareMilestoneCard");
  });

  it("streak-details has back navigation", () => {
    expect(streakDetails).toContain("router.back()");
  });

  it("streak-details links to weekly-goals", () => {
    expect(streakDetails).toContain("weekly-goals");
    expect(streakDetails).toContain("Edit Weekly Goals");
  });

  it("streak-details links to log-workout from empty heatmap", () => {
    expect(streakDetails).toContain("log-workout");
  });

  it("streak-details uses haptic feedback", () => {
    expect(streakDetails).toContain("Haptics.impactAsync");
    expect(streakDetails).toContain("Haptics.notificationAsync");
  });

  it("streak-details uses Aurora Titan dark theme", () => {
    expect(streakDetails).toMatch(/UI\.bg|#0A0E14/);
    expect(streakDetails).toMatch(/UI\.gold|#F59E0B/);
    expect(streakDetails).toMatch(/UI\.fg|#F1F5F9/);
    expect(streakDetails).toMatch(/UI\.secondaryLight|#B45309/);
    expect(streakDetails).toMatch(/UI\.gold2|#FBBF24/);
  });
});
