import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => storage.get(key) ?? null,
    setItem: async (key: string, value: string) => void storage.set(key, value),
    removeItem: async (key: string) => void storage.delete(key),
    getAllKeys: async () => [...storage.keys()],
    multiGet: async (keys: string[]) => keys.map((key) => [key, storage.get(key) ?? null]),
  },
}));

import { afterWorkout, toOlderLogs } from "@/lib/training/after-workout";
import type { CompletedWorkout } from "@/lib/training/session";

const bench = (weight: number | null, unit: "kg" | "lb" = "kg") =>
  ({
    unit,
    exercises: [
      { exerciseId: "bench-press", name: "Bench Press", plannedSets: 3, sets: [{ weight, reps: 8, seconds: null }, { weight, reps: 6, seconds: null }] },
      { exerciseId: "plank", name: "Plank", plannedSets: 1, sets: [{ weight: null, reps: null, seconds: 30 }] },
    ],
  }) as unknown as CompletedWorkout;

beforeEach(() => storage.clear());

describe("after a workout", () => {
  it("passes on only logged sets, in kilograms, and marks the rest as not done", () => {
    const [press, ...others] = toOlderLogs(bench(100, "lb"));
    expect(others).toEqual([]); // A held exercise has no reps to compare.
    expect(press.logs.map((log) => log.completed)).toEqual([true, true, false]);
    expect(Number(press.logs[0].weight)).toBeCloseTo(45.4, 0);
  });

  it("does not call the first time ever a record", async () => {
    expect((await afterWorkout(bench(60))).records).toEqual([]);
    expect((await afterWorkout(bench(70))).records).toMatchObject([{ exercise: "Bench Press", weightKg: 70 }]);
    expect((await afterWorkout(bench(65))).records).toEqual([]);
  });

  it("never celebrates a weight nobody entered", async () => {
    await afterWorkout(bench(null));
    expect((await afterWorkout(bench(null))).records).toEqual([]);
  });
});
