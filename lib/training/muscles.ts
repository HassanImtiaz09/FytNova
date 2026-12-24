import type { MuscleGroup } from "@/components/body-diagram";
import { findCatalogueExercise } from "./exercise-identity";

export interface MuscleTargets {
  primary: MuscleGroup[];
  /** Muscles that help. Never repeats a primary one. */
  secondary: MuscleGroup[];
}

const NAMES: Record<MuscleGroup, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms",
  abs: "Abs",
  obliques: "Obliques",
  quads: "Quads",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  traps: "Traps",
  lats: "Lats",
  lower_back: "Lower back",
  hip_flexors: "Hip flexors",
  full_body: "Whole body",
};

export const muscleName = (muscle: MuscleGroup): string => NAMES[muscle] ?? muscle;

/** "Chest, Triceps and Shoulders" */
export function listMuscles(muscles: MuscleGroup[]): string {
  const names = muscles.map(muscleName);
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** What these exercises train. Exercises we do not know are left out, never guessed. */
export function musclesFor(exerciseNames: string[]): MuscleTargets {
  const known = exerciseNames.map(findCatalogueExercise).filter((ex) => ex !== null);
  const primary = [...new Set(known.flatMap((ex) => ex.primaryMuscles))];
  const secondary = [...new Set(known.flatMap((ex) => ex.secondaryMuscles))].filter((muscle) => !primary.includes(muscle));
  return { primary, secondary };
}
