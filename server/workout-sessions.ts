import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { workoutSessions } from "../drizzle/schema";
import type { WorkoutRecord } from "../shared/workout-record.js";
import { getDb } from "./db";

export interface LogSessionInput {
  planId?: number;
  dayName?: string;
  focus?: string;
  completedExercises?: string[];
  durationMinutes?: number;
  /** The full workout. Older app versions do not send it. */
  record?: WorkoutRecord;
  /** The account the phone believes it is uploading for. */
  expectedUserId?: number;
}

export interface LogSessionResult {
  id: number;
  operationId: string | null;
  /** True when this workout had already been saved. */
  duplicate: boolean;
}

/** A phone clock can be wrong, but a workout cannot end this far in the future. */
const CLOCK_TOLERANCE_MS = 24 * 60 * 60 * 1000;

function isDuplicateKey(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "ER_DUP_ENTRY" || e?.cause?.code === "ER_DUP_ENTRY";
}

/** Saves one workout for its owner. Sending the same workout again returns the saved one. */
export async function logWorkoutSession(userId: number, input: LogSessionInput): Promise<LogSessionResult> {
  // The account may have changed on the phone while an upload was waiting.
  if (input.expectedUserId !== undefined && input.expectedUserId !== userId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "This workout belongs to a different account." });
  }
  const { record } = input;
  if (record) {
    const ended = Date.parse(record.endedAt);
    if (ended < Date.parse(record.startedAt) || ended > Date.now() + CLOCK_TOLERANCE_MS) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "The workout times are not valid." });
    }
  }

  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable. The workout was not saved." });

  const detailsJson = record ? JSON.stringify(record) : null;
  try {
    const [result] = await db.insert(workoutSessions).values({
      userId,
      planId: input.planId,
      dayName: input.dayName?.slice(0, 50),
      focus: input.focus?.slice(0, 100),
      completedExercisesJson: JSON.stringify(input.completedExercises ?? []),
      durationMinutes: input.durationMinutes,
      ...(record && {
        completedAt: new Date(record.endedAt),
        receivedAt: new Date(),
        operationId: record.id,
        detailsJson,
      }),
    });
    return { id: result.insertId, operationId: record?.id ?? null, duplicate: false };
  } catch (error) {
    if (!record || !isDuplicateKey(error)) throw error;
    const [saved] = await db
      .select({ id: workoutSessions.id, detailsJson: workoutSessions.detailsJson })
      .from(workoutSessions)
      .where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.operationId, record.id)))
      .limit(1);
    if (!saved) throw error;
    if (saved.detailsJson !== detailsJson) {
      throw new TRPCError({ code: "CONFLICT", message: "A different workout was already saved with this id." });
    }
    return { id: saved.id, operationId: record.id, duplicate: true };
  }
}
