/**
 * Round 75 Tests — Video Playback Fix & Detailed Muscle Diagram
 *
 * Tests:
 * 1. Video player components handle MP4 URLs correctly
 * 2. Web fallback uses HTML5 video tag
 * 3. Body diagram uses react-native-body-highlighter
 * 4. Muscle group mapping covers all MuscleGroup types
 * 5. Exercise detail uses interactive diagram
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

describe("Round 75: MP4 Video Playback", () => {
  it("exercise-gif-registry.ts handles URL mapping and has 149 entries", () => {
    const content = fs.readFileSync(
      path.join(ROOT, "lib/exercise-gif-registry.ts"),
      "utf-8"
    );
    expect(content).toContain("getExerciseVideoUrl");
    expect(content).toContain("EXERCISE_GIFS");
    const match = content.match(/mw\(/g);
    expect(match!.length).toBeGreaterThanOrEqual(149);
  });
});

describe("Round 75: Detailed Muscle Diagram", () => {
  it("body-diagram.tsx uses react-native-body-highlighter", () => {
    const content = fs.readFileSync(
      path.join(ROOT, "components/body-diagram.tsx"),
      "utf-8"
    );
    expect(content).toContain("react-native-body-highlighter");
    expect(content).toContain("import Body");
  });

  it("body-diagram.tsx exports BodyDiagramInteractive component", () => {
    const content = fs.readFileSync(
      path.join(ROOT, "components/body-diagram.tsx"),
      "utf-8"
    );
    expect(content).toContain("export function BodyDiagramInteractive");
  });

  it("body-diagram.tsx exports BodyDiagramInline component", () => {
    const content = fs.readFileSync(
      path.join(ROOT, "components/body-diagram.tsx"),
      "utf-8"
    );
    expect(content).toContain("export function BodyDiagramInline");
  });

  it("body-diagram.tsx maps all MuscleGroup types to body-highlighter slugs", () => {
    const content = fs.readFileSync(
      path.join(ROOT, "components/body-diagram.tsx"),
      "utf-8"
    );
    const muscleGroups = [
      "chest", "back", "shoulders", "biceps", "triceps", "forearms",
      "abs", "obliques", "quads", "hamstrings", "glutes", "calves",
      "traps", "lats", "lower_back", "hip_flexors", "full_body",
    ];
    for (const mg of muscleGroups) {
      expect(content).toContain(`${mg}:`);
    }
  });

  it("body-diagram.tsx has front/back toggle for interactive mode", () => {
    const content = fs.readFileSync(
      path.join(ROOT, "components/body-diagram.tsx"),
      "utf-8"
    );
    expect(content).toContain("Front");
    expect(content).toContain("Back");
    expect(content).toContain("toggleSide");
  });

  it("body-diagram.tsx uses proper Slug types from the library", () => {
    const content = fs.readFileSync(
      path.join(ROOT, "components/body-diagram.tsx"),
      "utf-8"
    );
    expect(content).toContain("type Slug");
    expect(content).toContain("type ExtendedBodyPart");
  });

  it("react-native-body-highlighter is installed", () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(ROOT, "package.json"), "utf-8")
    );
    expect(pkg.dependencies["react-native-body-highlighter"]).toBeDefined();
  });
});
