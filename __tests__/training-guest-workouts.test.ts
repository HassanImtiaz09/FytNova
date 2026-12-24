import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));

import { loadBodyLog } from "@/lib/progress/body-log";
import { addGuestThings, findGuestThings, leaveGuestThings, NOTHING } from "@/lib/training/guest-workouts";
import { loadPastWorkouts } from "@/lib/training/history";
import { PlanStore } from "@/lib/training/plan-store";
import { listOutbox, TrainingStore, type KeyValueStorage } from "@/lib/training/store";

const ME = "user:7" as const;
const SOMEONE_ELSE = "user:12" as const;
const monday = { day: "Monday", focus: "Push", exercises: [{ name: "Bench Press", sets: "3x8" }] };
const own = { day: "Hotel room", exercises: [{ name: "Push-Up", sets: "3x12" }] };

const done = {
  schemaVersion: 1, id: "w1", title: "Push", dayName: "Monday", localDate: "2026-12-21", durationMinutes: 40, unit: "kg",
  startedAt: "2026-12-21T18:00:00.000Z", endedAt: "2026-12-21T18:40:00.000Z",
  exercises: [{ exerciseId: "bench-press", name: "Bench Press", plannedSets: 1, sets: [{ weight: 60, reps: 8, seconds: null }] }],
};
const typed = { id: "run", loggedAt: "2026-12-20T09:00:00.000Z", workout: { type: "running", title: "Run", startDate: "2026-12-20T09:00:00.000Z", durationMinutes: 25 } };

const started = { schemaVersion: 1, id: "w2", title: "Legs", startedAt: 1766570400000, exercises: [] };
const weighed = { id: "b1", at: "2026-12-21T07:00:00.000Z", weightKg: 78.4 };

let data: Map<string, string>;
/** How many more writes work before the app "dies". */
let writesLeft: number;
let storage: KeyValueStorage;

beforeEach(() => {
  writesLeft = Infinity;
  data = new Map([
    ["@training/v1/earlier-owner", "guest"],
    ["@training/v1/guest/active", JSON.stringify(started)],
    ["@training/v1/guest/done/w1", JSON.stringify(done)],
    ["@training/v1/guest/typed/run", JSON.stringify(typed)],
    ["@training/v1/guest/plan", JSON.stringify({ id: null, schedule: [monday], insight: null, savedAt: "2026-12-19T09:00:00.000Z" })],
    ["@training/v1/guest/custom", JSON.stringify([{ id: "own-1", day: own }])],
    ["@progress/v1/guest/body", JSON.stringify([weighed])],
  ]);
  const write = async (apply: () => void) => {
    if (writesLeft-- <= 0) throw new Error("the app was closed");
    apply();
  };
  storage = {
    getItem: async (key) => data.get(key) ?? null,
    setItem: (key, value) => write(() => data.set(key, value)),
    removeItem: (key) => write(() => data.delete(key)),
    getAllKeys: async () => [...data.keys()],
    multiGet: async (keys) => keys.map((key) => [key, data.get(key) ?? null] as const),
    multiSet: (pairs) => write(() => pairs.forEach(([key, value]) => data.set(key, value))),
    multiRemove: (keys) => write(() => keys.forEach((key) => data.delete(key))),
  };
});

/** The app as it is after a start with this person signed in. */
async function phoneOf(owner: typeof ME | typeof SOMEONE_ELSE) {
  const phone = { storage, plans: new PlanStore(storage), workouts: new TrainingStore(storage) };
  await Promise.all([phone.plans.open(owner), phone.workouts.open(owner)]);
  return phone;
}
const ids = async (owner: "guest" | typeof ME) => (await loadPastWorkouts(owner, storage)).map((w) => w.id);

const noPlan = async () => null;
const accountPlan = { id: 3, schedule: [{ day: "Friday", focus: "Legs", exercises: [] }], createdAt: "2026-11-01T09:00:00.000Z" };
const things = { open: true, plan: true, built: 1, done: 2, checkIns: 1 };
const focuses = (plans: PlanStore) => plans.getState().plan?.schedule.map((day) => day.focus);
const built = (plans: PlanStore) => plans.getState().custom.map((workout) => workout.day.day);

describe("what was made before signing in", () => {
  it("stays the guest's until the person says it is theirs", async () => {
    expect(await findGuestThings(ME, storage)).toEqual(things);
    expect(await ids(ME)).toEqual([]);
  });

  it("is not asked about again after saying no, but another account still is", async () => {
    await leaveGuestThings(ME, storage);
    expect(await findGuestThings(ME, storage)).toEqual(NOTHING);
    expect(await findGuestThings(SOMEONE_ELSE, storage)).toEqual(things);
    expect(await ids("guest")).toEqual(["w1", "run"]);
  });

  it("moves completely, and finished workouts are queued for backup", async () => {
    const phone = await phoneOf(ME);
    await addGuestThings(ME, noPlan, phone);
    expect(await ids(ME)).toEqual(["w1", "run"]);
    expect(await ids("guest")).toEqual([]);
    expect((await listOutbox(storage, ME)).map((row) => row.id)).toEqual(["w1"]);
    expect(focuses(phone.plans)).toEqual(["Push"]);
    expect(built(phone.plans)).toEqual(["Hotel room"]);
    expect(phone.workouts.getState().session).toEqual(started);
    expect(await findGuestThings(ME, storage)).toEqual(NOTHING);
  });

  it("keeps the plan days ticked off this week", async () => {
    const guest = new PlanStore(storage);
    await guest.open("guest");
    await guest.markDay("Monday", true);
    const { plans, workouts } = await phoneOf(ME);
    await addGuestThings(ME, noPlan, { storage, plans, workouts });
    expect(plans.getState().week.marked).toEqual({ Monday: true });
    expect([...data.keys()].filter((key) => key.startsWith("@training/v1/guest/"))).toEqual([]);
  });

  it("does not replace a workout the account has open", async () => {
    data.set(`@training/v1/${ME}/active`, JSON.stringify({ ...started, id: "mine" }));
    const phone = await phoneOf(ME);
    await addGuestThings(ME, noPlan, phone);
    expect(phone.workouts.getState().session?.id).toBe("mine");
    expect(await findGuestThings(SOMEONE_ELSE, storage)).toEqual({ ...NOTHING, open: true }); // Still the guest's.
  });

  it("does not replace the account's plan, not even one this phone has not seen yet", async () => {
    const phone = await phoneOf(ME);
    await addGuestThings(ME, async () => accountPlan, phone);
    expect(focuses(phone.plans)).toEqual(["Legs"]);
    expect(built(phone.plans)).toEqual(["Hotel room"]);
    expect(await findGuestThings(SOMEONE_ELSE, storage)).toEqual({ ...NOTHING, plan: true }); // Still the guest's.
  });

  it("stays the guest's when the account does not answer", async () => {
    const phone = await phoneOf(ME);
    await expect(addGuestThings(ME, () => Promise.reject(new Error("offline")), phone)).rejects.toThrow("offline");
    expect(await findGuestThings(ME, storage)).toEqual(things);
    expect(focuses(phone.plans)).toBeUndefined();
  });

  it("is never lost or doubled when the app is closed halfway", async () => {
    const before = new Map(data);
    for (let writes = 0; writes < 22; writes++) {
      data.clear();
      before.forEach((value, key) => data.set(key, value));
      writesLeft = Infinity;
      const phone = await phoneOf(ME);
      writesLeft = writes;
      await addGuestThings(ME, noPlan, phone).catch(() => {});

      writesLeft = Infinity;
      const again = await phoneOf(ME);
      await addGuestThings(ME, noPlan, again);
      expect(await ids(ME), `closed after ${writes} writes`).toEqual(["w1", "run"]);
      expect(focuses(again.plans), `closed after ${writes} writes`).toEqual(["Push"]);
      expect(built(again.plans), `closed after ${writes} writes`).toEqual(["Hotel room"]);
      expect(again.workouts.getState().session, `closed after ${writes} writes`).toEqual(started);
      expect(data.has("@training/v1/guest/active"), `closed after ${writes} writes`).toBe(false);
      expect(await loadBodyLog(storage, ME), `closed after ${writes} writes`).toEqual([weighed]);
    }
  });
});

describe("a guest from an earlier version", () => {
  beforeEach(() => {
    data.delete("@training/v1/guest/active");
    data.delete("@training/v1/guest/plan");
    data.delete("@training/v1/guest/custom");
    data.set("@guest_workout_plan", JSON.stringify({ schedule: [monday, own] }));
  });
  const reopened = async (owner: typeof ME) => (await phoneOf(owner)).plans;

  it("brings the old plan and own workouts along, also at the next launch", async () => {
    await addGuestThings(ME, noPlan, await phoneOf(ME));
    const next = await reopened(ME);
    expect(focuses(next)).toEqual(["Push"]);
    expect(built(next)).toEqual(["Hotel room"]);
  });

  it("does not bring back an own workout they had removed", async () => {
    data.set("@training/v1/guest/custom", "[]");
    await addGuestThings(ME, noPlan, await phoneOf(ME));
    expect(built(await reopened(ME))).toEqual([]);
  });

  it("keeps the old plan as the guest's when the account has its own", async () => {
    await addGuestThings(ME, async () => accountPlan, await phoneOf(ME));
    expect(focuses(await reopened(ME))).toEqual(["Legs"]);
    expect(await findGuestThings(SOMEONE_ELSE, storage)).toEqual({ ...NOTHING, plan: true });
  });
});
