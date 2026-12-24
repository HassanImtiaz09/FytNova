import { describe, expect, it, vi } from "vitest";
import { createWorkoutBackend, type ServerWorkout } from "../lib/training/backend";
import type { CompletedWorkout } from "../lib/training/session";

const record: CompletedWorkout = {
  schemaVersion: 1,
  id: "11111111-1111-4111-8111-111111111111",
  title: "Push",
  dayName: "Monday",
  source: { kind: "plan", planId: 4, dayName: "Monday" },
  unit: "kg",
  localDate: "2026-12-21",
  timezone: "Europe/London",
  startedAt: "2026-12-21T09:00:00.000Z",
  endedAt: "2026-12-21T09:40:00.000Z",
  durationMinutes: 40,
  exercises: [{ exerciseId: "ex:bench-press", name: "Bench Press", plannedSets: 1, sets: [{ weight: 60, reps: 8, seconds: null, effort: null, loggedAt: null }] }],
};

const backend = (rows: ServerWorkout[] = []) => {
  const logSession = vi.fn(async () => ({ success: true }));
  return { logSession, ...createWorkoutBackend({ logSession, getAllSessions: async () => rows }) };
};
const row = (patch: Partial<ServerWorkout> = {}): ServerWorkout => ({
  dayName: "Monday",
  durationMinutes: 40,
  completedExercisesJson: '["Bench Press"]',
  completedAt: "2026-12-21T09:41:00.000Z",
  ...patch,
});
const sentAt = Date.parse("2026-12-21T09:40:30.000Z");

describe("sending workouts to the server", () => {
  it("says which account it expects, so a workout cannot land in someone else's", async () => {
    const api = backend();
    await api.save(record, 7);
    expect(api.logSession).toHaveBeenCalledWith(expect.objectContaining({ expectedUserId: 7, record, planId: 4, focus: "Push" }));
  });

  it("recognises a workout that already arrived", async () => {
    expect(await backend([row({ operationId: record.id })]).has(record, sentAt)).toBe(true);
    expect(await backend([row({ operationId: "another" })]).has(record, sentAt)).toBe(false);
  });

  it("matches on content when the server has no ids yet, but not to last week's", async () => {
    expect(await backend([row()]).has(record, sentAt)).toBe(true);
    expect(await backend([row({ completedAt: "2026-12-14T09:41:00.000Z" })]).has(record, sentAt)).toBe(false);
    expect(await backend([row({ durationMinutes: 41 })]).has(record, sentAt)).toBe(false);
  });

  it("retries trouble, stops when signed out, and does not resend what was refused", () => {
    const { explain } = backend();
    const status = (httpStatus: number) => Object.assign(new Error("no"), { data: { httpStatus } });
    expect(explain(new TypeError("Network request failed")).kind).toBe("retry");
    expect([408, 429, 500, 503].map((s) => explain(status(s)).kind)).toEqual(["retry", "retry", "retry", "retry"]);
    expect(explain(status(401)).kind).toBe("signedOut");
    expect(explain(status(400))).toEqual({ kind: "refused", reason: "no" });
  });
});
