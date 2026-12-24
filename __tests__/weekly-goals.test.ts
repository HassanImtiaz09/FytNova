import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));

import { calculateWeeklyProgress, measuredThisWeek, workoutsThisWeek } from "@/lib/goal-tracking";
import type { PastWorkout } from "@/lib/training/history";
import type { DailyWearableEntry } from "@/lib/wearable-context";

const day = (date: string, steps: number, activeCalories: number) => ({ date, stats: { steps, activeCalories } }) as DailyWearableEntry;

describe("the week's goals", () => {
  beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 11, 24, 0, 30) })); // A Thursday, just after midnight.
  afterEach(() => void vi.useRealTimers());

  it("averages what was measured since Monday", () => {
    expect(measuredThisWeek([day("2026-12-20", 90_000, 9_000), day("2026-12-21", 4_000, 100), day("2026-12-23", 8_000, 300)])).toEqual({ steps: 6_000, calories: 200 });
  });

  it("knows nothing was measured, instead of counting it as zero", () => {
    expect(measuredThisWeek([])).toBeNull();
    expect(measuredThisWeek([day("2026-12-20", 5_000, 200)])).toBeNull();
  });

  it("counts the workouts that belong to this week", () => {
    const on = (localDate: string) => ({ localDate }) as PastWorkout;
    expect(workoutsThisWeek([on("2026-12-20"), on("2026-12-21"), on("2026-12-21"), on("2026-12-24")])).toBe(3);
  });

  it("runs from Monday to Sunday on this phone's calendar", () => {
    const week = calculateWeeklyProgress({ stepsTarget: 8_000, caloriesTarget: 400, workoutsTarget: 3 }, { avgDailySteps: 6_000, avgDailyCalories: 200, workoutsThisWeek: 4 });
    expect(week).toMatchObject({ weekStart: "2026-12-21", weekEnd: "2026-12-27", daysElapsed: 4, daysRemaining: 3 });
    expect([week.steps.percentage, week.calories.percentage, week.workouts.percentage]).toEqual([75, 50, 100]);
  });
});
