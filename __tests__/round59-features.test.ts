/**
 * Round 59 Tests — Feature Flag Verification for Video Player Refactor
 *
 * Tests verify the state of the codebase after a partial refactor of the exercise
 * demo/GIF player. Some components have been updated to a new video-based system,
 * while others remain on the legacy GIF-based system.
 */

import { describe, it, expect, beforeAll } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { getExerciseDemo } from "@/lib/exercise-demos";
import { getExerciseVideoUrl, EXERCISE_GIFS } from "@/lib/exercise-gif-registry";
import { resolveGifAssetOrNull } from "@/lib/gif-resolver";

const projectRoot = path.resolve(__dirname, "..");

function readFile(filePath: string): string {
  return fs.readFileSync(path.join(projectRoot, filePath), "utf-8");
}

describe("Feature: Video Player Refactor Verification", () => {
  describe("Data Models and Services", () => {
    it("getExerciseDemo() returns correct shape (no videoUrl)", () => {
      const demo = getExerciseDemo("barbell-bench-press");
      expect(demo).toBeDefined();
      expect(demo).toHaveProperty("cue");
      expect(demo).toHaveProperty("gifAsset");
      expect(demo).toHaveProperty("gifUrl");
      expect(demo).not.toHaveProperty("videoUrl");
    });

    it("exercise-demos.ts does not contain musclewiki or videoUrl references", () => {
      const src = readFile("lib/exercise-demos.ts");
      expect(src).not.toContain("musclewiki");
      expect(src).not.toContain("MuscleWiki");
      expect(src).not.toContain("videoUrl");
      expect(src).toContain("gifAsset");
    });

    it("exercise-gif-registry.ts has 149+ musclewiki videos", () => {
      const src = readFile("lib/exercise-gif-registry.ts");
      const match = src.match(/mw\(/g);
      const count = match ? match.length : 0;
      // 149 exercise entries + 1 function definition = 150 matches
      expect(count).toBeGreaterThanOrEqual(149);
    });

    it("getExerciseVideoUrl() returns correct MuscleWiki URL", () => {
      // Registry key is lowercase "male-barbell-bench-press-front"
      // but the mw() value maps to "male-Barbell-barbell-bench-press-front.mp4"
      const key = "male-barbell-bench-press-front";
      const url = getExerciseVideoUrl(key, "front");
      expect(url).toContain("musclewiki.com");
      expect(url).toContain("bench-press-front.mp4");
    });

    it("gif-resolver.ts returns URL for string inputs in resolveGifAssetOrNull", () => {
      // resolveGifAssetOrNull looks up keys in EXERCISE_GIFS registry
      const key = "male-dumbbell-chest-fly-front";
      const result = resolveGifAssetOrNull(key);
      expect(result).toBeTruthy();
      expect(typeof result).toBe("string");
    });
  });

});
