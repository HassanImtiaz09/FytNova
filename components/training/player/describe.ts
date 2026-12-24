import type { SessionExercise, SetRecord, WeightUnit } from "@/lib/training/session";
import { clockText } from "@/components/ds/format";

type Values = Pick<SetRecord, "weight" | "reps" | "seconds">;

/** Held or run for time, rather than counted. */
export const isTimed = (exercise: SessionExercise): boolean => exercise.target.kind === "time";

/** "20 kg × 10", "12 reps", "0:30". Null when nothing was entered. */
export function describeSet({ weight, reps, seconds }: Values, unit: WeightUnit): string | null {
  const load = weight ? `${weight} ${unit}` : null;
  const work = seconds !== null ? clockText(seconds * 1000) : reps !== null ? (load ? `${reps}` : `${reps} ${reps === 1 ? "rep" : "reps"}`) : null;
  return load && work ? `${load} × ${work}` : (load ?? work);
}

export const setNumber = (exercise: SessionExercise, set: SetRecord): number => exercise.sets.indexOf(set) + 1;

export const loggedCount = (exercise: SessionExercise): number => exercise.sets.filter((set) => set.status === "logged").length;

/** The set logged most recently, across the whole workout. */
export function lastLogged(exercises: SessionExercise[]): { exercise: SessionExercise; set: SetRecord } | null {
  let last: { exercise: SessionExercise; set: SetRecord } | null = null;
  for (const exercise of exercises)
    for (const set of exercise.sets) if (set.loggedAt !== null && set.loggedAt >= (last?.set.loggedAt ?? 0)) last = { exercise, set };
  return last;
}
