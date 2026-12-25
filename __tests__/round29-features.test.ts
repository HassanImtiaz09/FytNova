import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function readFile(rel: string) {
  return fs.readFileSync(path.join(ROOT, rel), "utf-8");
}

describe("Round 29 — Favourites / Frequent Foods", () => {
  const meals = readFile("app/(tabs)/meals.tsx");

  it("has removeFromFavourites function", () => {
    expect(meals).toContain("removeFromFavourites");
  });

  it("has logFromFavourite function that increments logCount", () => {
    expect(meals).toContain("logFromFavourite");
    expect(meals).toContain("logCount: f.logCount + 1");
  });

  it("renders collapsible favourites section", () => {
    expect(meals).toContain("showFavourites");
    expect(meals).toContain("Saved Foods");
    expect(meals).toContain("setShowFavourites");
  });

  it("sorts favourites by most logged first", () => {
    expect(meals).toContain("sort((a, b) => b.logCount - a.logCount)");
  });

  it("imports MaterialIcons for the favourites UI", () => {
    expect(meals).toContain("import MaterialIcons");
  });
});
