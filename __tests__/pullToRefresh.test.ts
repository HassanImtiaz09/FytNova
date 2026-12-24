/**
 * Pull-to-Refresh Tests
 * Verifies that RefreshControl is properly wired up in Fuel. Home, Train and
 * Progress read from the phone and update by themselves.
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const MEALS_TAB = fs.readFileSync(path.join(__dirname, "../app/(tabs)/meals.tsx"), "utf-8");

describe("Pull-to-Refresh: Meals Tab", () => {
  it("imports RefreshControl from react-native", () => {
    expect(MEALS_TAB).toContain("RefreshControl");
  });

  it("declares refreshing state", () => {
    expect(MEALS_TAB).toContain("setRefreshing");
  });

  it("has an onRefresh callback", () => {
    expect(MEALS_TAB).toContain("const onRefresh = useCallback");
  });

  it("attaches RefreshControl to all three sub-tab ScrollViews", () => {
    // Count RefreshControl occurrences — should be at least 3 (Tracker, Meal Plan, Pantry)
    const matches = MEALS_TAB.match(/RefreshControl/g) || [];
    expect(matches.length).toBeGreaterThanOrEqual(4); // import + 3 usages
  });

  it("reloads profile, meal plan, favourites, chart data, and preferences on refresh", () => {
    const onRefreshBlock = MEALS_TAB.slice(MEALS_TAB.indexOf("const onRefresh = useCallback"));
    expect(onRefreshBlock).toContain("@guest_profile");
    expect(onRefreshBlock).toContain("@guest_meal_plan");
    expect(onRefreshBlock).toContain("@favourite_foods");
    expect(onRefreshBlock).toContain("getHistoricalMeals");
    expect(onRefreshBlock).toContain("refreshFromStorage");
    expect(onRefreshBlock).toContain("loadMealPreferences");
  });

  it("uses gold accent color for the refresh spinner", () => {
    expect(MEALS_TAB).toContain("tintColor={UI.gold}");
  });
});
