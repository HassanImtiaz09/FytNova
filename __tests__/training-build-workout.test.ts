import { describe, expect, it, vi } from "vitest";

vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));

import { describeSet } from "@/components/training/player/describe";
import { addExercise, toWorkoutDay } from "@/lib/training/build-workout";
import { listMuscles, musclesFor } from "@/lib/training/muscles";
import { normalizeSession } from "@/lib/training/plan-parser";
import { splitSchedule } from "@/lib/training/plan-store";

describe("a workout someone puts together", () => {
  it("opens in the player with the sets, amounts and rest they chose", () => {
    const day = toWorkoutDay("  Hotel room ", [{ ...addExercise("Bench Press"), sets: 4, amount: 8, restSeconds: 90 }, addExercise("Plank")]);
    const session = normalizeSession(day)!;
    expect(session.title).toBe("Hotel room");
    expect(session.exercises.map(({ name, setCount, target, restSeconds }) => ({ name, setCount, target, restSeconds }))).toEqual([
      { name: "Bench Press", setCount: 4, target: { kind: "reps", min: 8, max: 8 }, restSeconds: 90 },
      { name: "Plank", setCount: 3, target: { kind: "time", minSeconds: 30, maxSeconds: 30 }, restSeconds: 45 },
    ]);
  });

  it("is kept apart from the weekly plan", () => {
    expect(splitSchedule([toWorkoutDay("", [addExercise("Plank")])])).toMatchObject({ days: [], custom: [{ day: "My workout" }] });
  });

  it("says when an exercise is done on each side", () => {
    expect(addExercise("Side Plank")).toMatchObject({ timed: true, amount: 20, notes: "Each side" });
  });
});

describe("set descriptions", () => {
  it("say what was done, and nothing that was not entered", () => {
    expect(describeSet({ weight: 20, reps: 10, seconds: null }, "kg")).toBe("20 kg × 10");
    expect(describeSet({ weight: null, reps: 1, seconds: null }, "kg")).toBe("1 rep");
    expect(describeSet({ weight: null, reps: null, seconds: 30 }, "kg")).toBe("0:30");
    expect(describeSet({ weight: 20, reps: null, seconds: null }, "lb")).toBe("20 lb");
    expect(describeSet({ weight: null, reps: null, seconds: null }, "kg")).toBeNull();
  });
});

describe("muscles", () => {
  it("lists each once, and never guesses for an exercise it does not know", () => {
    const { primary, secondary } = musclesFor(["Bench Press", "Bench Press", "Underwater Basket Press"]);
    expect(primary).toEqual([...new Set(primary)]);
    expect(primary).toContain("chest");
    expect(secondary.some((muscle) => primary.includes(muscle))).toBe(false);
    expect(musclesFor(["Underwater Basket Press"])).toEqual({ primary: [], secondary: [] });
  });

  it("reads as a sentence", () => {
    expect(listMuscles(["chest"])).toBe("Chest");
    expect(listMuscles(["chest", "triceps", "shoulders"])).toBe("Chest, Triceps and Shoulders");
  });
});
