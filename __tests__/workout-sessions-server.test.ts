import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkoutRecord } from "../shared/workout-record";

/**
 * Runs against a small stand-in by default. With TEST_DATABASE_URL set to an
 * empty MySQL database (as in CI) the same tests run on the real thing, after
 * applying every committed migration.
 */
const mocks = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("../server/db", () => ({ getDb: mocks.getDb }));

import { logWorkoutSession } from "../server/workout-sessions";

const REAL_DB = process.env.TEST_DATABASE_URL;
const NOW = Date.now();

function record(overrides: Partial<WorkoutRecord> = {}): WorkoutRecord {
  return {
    schemaVersion: 1,
    id: "6f1c1f0e-0000-4000-8000-000000000001",
    title: "Push Day",
    dayName: "Thursday",
    source: { kind: "plan", planId: 7, dayName: "Thursday" },
    unit: "kg",
    localDate: "2026-12-24",
    timezone: "Europe/London",
    startedAt: new Date(NOW - 3_600_000).toISOString(),
    endedAt: new Date(NOW - 60_000).toISOString(),
    durationMinutes: 59,
    exercises: [
      { exerciseId: "ex:bench-press", name: "Bench Press", plannedSets: 3, sets: [{ weight: 60, reps: 8, seconds: null, effort: null, loggedAt: null }] },
    ],
    ...overrides,
  };
}

type Row = Record<string, unknown> & { id: number; userId: number; operationId?: string };

/** Mirrors the table's unique (userId, operationId) index. */
function standIn(rows: Row[]) {
  let lastConflict: Row | undefined;
  return {
    insert: () => ({
      values: async (v: Omit<Row, "id">) => {
        lastConflict = v.operationId ? rows.find((r) => r.userId === v.userId && r.operationId === v.operationId) : undefined;
        if (lastConflict) throw Object.assign(new Error("Failed query"), { cause: { code: "ER_DUP_ENTRY" } });
        rows.push({ ...v, id: rows.length + 1 } as Row);
        return [{ insertId: rows.length }];
      },
    }),
    select: () => ({ from: () => ({ where: () => ({ limit: async () => (lastConflict ? [lastConflict] : []) }) }) }),
  };
}

let rows: () => Promise<Row[]>;
let close: (() => Promise<void>) | undefined;
let clear: (() => Promise<void>) | undefined;

if (REAL_DB) {
  beforeAll(async () => {
    const { migrateDatabase } = await import("../server/_core/migrations");
    const { drizzle } = await import("drizzle-orm/mysql2");
    const { createPool } = await import("mysql2/promise");
    const { workoutSessions } = await import("../drizzle/schema");
    await migrateDatabase(REAL_DB);
    const pool = createPool(REAL_DB);
    const db = drizzle(pool);
    mocks.getDb.mockResolvedValue(db);
    rows = async () => (await db.select().from(workoutSessions)) as unknown as Row[];
    clear = async () => void (await db.delete(workoutSessions));
    close = () => pool.end();
  }, 60_000);
  beforeEach(() => clear?.());
  afterAll(() => close?.());
} else {
  beforeEach(() => {
    const table: Row[] = [];
    mocks.getDb.mockResolvedValue(standIn(table));
    rows = async () => table;
  });
  afterEach(() => vi.clearAllMocks());
}

describe("saving a workout on the server", () => {
  it("saves every set and when it was done", async () => {
    const saved = await logWorkoutSession(1, { dayName: "Thursday", focus: "Push Day", completedExercises: ["Bench Press"], durationMinutes: 59, record: record() });
    expect(saved).toMatchObject({ operationId: record().id, duplicate: false });
    const [row] = await rows();
    expect(saved.id).toBe(row.id);
    expect(JSON.parse(row.detailsJson as string)).toEqual(record());
    expect(Math.abs((row.completedAt as Date).getTime() - (NOW - 60_000))).toBeLessThan(1000);
  });

  it("returns the saved workout when it is sent again", async () => {
    const first = await logWorkoutSession(1, { record: record() });
    const again = await logWorkoutSession(1, { record: record() });
    expect(again).toEqual({ ...first, duplicate: true });
    expect(await rows()).toHaveLength(1);
  });

  it("saves once when the same workout arrives several times at the same moment", async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => logWorkoutSession(1, { record: record() })));
    expect(results.filter((r) => !r.duplicate)).toHaveLength(1);
    expect(await rows()).toHaveLength(1);
  });

  it("refuses different content under the same id", async () => {
    await logWorkoutSession(1, { record: record() });
    await expect(logWorkoutSession(1, { record: record({ title: "Changed" }) })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await rows()).toHaveLength(1);
  });

  it("keeps the same id separate for different people", async () => {
    await logWorkoutSession(1, { record: record() });
    expect(await logWorkoutSession(2, { record: record() })).toMatchObject({ duplicate: false });
    expect(await rows()).toHaveLength(2);
  });

  it("refuses an upload meant for another account", async () => {
    await expect(logWorkoutSession(2, { record: record(), expectedUserId: 1 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await rows()).toHaveLength(0);
  });

  it("refuses impossible times", async () => {
    const backwards = record({ endedAt: new Date(NOW - 7_200_000).toISOString() });
    const nextYear = record({ endedAt: new Date(NOW + 365 * 86_400_000).toISOString() });
    await expect(logWorkoutSession(1, { record: backwards })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(logWorkoutSession(1, { record: nextYear })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("still accepts app versions that send no details, and very long names", async () => {
    await logWorkoutSession(1, { dayName: "x".repeat(80), focus: "y".repeat(200), completedExercises: ["Squat"], durationMinutes: 20 });
    await logWorkoutSession(1, { dayName: "Friday", completedExercises: ["Squat"] });
    const saved = await rows();
    expect(saved).toHaveLength(2);
    expect((saved[0].focus as string).length).toBe(100);
  });
});
