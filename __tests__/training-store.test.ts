import { beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeSession } from "@/lib/training/plan-parser";
import { countLoggedSets, createSession, elapsedMs, type SessionEvent, type WorkoutSession } from "@/lib/training/session";
import {
  AWAY_WORTH_ASKING_MS,
  TrainingStore,
  activeKey,
  claimGuestWorkouts,
  donePrefix,
  listCompleted,
  listOutbox,
  newWorkoutId,
  type KeyValueStorage,
  type Owner,
} from "@/lib/training/store";

const T0 = Date.UTC(2026, 11, 24, 18, 0, 0);
const ALICE: Owner = "user:1";
const BOB: Owner = "user:2";

/** Storage that can be slow, full, or cut off after a number of writes (a crash). */
class FakeStorage implements KeyValueStorage {
  data = new Map<string, string>();
  full = false;
  writesLeft = Infinity;
  writes = 0;

  private async write(apply: () => void) {
    await Promise.resolve();
    if (this.full) throw new Error("database or disk is full");
    if (this.writesLeft <= 0) return new Promise<void>(() => {}); // The app died: nothing after this happens.
    this.writesLeft--;
    this.writes++;
    apply();
  }
  getItem = async (key: string) => this.data.get(key) ?? null;
  setItem = (key: string, value: string) => this.write(() => this.data.set(key, value));
  removeItem = (key: string) => this.write(() => this.data.delete(key));
  getAllKeys = async () => [...this.data.keys()];
  multiGet = async (keys: readonly string[]) => keys.map((k) => [k, this.data.get(k) ?? null] as const);
  multiSet = (pairs: [string, string][]) => this.write(() => pairs.forEach(([k, v]) => this.data.set(k, v)));
  multiRemove = (keys: readonly string[]) => this.write(() => keys.forEach((k) => this.data.delete(k)));
}

const plan = normalizeSession({ day: "Thursday", focus: "Push Day", exercises: [{ name: "Bench Press", sets: "3x8", rest: "90s" }] })!;

function workout(id = "w1", now = T0): WorkoutSession {
  return createSession({ id, now, localDate: "2026-12-24", timezone: "Europe/London", unit: "kg", plan, defaultRest: () => 60 });
}
const log = (n: number, weight = 60): SessionEvent => ({ type: "logSet", at: T0 + n * 60_000, exercise: "e1", set: `e1:${n}`, values: { weight } });

let storage: FakeStorage;
beforeEach(() => {
  storage = new FakeStorage();
});

/** A fresh start of the app on the same phone. */
async function launch(owner: Owner): Promise<TrainingStore> {
  storage.writesLeft = Infinity;
  const store = new TrainingStore(storage);
  await store.open(owner);
  return store;
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("an open workout", () => {
  it("is still there, set for set, after the app is killed", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    store.dispatch(log(1));
    store.dispatch(log(2, 62.5));
    await store.flush();

    const session = (await launch(ALICE)).getState().session!;
    expect(countLoggedSets(session)).toBe(2);
    expect(session.exercises[0].sets.map((s) => s.weight)).toEqual([60, 62.5, 62.5]);
    expect(session.rest?.endsAt).toBe(T0 + 2 * 60_000 + 90_000);
  });

  it("ends on the newest value when taps come faster than saving", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    for (let i = 1; i <= 50; i++) store.dispatch({ type: "editSet", at: T0 + i, exercise: "e1", set: "e1:1", values: { weight: i } });
    await store.flush();
    expect(JSON.parse(storage.data.get(activeKey(ALICE))!).exercises[0].sets[0].weight).toBe(50);
    expect(storage.writes).toBeLessThan(10);
  });

  it("says so when the phone cannot save, keeps the sets, and saves them later", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    await store.flush();
    storage.full = true;
    store.dispatch(log(1));
    await store.flush();
    expect(store.getState().saveFailed).toBe(true);
    expect(countLoggedSets(store.getState().session!)).toBe(1);

    storage.full = false;
    store.dispatch(log(2));
    await store.flush();
    expect(store.getState().saveFailed).toBe(false);
    expect(countLoggedSets((await launch(ALICE)).getState().session!)).toBe(2);
  });

  it("cannot be replaced by accident", async () => {
    const store = await launch(ALICE);
    store.start(workout("w1"));
    expect(() => store.start(workout("w2"))).toThrow(/already open/);
  });

  it("can be discarded and brought back", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    store.dispatch(log(1));
    await store.discard();
    expect(store.getState().session).toBeNull();
    expect(await listCompleted(storage, ALICE)).toHaveLength(0);
    expect(await store.restoreDiscarded()).toBe(true);
    expect(countLoggedSets(store.getState().session!)).toBe(1);
  });

  it("is not taken for gone when the phone's storage does not answer", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    await store.flush();
    const read = storage.getItem;
    storage.getItem = () => Promise.reject(new Error("database is locked"));
    const next = new TrainingStore(storage);
    vi.useFakeTimers();
    const opened = next.open(ALICE).catch((error: Error) => error.message);
    await vi.runAllTimersAsync();
    vi.useRealTimers();
    expect(await opened).toBe("database is locked");
    expect(() => next.start(workout("w2"))).toThrow();
    storage.getItem = read;
    await next.open(ALICE);
    expect(next.getState().session?.id).toBe("w1");
  });

  it("sets unreadable data aside instead of deleting it", async () => {
    storage.data.set(activeKey(ALICE), '{"schemaVersion":99}');
    const store = await launch(ALICE);
    await store.flush();
    expect(store.getState()).toMatchObject({ ready: true, session: null });
    expect(storage.data.get(`${activeKey(ALICE)}.unreadable`)).toBe('{"schemaVersion":99}');
  });
});

describe("the clock of an open workout", () => {
  const MIN = 60_000;

  it("stops when the app closes: at the last sign of life, or at the last change without one", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    store.dispatch(log(1)); // a minute in
    await store.flush();
    expect(elapsedMs((await launch(ALICE)).getState().session!, T0 + 60 * MIN)).toBe(MIN);

    store.seen(T0 + 4 * MIN);
    await store.flush();
    const next = await launch(ALICE);
    expect(next.getState().session).toMatchObject({ status: "paused", closed: true });
    expect(elapsedMs(next.getState().session!, T0 + 60 * MIN)).toBe(4 * MIN);

    // Looking in without going on, and closing again, changes nothing.
    next.seen(T0 + 20 * MIN);
    await next.flush();
    expect(elapsedMs((await launch(ALICE)).getState().session!, T0 + 60 * MIN)).toBe(4 * MIN);

    next.dispatch({ type: "resume", at: T0 + 30 * MIN });
    expect(elapsedMs(next.getState().session!, T0 + 35 * MIN)).toBe(9 * MIN);
  });

  it("ignores a sign of life that belongs to another workout", async () => {
    const store = await launch(ALICE);
    store.start(workout("w1"));
    store.seen(T0 + 50 * MIN);
    await store.discard();
    store.start(workout("w2", T0 + MIN));
    await store.flush();
    expect(elapsedMs((await launch(ALICE)).getState().session!, T0 + 60 * MIN)).toBe(0);
  });

  it("goes on while the phone is locked, and asks after a long time out of sight", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    store.seen(T0 + 2 * MIN);
    store.cameBack(T0 + 2 * MIN + AWAY_WORTH_ASKING_MS - 1);
    expect(store.getState().awayMs).toBeNull();
    store.cameBack(T0 + 14 * MIN);
    expect(store.getState().awayMs).toBe(12 * MIN);
    expect(elapsedMs(store.getState().session!, T0 + 14 * MIN)).toBe(14 * MIN);

    store.dispatch({ type: "leaveOut", at: T0 + 15 * MIN, ms: 12 * MIN });
    expect(store.getState().awayMs).toBeNull();
    expect(elapsedMs(store.getState().session!, T0 + 15 * MIN)).toBe(3 * MIN);
  });

  it("does not ask during a timed set, or once the person has gone on", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    store.seen(T0 + 2 * MIN);
    store.cameBack(T0 + 14 * MIN);
    store.dispatch(log(1));
    expect(store.getState().awayMs).toBeNull();

    store.dispatch({ type: "startTiming", at: T0 + 15 * MIN, exercise: "e1", set: "e1:2" });
    store.seen(T0 + 16 * MIN);
    store.cameBack(T0 + 40 * MIN);
    expect(store.getState().awayMs).toBeNull();
  });

  it("stops as well when Android only takes the pages down", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    store.seen(T0 + 5 * MIN);
    store.reopened();
    expect(store.getState().session).toMatchObject({ status: "paused", closed: true });
    expect(elapsedMs(store.getState().session!, T0 + 60 * MIN)).toBe(5 * MIN);
  });
});

describe("finishing", () => {
  it("saves one record and queues one backup, even when tapped twice", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    store.dispatch(log(1));
    const [a, b] = await Promise.all([store.finish(T0 + 600_000), store.finish(T0 + 600_001)]);
    expect(a).toBe(b);
    expect(await listCompleted(storage, ALICE)).toHaveLength(1);
    expect(await listOutbox(storage, ALICE)).toHaveLength(1);
    expect(store.getState().session).toBeNull();
  });

  it("does not record an empty workout, and leaves it open", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    expect(await store.finish(T0 + 1000)).toBeNull();
    expect(store.getState().session).not.toBeNull();
    expect(await listCompleted(storage, ALICE)).toHaveLength(0);
  });

  it("keeps the workout open when the phone is full", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    store.dispatch(log(1));
    await store.flush();
    storage.full = true;
    await expect(store.finish(T0 + 1000)).rejects.toThrow(/full/);
    expect(countLoggedSets(store.getState().session!)).toBe(1);
    storage.full = false;
    expect(await store.finish(T0 + 2000)).toMatchObject({ id: "w1" });
  });

  it("is found exactly once wherever the app dies", async () => {
    // The app dies before write 0, 1, 2, ... of finishing. After a restart the workout
    // is either still open or in history. Never both, never neither.
    for (let writes = 0; writes <= 3; writes++) {
      storage = new FakeStorage();
      const store = await launch(ALICE);
      store.start(workout());
      store.dispatch(log(1));
      await store.flush();

      storage.writesLeft = writes;
      void store.finish(T0 + 600_000);
      await settle();

      const reopened = await launch(ALICE);
      await reopened.flush();
      const open = reopened.getState().session;
      const done = await listCompleted(storage, ALICE);
      expect((open ? 1 : 0) + done.length).toBe(1);
      if (done.length) expect(await listOutbox(storage, ALICE)).toHaveLength(1);
      if (open) {
        await reopened.finish(T0 + 700_000);
        expect(await listCompleted(storage, ALICE)).toHaveLength(1);
      }
    }
  });
});

describe("two people on one phone", () => {
  it("never shows, continues or uploads the other person's workouts", async () => {
    const store = await launch(ALICE);
    store.start(workout("alice-1"));
    store.dispatch(log(1));
    await store.finish(T0 + 600_000);
    store.start(workout("alice-2"));
    store.dispatch(log(1));

    await store.open(BOB);
    expect(store.getState()).toMatchObject({ owner: BOB, ready: true, session: null });
    expect(await listCompleted(storage, BOB)).toEqual([]);
    expect(await listOutbox(storage, BOB)).toEqual([]);
    store.start(workout("bob-1"));
    store.dispatch(log(1));
    await store.finish(T0 + 600_000);

    await store.open(ALICE);
    expect(store.getState().session?.id).toBe("alice-2");
    expect((await listCompleted(storage, ALICE)).map((r) => r.id)).toEqual(["alice-1"]);
    expect((await listCompleted(storage, BOB)).map((r) => r.id)).toEqual(["bob-1"]);
  });

  it("shows nothing while switching, and the last person asked for wins", async () => {
    const store = await launch(ALICE);
    store.start(workout("alice-1"));
    const toBob = store.open(BOB);
    expect(store.getState()).toMatchObject({ owner: BOB, ready: false, session: null });
    expect(() => store.start(workout("too-early"))).toThrow(/not loaded/);
    const toAlice = store.open(ALICE);
    await Promise.all([toBob, toAlice]);
    expect(store.getState()).toMatchObject({ owner: ALICE, ready: true });
    expect(store.getState().session?.id).toBe("alice-1");
  });

  it("puts the open workout away on signing out, and has it again on signing in", async () => {
    const store = await launch(ALICE);
    store.start(workout());
    store.dispatch(log(1));
    store.close();
    expect(store.getState()).toMatchObject({ owner: null, session: null, ready: false });
    await store.open(ALICE);
    expect(countLoggedSets(store.getState().session!)).toBe(1);
  });

  it("does not match user 1 with user 12", async () => {
    storage.data.set(donePrefix("user:12") + "x", JSON.stringify({ schemaVersion: 1, id: "x", startedAt: "2026-12-24T18:00:00Z", exercises: [] }));
    expect(await listCompleted(storage, "user:1")).toEqual([]);
  });
});

describe("guest workouts", () => {
  it("stay on the phone and are not queued for upload", async () => {
    const store = await launch("guest");
    store.start(workout());
    store.dispatch(log(1));
    await store.finish(T0 + 600_000);
    expect(await listOutbox(storage, "guest")).toEqual([]);
  });

  it("move to an account only when claimed, without being lost or doubled", async () => {
    const store = await launch("guest");
    store.start(workout("g1"));
    store.dispatch(log(1));
    await store.finish(T0 + 600_000);
    await store.open(ALICE);
    expect(await listCompleted(storage, ALICE)).toEqual([]);

    storage.writesLeft = 1; // Dies after copying, before removing the originals.
    void claimGuestWorkouts(storage, ALICE as `user:${number}`);
    await settle();
    storage.writesLeft = Infinity;
    await claimGuestWorkouts(storage, ALICE as `user:${number}`);
    expect((await listCompleted(storage, ALICE)).map((r) => r.id)).toEqual(["g1"]);
    expect(await listOutbox(storage, ALICE)).toHaveLength(1);
    expect(await listCompleted(storage, "guest")).toEqual([]);
  });
});

it("makes valid, different ids", () => {
  const ids = Array.from({ length: 1000 }, newWorkoutId);
  expect(new Set(ids).size).toBe(1000);
  expect(ids[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
