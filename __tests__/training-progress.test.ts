import { describe, expect, it, vi } from "vitest";

vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));

import type { PastWorkout } from "@/lib/training/history";
import { weeklyTotals } from "@/lib/training/progress";

const on = (localDate: string, durationMinutes = 30) => ({ localDate, durationMinutes }) as PastWorkout;
const thursday = new Date(2026, 11, 24, 23, 30);

describe("weekly totals", () => {
  it("ends with this week and keeps the empty weeks", () => {
    const weeks = weeklyTotals([on("2026-12-24", 45), on("2026-12-21"), on("2026-12-20"), on("2026-11-30")], thursday, 4);
    expect(weeks).toEqual([
      { start: "2026-11-30", workouts: 1, minutes: 30 },
      { start: "2026-12-07", workouts: 0, minutes: 0 },
      { start: "2026-12-14", workouts: 1, minutes: 30 },
      { start: "2026-12-21", workouts: 2, minutes: 75 },
    ]);
  });

  it("leaves out what is older than the first week", () => {
    expect(weeklyTotals([on("2026-10-01")], thursday).every((week) => week.workouts === 0)).toBe(true);
  });

  it("starts each week on a Monday across the clock changes", () => {
    const starts = weeklyTotals([], new Date(2026, 10, 1, 12), 3).map((week) => week.start);
    expect(starts).toEqual(["2026-10-12", "2026-10-19", "2026-10-26"]);
  });
});
