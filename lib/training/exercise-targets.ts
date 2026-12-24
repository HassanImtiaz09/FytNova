/** Exercises that are held for time or counted per side, whatever the plan's goal. */
import { exerciseIdFor } from "./exercise-identity";
import { parseTarget, type RepTarget } from "./plan-parser";

interface FixedTarget {
  /** As a plan would write it: "30s", "10". */
  reps: string;
  notes?: string;
}

const FIXED: Record<string, FixedTarget> = {
  Plank: { reps: "30s" },
  "Side Plank": { reps: "20s", notes: "Each side" },
  "Mountain Climber": { reps: "30s" },
  "Jumping Jack": { reps: "30s" },
  "Jump Rope": { reps: "60s" },
  "Battle Rope": { reps: "20s" },
  Sprint: { reps: "20s" },
  "Dead Bug": { reps: "10", notes: "Each side" },
  "Bicycle Crunch": { reps: "12", notes: "Each side" },
};

const byId = new Map(Object.entries(FIXED).map(([name, target]) => [exerciseIdFor(name), target]));

export const fixedTarget = (name: string): FixedTarget | null => byId.get(exerciseIdFor(name)) ?? null;

/** The reps text a swapped-in exercise needs, or null when the old target still makes sense for it. */
export function repsAfterSwap(before: RepTarget, name: string): string | null {
  const fixed = fixedTarget(name);
  if (fixed) return fixed.reps;
  return before.kind === "time" ? "10-12" : null;
}

export function targetAfterSwap(before: RepTarget, name: string): RepTarget {
  const reps = repsAfterSwap(before, name);
  return reps === null ? before : parseTarget(reps);
}
