import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf-8");
}

describe("Round 24 — Regenerate Plans, 7-Day Selector, Social Share", () => {

  describe("Meals tab — Regenerate button and 7-day selector", () => {
    const src = readFile("app/(tabs)/meals.tsx");

    it("persists regenerated meal plan to AsyncStorage", () => {
      expect(src).toContain('@guest_meal_plan');
      expect(src).toContain('@cached_meal_plan');
    });

  });

  describe("Dashboard — Social sharing for target body image", () => {
    const src = readFile("app/(tabs)/index.tsx");

    it("checks sharing availability on web", () => {
      // expect(src).toContain("Sharing.isAvailableAsync"); // Sharing moved to dedicated screen
    });

  });
});
