/**
 * Round 72 Tests — Exercise Alternatives & Favorites in Fullscreen GIF Player
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function readFile(filePath: string): string {
  return fs.readFileSync(path.join(ROOT, filePath), "utf-8");
}

describe("Favorites Context", () => {
  const src = readFile("lib/favorites-context.tsx");

  it("exports FavoritesProvider", () => {
    expect(src).toContain("export function FavoritesProvider");
  });

  it("exports useFavorites hook", () => {
    expect(src).toContain("export function useFavorites");
  });

  it("persists to AsyncStorage", () => {
    expect(src).toContain("AsyncStorage.setItem");
    expect(src).toContain("AsyncStorage.getItem");
  });

  it("provides toggleFavorite function", () => {
    expect(src).toContain("toggleFavorite");
  });

  it("provides isFavorite function", () => {
    expect(src).toContain("isFavorite");
  });

  it("provides haptic feedback on toggle", () => {
    expect(src).toContain("Haptics.impactAsync");
    expect(src).toContain("Haptics.notificationAsync");
  });
});
