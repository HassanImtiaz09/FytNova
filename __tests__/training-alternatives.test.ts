import { describe, expect, it } from "vitest";
import { getAllExercises } from "@/lib/exercise-data";
import { alternativesFor } from "@/lib/training/alternatives";
import { findCatalogueExercise } from "@/lib/training/exercise-identity";

describe("alternatives", () => {
  it.each(getAllExercises().map((ex) => [ex.name, ex] as const))("%s: each one trains a shared main muscle and none is the exercise itself", (name, exercise) => {
    for (const other of alternativesFor(exercise, 8)) {
      expect(other.name).not.toBe(name);
      expect(other.primaryMuscles.some((muscle) => exercise.primaryMuscles.includes(muscle))).toBe(true);
    }
  });

  it("offers curls for a curl, not battle ropes", () => {
    const names = alternativesFor(findCatalogueExercise("Hammer Curl")!, 8).map((ex) => ex.name);
    expect(names).toContain("Bicep Curl");
    expect(names).not.toContain("Battle Rope");
  });
});

describe("clips", () => {
  /** What a file name says is in the picture, and the words that own up to it. */
  const KIT: [RegExp, RegExp][] = [
    [/kettlebell/i, /kettlebell/i],
    [/dumbbell/i, /dumbbell/i],
    [/barbell|landmine/i, /barbell|landmine/i],
    [/band-/i, /band/i],
    [/trx/i, /strap/i],
    [/medicine/i, /ball/i],
  ];

  it("say so when they use something other than the listed equipment", () => {
    for (const exercise of getAllExercises()) {
      for (const { gifUrl } of exercise.angleViews) {
        const file = gifUrl.split("/").pop()!;
        const shown = KIT.filter(([inFile]) => inFile.test(file));
        const owned = `${exercise.equipment} ${exercise.shownWith ?? ""}`;
        if (shown.length > 0) expect(shown.some(([, word]) => word.test(owned)), `${exercise.name}: ${file}`).toBe(true);
      }
    }
  });

  it("are left out where the only ones we have show another movement", () => {
    for (const name of ["Battle Rope", "Cable Crossover", "Hanging Leg Raise", "Ab Wheel Rollout", "Tricep Extension", "Plank"]) {
      expect(findCatalogueExercise(name)!.angleViews, name).toEqual([]);
    }
  });
});
