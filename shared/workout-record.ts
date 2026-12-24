import { z } from "zod";

/**
 * A finished workout as the app sends it and the server stores it.
 *
 * `id` is made on the phone when the workout starts. Sending the same workout
 * again, for example after a lost reply, returns the saved one instead of
 * adding another.
 */
const isoTime = z.string().datetime();
const amount = (max: number) => z.number().min(0).max(max).nullable();

export const workoutRecordSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(8).max(64),
  title: z.string().max(300),
  dayName: z.string().max(300),
  source: z.object({
    kind: z.enum(["plan", "quick", "custom"]),
    planId: z.number().int().nullable(),
    dayName: z.string().max(300),
  }),
  unit: z.enum(["kg", "lb"]),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timezone: z.string().max(64),
  startedAt: isoTime,
  endedAt: isoTime,
  durationMinutes: z.number().int().min(0).max(7 * 24 * 60),
  exercises: z
    .array(
      z.object({
        exerciseId: z.string().max(300),
        name: z.string().max(300),
        plannedSets: z.number().int().min(0).max(100),
        sets: z
          .array(
            z.object({
              weight: amount(1000),
              reps: amount(999),
              seconds: amount(6 * 3600),
              effort: z.enum(["easy", "right", "hard"]).nullable(),
              loggedAt: isoTime.nullable(),
            }),
          )
          .min(1)
          .max(100),
      }),
    )
    .min(1)
    .max(100),
});

export type WorkoutRecord = z.infer<typeof workoutRecordSchema>;
