/** Sends finished workouts to FytNova's server. */
import type { CompletedWorkout } from "./session";
import type { WorkoutBackend } from "./sync";

export interface ServerWorkout {
  operationId?: string | null;
  dayName?: string | null;
  durationMinutes?: number | null;
  completedExercisesJson?: string | null;
  completedAt: string | Date;
}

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
  getAllSessions(): Promise<ServerWorkout[]>;
}

/** Phone and server clocks can disagree by a little. */
const CLOCK_SLACK_MS = 5 * 60 * 1000;

const exerciseNames = (record: CompletedWorkout) => record.exercises.map((ex) => ex.name);

export function createWorkoutBackend(api: WorkoutApi): WorkoutBackend {
  return {
    async save(record, userId) {
      await api.logSession({
        ...(record.source.planId === null ? {} : { planId: record.source.planId }),
        dayName: record.dayName,
        focus: record.title,
        completedExercises: exerciseNames(record),
        durationMinutes: record.durationMinutes,
        record,
        expectedUserId: userId,
      });
    },

    async has(record, since) {
      const saved = await api.getAllSessions();
      return saved.some((row) => {
        if (row.operationId) return row.operationId === record.id;
        // A server without workout ids can only be matched on what it kept.
        return (
          row.dayName === record.dayName &&
          (row.durationMinutes ?? 0) === record.durationMinutes &&
          (row.completedExercisesJson ?? "[]") === JSON.stringify(exerciseNames(record)) &&
          new Date(row.completedAt).getTime() >= since - CLOCK_SLACK_MS
        );
      });
    },

    explain(error) {
      const data = (error as { data?: { httpStatus?: number } } | null)?.data;
      const status = data?.httpStatus;
      if (status === 401) return { kind: "signedOut" };
      if (status === undefined || status === 408 || status === 429 || status >= 500) return { kind: "retry" };
      return { kind: "refused", reason: error instanceof Error ? error.message : "The server did not accept it." };
    },
  };
}
