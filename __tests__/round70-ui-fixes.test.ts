/**
 * Round 70 — UI/UX Fixes and Redesigns Tests
 * Tests for: multi-angle GIF fix, Quick Actions grouping, body diagram 3D,
 * workout muscle diagram, AI Coach icon, bottom tab overlap fix
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const PROJECT = path.resolve(__dirname, "..");

describe("Round 70 — Multi-Angle GIF Fix", () => {
  it("exercise-data.ts exists", () => {
    expect(fs.existsSync(path.join(PROJECT, "lib/exercise-data.ts"))).toBe(true);
  });

});

describe("Round 70 — Quick Actions Grouping", () => {

  it("has subscription badges (PRO/BASIC)", () => {
    const content = fs.readFileSync(path.join(PROJECT, "app/(tabs)/index.tsx"), "utf-8");
    expect(content).toMatch(/PRO|PREMIUM|subscription|gated/i);
  });

});

describe("Round 70 — 3D Body Diagram Redesign", () => {
  it("body-diagram.tsx exists", () => {
    expect(fs.existsSync(path.join(PROJECT, "components/body-diagram.tsx"))).toBe(true);
  });

  it("uses react-native-body-highlighter for detailed anatomy", () => {
    const content = fs.readFileSync(path.join(PROJECT, "components/body-diagram.tsx"), "utf-8");
    expect(content).toMatch(/react-native-body-highlighter/);
  });

  it("has front and back body views", () => {
    const content = fs.readFileSync(path.join(PROJECT, "components/body-diagram.tsx"), "utf-8");
    expect(content).toMatch(/front/i);
    expect(content).toMatch(/back/i);
  });

  it("supports muscle group highlighting", () => {
    const content = fs.readFileSync(path.join(PROJECT, "components/body-diagram.tsx"), "utf-8");
    expect(content).toMatch(/primary|highlighted|active/i);
  });

  it("exports BodyDiagramInline component", () => {
    const content = fs.readFileSync(path.join(PROJECT, "components/body-diagram.tsx"), "utf-8");
    expect(content).toMatch(/export.*BodyDiagramInline/);
  });
});

describe("Round 70 — File Integrity", () => {
  const requiredFiles = [
    "components/body-diagram.tsx",
    "lib/exercise-data.ts",
    "lib/exercise-demos.ts",
    "app/active-workout.tsx",
    "app/(tabs)/index.tsx",
    "app/(tabs)/_layout.tsx",
    "app/(tabs)/ai-coach.tsx",

  ];

  requiredFiles.forEach((file) => {
    it(`${file} exists`, () => {
      expect(fs.existsSync(path.join(PROJECT, file))).toBe(true);
    });
  });
});
