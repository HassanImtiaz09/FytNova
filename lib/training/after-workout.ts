/**
 * What follows a finished workout: personal records, next-time suggestions,
 * and counters. Runs once, after the workout itself is safely saved,
 * and only looks at sets that were really logged.
 */
import { incrementCounter } from "@/lib/achievements";
import { recordWorkoutCompleted } from "@/lib/feature-discovery";
import { getExercisePR, logWorkoutPRs } from "@/lib/personal-records";
import { checkProgressionForExercises, type ProgressionSuggestion } from "@/lib/workout-progression";
import { awardXP } from "@/lib/xp-engine";
import { convertWeight, type CompletedWorkout } from "./session";

export interface WorkoutOutcome {
  /** Exercises where a weight or estimated best was beaten. A first ever entry is not a record. */
  records: { exercise: string; weightKg: number; reps: number }[];
  suggestions: ProgressionSuggestion[];
}

/** The shape the older record and progression code reads: kilograms, as text. */
export function toOlderLogs(workout: CompletedWorkout) {
  return workout.exercises
    .map((ex) => ({
      name: ex.name,
      logs: [
        ...ex.sets
          .filter((s) => s.reps !== null)
          .map((s) => ({ weight: String(convertWeight(s.weight, workout.unit, "kg") ?? ""), reps: String(s.reps), completed: true })),
        ...Array.from({ length: Math.max(0, ex.plannedSets - ex.sets.length) }, () => ({ weight: "", reps: "", completed: false })),
      ],
    }))
    .filter((ex) => ex.logs.some((log) => log.completed));
}

export async function afterWorkout(workout: CompletedWorkout): Promise<WorkoutOutcome> {
  const logs = toOlderLogs(workout);
  const seenBefore = new Set<string>();
  for (const { name } of logs) if (await getExercisePR(name).catch(() => null)) seenBefore.add(name);
  const [records, suggestions] = await Promise.all([
    logWorkoutPRs(logs).catch(() => []),
    checkProgressionForExercises(logs).catch(() => []),
    recordWorkoutCompleted().catch(() => {}),
    awardXP("workout_completed").catch(() => {}),
    incrementCounter("workouts_completed").catch(() => {}),
  ]);
  return {
    records: records
      .filter((r) => r.isNewPR && seenBefore.has(r.exercise) && r.entry.weight > 0)
      .map((r) => ({ exercise: r.exercise, weightKg: r.entry.weight, reps: r.entry.reps })),
    suggestions,
  };
}
