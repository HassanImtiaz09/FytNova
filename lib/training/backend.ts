/** Sends finished workouts to FytNova's server. */
import type { CompletedWorkout } from "./session";
import type { WorkoutBackend } from "./sync";

export interface WorkoutApi {
  logSession(input: {
    planId?: number;
    dayName: string;
    focus: string;
    completedExercises: string[];
    durationMinutes: number;
    record: CompletedWorkout;
    expectedUserId: number;
  }): Promise<unknown>;
  /** False while the server is too old to keep a whole workout. */
  isCurrent(): Promise<boolean>;
}

/** Signed out, someone else signed in, too slow, or too much at once. */
const LATER = [401, 403, 408, 429];

export function createWorkoutBackend(api: WorkoutApi): WorkoutBackend {
  return {
    isReady: () => api.isCurrent(),

    async save(record, userId) {
      await api.logSession({
        ...(record.source.planId === null ? {} : { planId: record.source.planId }),
        dayName: record.dayName,
        focus: record.title,
        completedExercises: record.exercises.map((ex) => ex.name),
        durationMinutes: record.durationMinutes,
        record,
        expectedUserId: userId,
      });
    },

    refusal(error) {
      const status = (error as { data?: { httpStatus?: number } } | null)?.data?.httpStatus;
      if (status === undefined || status >= 500 || LATER.includes(status)) return null;
      return error instanceof Error ? error.message : "The server did not accept it.";
    },
  };
}
