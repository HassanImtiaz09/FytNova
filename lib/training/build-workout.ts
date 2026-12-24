/** A workout someone puts together from exercises they choose. */
import { fixedTarget } from "./exercise-targets";
import { parseTarget } from "./plan-parser";
import type { RawDay } from "./plan-store";

export interface BuiltExercise {
  name: string;
  sets: number;
  /** Reps, or seconds when the exercise is held or done for time. */
  amount: number;
  timed: boolean;
  restSeconds: number;
  notes?: string;
}

export function addExercise(name: string): BuiltExercise {
  const fixed = fixedTarget(name);
  const target = parseTarget(fixed?.reps ?? "10");
  const timed = target.kind === "time";
  return {
    name,
    sets: 3,
    amount: target.kind === "time" ? target.minSeconds : target.kind === "reps" ? target.min : 10,
    timed,
    restSeconds: timed ? 45 : 60,
    ...(fixed?.notes ? { notes: fixed.notes } : null),
  };
}

/** The workout as the plan store keeps it. */
export const toWorkoutDay = (title: string, exercises: BuiltExercise[]): RawDay => ({
  day: title.trim() || "My workout",
  isRest: false,
  exercises: exercises.map(({ name, sets, amount, timed, restSeconds, notes }) => ({
    name,
    sets,
    reps: timed ? `${amount}s` : String(amount),
    rest: `${restSeconds}s`,
    notes: notes ?? "",
  })),
});
