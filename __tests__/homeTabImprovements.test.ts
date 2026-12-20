/**
 * Tests for Home Tab Improvements:
 * 1. Today's Workout uses local plan as fallback
 * 2. Muscle Balance uses BodyDiagramInteractive
 * 3. Sections behind a collapsible "More" toggle
 *
 * Updated: Round 95 — aligned with current index.tsx after major refactors.
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const homeTabPath = path.join(__dirname, "..", "app", "(tabs)", "index.tsx");
const homeTabSource = fs.readFileSync(homeTabPath, "utf-8");

describe("Home Tab - Today's Workout fix", () => {
  it("should have localWorkoutPlan state variable", () => {
    expect(homeTabSource).toContain("const [localWorkoutPlan, setLocalWorkoutPlan] = useState");
  });

  it("should use localWorkoutPlan as fallback for workout display", () => {
    expect(homeTabSource).toContain("workoutPlan ?? localWorkoutPlan");
  });

  it("should set localWorkoutPlan from AsyncStorage cached plan", () => {
    expect(homeTabSource).toContain("setLocalWorkoutPlan(local)");
  });

  it("should check schedule[0] from the plan", () => {
    expect(homeTabSource).toContain("schedule[0]");
  });

  it("should only show 'Loading your plan' when isPlanGenerating, not when hasLocalWorkoutPlan", () => {
    expect(homeTabSource).not.toContain(") : (hasLocalWorkoutPlan || isPlanGenerating) ? (");
    expect(homeTabSource).toContain("isPlanGenerating");
  });
});

describe("Home Tab - focused layout", () => {
  it("should not use legacy BodyHeatmap", () => {
    expect(homeTabSource).not.toContain("BodyHeatmap");
  });

  it("should group content under Today and Fuel headings", () => {
    expect(homeTabSource).toContain('<SectionHeader title="Today"');
    expect(homeTabSource).toContain('title="Fuel"');
  });

  it("should not hide sections behind a 'More' toggle", () => {
    expect(homeTabSource).not.toContain("showMore");
  });
});
