/** One exercise for a day when a whole session is too much. */
import { getAllExercises, type ExerciseInfo } from "@/lib/exercise-data";
import { parseWorkoutHistory, selectQuickExercise, type QuickPickExercise } from "@/lib/quick-pick-exercise";
import { findCatalogueExercise } from "./exercise-identity";
import { fixedTarget } from "./exercise-targets";
import type { PastWorkout } from "./history";
import { normalizeSession, type PlannedSession } from "./plan-parser";
import type { Energy } from "./plan-store";
import type { Place } from "./starter-plans";

/** Whether an exercise can be done with what the person has. */
export function suitsPlace({ equipment }: Pick<ExerciseInfo, "equipment">, place: Place): boolean {
  if (place === "gym") return true;
  if (/^(bodyweight|open space)/i.test(equipment)) return true;
  return place === "dumbbells" && /dumbbell/i.test(equipment) && !/bench/i.test(equipment);
}

export function pickExercise(past: PastWorkout[], place: Place, energy: Energy, exclude: string[]): QuickPickExercise | null {
  const history = parseWorkoutHistory(
    past.map((workout) => ({
      date: workout.completedAt,
      exercises: workout.exercises.map(({ name }) => ({ name, primaryMuscles: findCatalogueExercise(name)?.primaryMuscles })),
    })),
  );
  const choices = getAllExercises().filter((ex) => ex.difficulty !== "advanced" && suitsPlace(ex, place));
  return selectQuickExercise(choices, history, { energyLevel: energy, excludeExercises: exclude });
}

/** The pick as a session the workout screen can run. */
export function quickSession(pick: QuickPickExercise): PlannedSession | null {
  const fixed = fixedTarget(pick.name);
  return normalizeSession({
    day: "One exercise",
    focus: pick.name,
    exercises: [{ name: pick.name, sets: pick.suggestedSets, reps: fixed?.reps ?? String(pick.suggestedReps), notes: fixed?.notes ?? "" }],
  });
}
