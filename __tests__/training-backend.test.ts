import { describe, expect, it, vi } from "vitest";

vi.mock("@/constants/oauth", () => ({}));
vi.mock("@/lib/_core/auth", () => ({}));

import { createWorkoutBackend } from "../lib/training/backend";
import type { CompletedWorkout } from "../lib/training/session";
import { isServerCurrent } from "../lib/trpc";
import { appRouter } from "../server/routers";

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

const backend = () => {
  const logSession = vi.fn(async () => ({ success: true }));
  return { logSession, ...createWorkoutBackend({ logSession, isCurrent: async () => true }) };
};

describe("sending workouts to the server", () => {
  it("says which account it expects, so a workout cannot land in someone else's", async () => {
    const api = backend();
    await api.save(record, 7);
    expect(api.logSession).toHaveBeenCalledWith(expect.objectContaining({ expectedUserId: 7, record, planId: 4, focus: "Push" }));
  });

  it("tries again after trouble or a changed sign-in, but not what the server will never take", () => {
    const { refusal } = backend();
    const status = (httpStatus: number) => Object.assign(new Error("no"), { data: { httpStatus } });
    expect(refusal(new TypeError("Network request failed"))).toBeNull();
    expect([401, 403, 408, 429, 500, 503].map((code) => refusal(status(code)))).toEqual(Array(6).fill(null));
    expect(refusal(status(400))).toBe("no");
  });
});

describe("whether the server can keep a whole workout", () => {
  const answering = (answer: () => Promise<unknown>) => ({ system: { health: { query: answer } } }) as never;

  it("is what today's server says", async () => {
    const server = appRouter.createCaller({ user: null, req: {}, res: {} } as never);
    expect(await isServerCurrent(answering(() => server.system.health({ timestamp: 1 })))).toBe(true);
  });

  it("is no for a server from before, and unknown when it cannot be reached", async () => {
    expect(await isServerCurrent(answering(async () => ({ ok: true })))).toBe(false);
    await expect(isServerCurrent(answering(() => Promise.reject(new Error("offline"))))).rejects.toThrow("offline");
  });
});
