import { beforeEach, describe, expect, it } from "vitest";
import type { CompletedWorkout } from "@/lib/training/session";
import { listCompleted, listOutbox, writeCompleted, type KeyValueStorage } from "@/lib/training/store";
import { backUpWorkouts, type WorkoutBackend } from "@/lib/training/sync";
import { workoutRecordSchema } from "@/shared/workout-record";

const T0 = Date.UTC(2026, 11, 24, 19, 0, 0);

function memory(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => void data.set(k, v),
    removeItem: async (k) => void data.delete(k),
    getAllKeys: async () => [...data.keys()],
    multiGet: async (keys) => keys.map((k) => [k, data.get(k) ?? null] as const),
    multiSet: async (pairs) => pairs.forEach(([k, v]) => data.set(k, v)),
    multiRemove: async (keys) => keys.forEach((k) => data.delete(k)),
  };
}

function record(id: string): CompletedWorkout {
  return {
    schemaVersion: 1,
    id: `workout-${id}`,
    title: "Push Day",
    dayName: "Thursday",
    source: { kind: "plan", planId: 7, dayName: "Thursday" },
    unit: "kg",
    localDate: "2026-12-24",
    timezone: "Europe/London",
    startedAt: new Date(T0 - 1_800_000).toISOString(),
    endedAt: new Date(T0).toISOString(),
    durationMinutes: 30,
    exercises: [
      {
        exerciseId: "ex:bench-press",
        name: "Bench Press",
        plannedSets: 3,
        sets: [{ weight: 60, reps: 8, seconds: null, effort: null, loggedAt: new Date(T0 - 600_000).toISOString() }],
      },
    ],
  };
}

/** Like the real server it knows a workout by its id. It can also be out of date, unreachable, or lose its reply. */
class FakeServer implements WorkoutBackend {
  saved = new Map<string, number>();
  asked = 0;
  mode: "ok" | "old" | "offline" | "replyLost" | "refuse" = "ok";
  chokesOn = "";
  isReady = async () => {
    this.asked++;
    if (this.mode === "offline") throw new Error("offline");
    return this.mode !== "old";
  };
  save = async (r: CompletedWorkout, user: number) => {
    if (this.mode === "refuse") throw new Error("refuse");
    if (this.chokesOn === r.id) throw new Error("server error");
    this.saved.set(r.id, user);
    if (this.mode === "replyLost") throw new Error("reply lost");
  };
  refusal = (e: unknown) => ((e as Error).message === "refuse" ? "Not valid" : null);
}

let storage: ReturnType<typeof memory>;
let server: FakeServer;
let owner = "user:1";
const sync = () => backUpWorkouts(storage, "user:1", server, () => owner === "user:1");

beforeEach(() => {
  storage = memory();
  server = new FakeServer();
  owner = "user:1";
});

describe("workout backup", () => {
  it("sends each workout once and keeps the phone's copy", async () => {
    await writeCompleted(storage, "user:1", [record("a"), record("b")]);
    expect(await sync()).toEqual({ backedUp: 2, waiting: 0, refused: 0 });
    expect(await sync()).toEqual({ backedUp: 0, waiting: 0, refused: 0 });
    expect([...server.saved.keys()].sort()).toEqual(["workout-a", "workout-b"]);
    expect(server.asked).toBe(1); // Not when nothing is waiting.
    expect(await listCompleted(storage, "user:1")).toHaveLength(2);
  });

  it.each(["offline", "old"] as const)("waits while the server is %s and sends later", async (mode) => {
    await writeCompleted(storage, "user:1", [record("a"), record("b")]);
    server.mode = mode;
    expect(await sync()).toEqual({ backedUp: 0, waiting: 2, refused: 0 });
    expect(server.saved.size).toBe(0);
    server.mode = "ok";
    expect(await sync()).toEqual({ backedUp: 2, waiting: 0, refused: 0 });
  });

  it("sends again when only the reply was lost", async () => {
    await writeCompleted(storage, "user:1", [record("a")]);
    server.mode = "replyLost";
    expect(await sync()).toMatchObject({ backedUp: 0, waiting: 1 });
    server.mode = "ok";
    expect(await sync()).toMatchObject({ backedUp: 1, waiting: 0 });
    expect(server.saved.size).toBe(1);
  });

  it("shares one run between overlapping calls", async () => {
    await writeCompleted(storage, "user:1", [record("a")]);
    await Promise.all([sync(), sync(), sync()]);
    expect(server.asked).toBe(1);
  });

  it("stops the moment someone else is signed in", async () => {
    await writeCompleted(storage, "user:1", [record("a"), record("b")]);
    const save = server.save;
    server.save = async (r, user) => {
      await save(r, user);
      owner = "user:2";
    };
    expect(await sync()).toEqual({ backedUp: 1, waiting: 1, refused: 0 });
    expect(server.saved.size).toBe(1);
  });

  it("sends nothing when they sign in while a workout is being read", async () => {
    await writeCompleted(storage, "user:1", [record("a")]);
    const read = storage.getItem;
    storage.getItem = async (key) => {
      owner = "user:2";
      return read(key);
    };
    expect(await sync()).toEqual({ backedUp: 0, waiting: 1, refused: 0 });
    expect(server.saved.size).toBe(0);
  });

  it("does not let one workout that always fails hold up the others", async () => {
    await writeCompleted(storage, "user:1", [record("a"), record("b"), record("c")]);
    server.chokesOn = "workout-a";
    await sync();
    expect(await sync()).toEqual({ backedUp: 2, waiting: 1, refused: 0 });
  });

  it("keeps a refused workout on the phone and carries on with the rest", async () => {
    await writeCompleted(storage, "user:1", [record("a")]);
    server.mode = "refuse";
    expect(await sync()).toMatchObject({ refused: 1 });
    server.mode = "ok";
    await writeCompleted(storage, "user:1", [record("b")]);
    expect(await sync()).toEqual({ backedUp: 1, waiting: 0, refused: 1 });
    expect((await listOutbox(storage, "user:1"))[0].value.refused).toBe("Not valid");
    expect(await listCompleted(storage, "user:1")).toHaveLength(2);
  });
});

it("the app's record matches what the server accepts", () => {
  expect(workoutRecordSchema.parse(record("a"))).toEqual(record("a"));
});
