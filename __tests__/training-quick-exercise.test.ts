import { describe, expect, it } from "vitest";
import { getAllExercises } from "../lib/exercise-data";
import type { PastWorkout } from "../lib/training/history";
import { pickExercise, quickSession, suitsPlace } from "../lib/training/quick-exercise";

const pastWorkout = (names: string[], daysAgo: number): PastWorkout => ({
  id: `w${daysAgo}`,
  source: "player",
  title: "Workout",
  dayName: "Monday",
  completedAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
  localDate: "2026-12-20",
  durationMinutes: 30,
  unit: "kg",
  exercises: names.map((name) => ({ exerciseId: name, name, sets: null })),
  activity: null,
  inAccount: false,
});

describe("one exercise", () => {
  it("only suggests what the person has the equipment for", () => {
    const names = (place: "none" | "dumbbells") => getAllExercises().filter((ex) => suitsPlace(ex, place)).map((ex) => ex.name);
    expect(names("none")).toContain("Push Up");
    expect(names("none")).not.toContain("Pull Up");
    expect(names("none")).not.toContain("Goblet Squat");
    expect(names("dumbbells")).toEqual(expect.arrayContaining(["Push Up", "Goblet Squat"]));
    expect(names("dumbbells")).not.toContain("Dumbbell Fly");
    expect(names("dumbbells")).not.toContain("Lat Pulldown");
  });

  it("never picks an advanced exercise, and runs out instead of repeating", () => {
    const seen: string[] = [];
    for (let pick = pickExercise([], "gym", "high", seen); pick; pick = pickExercise([], "gym", "high", seen)) {
      expect(pick.difficulty).not.toBe("advanced");
      expect(seen).not.toContain(pick.name);
      seen.push(pick.name);
    }
    expect(seen.length).toBeGreaterThan(50);
  });

  it("says when the muscle was trained recently", () => {
    const only = getAllExercises().filter((ex) => suitsPlace(ex, "none") && ex.name !== "Push Up").map((ex) => ex.name);
    expect(pickExercise([], "none", "normal", only)!.reason).toBe("You haven't trained your chest in the last few days.");
    expect(pickExercise([pastWorkout(["Bench Press"], 1)], "none", "normal", only)!.reason).toBe("You trained your chest recently, so take this one easy.");
  });

  it("asks for time from a held exercise and reps from a counted one", () => {
    const pick = (name: string) => pickExercise([], "gym", "normal", getAllExercises().filter((ex) => ex.name !== name).map((ex) => ex.name))!;
    expect(quickSession(pick("Plank"))!.exercises[0]).toMatchObject({ setCount: 3, target: { kind: "time", minSeconds: 30 } });
    expect(quickSession(pick("Push Up"))).toMatchObject({ title: "Push Up", exercises: [{ setCount: 3, target: { kind: "reps", min: 10, max: 10 } }] });
  });
});
