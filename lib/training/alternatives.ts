import { getAllExercises, type ExerciseInfo } from "@/lib/exercise-data";

const LEVELS = ["beginner", "intermediate", "advanced"];

const allMuscles = (exercise: ExerciseInfo) => [...exercise.primaryMuscles, ...exercise.secondaryMuscles];

function shareTrained(wanted: string[], trained: string[]): number {
  return wanted.filter((muscle) => trained.includes(muscle)).length / Math.max(wanted.length, 1);
}

/** The main muscles count most, then the helping ones, then the equipment and the level. */
function closeness(exercise: ExerciseInfo, other: ExerciseInfo): number {
  return (
    4 * shareTrained(exercise.primaryMuscles, other.primaryMuscles) +
    2 * shareTrained(allMuscles(exercise), allMuscles(other)) +
    (exercise.category === other.category ? 1 : 0) +
    (exercise.equipment === other.equipment ? 1 : 0) -
    Math.abs(LEVELS.indexOf(exercise.difficulty) - LEVELS.indexOf(other.difficulty)) / 4
  );
}

/** Exercises that train at least one of the same main muscles, closest first. */
export function alternativesFor(exercise: ExerciseInfo, count: number): ExerciseInfo[] {
  return getAllExercises()
    .filter((other) => other.key !== exercise.key && shareTrained(exercise.primaryMuscles, other.primaryMuscles) > 0)
    .map((other) => ({ other, score: closeness(exercise, other) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ other }) => other);
}
