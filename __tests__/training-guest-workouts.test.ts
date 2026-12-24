import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));

import { loadBodyLog } from "@/lib/progress/body-log";
import { addGuestWorkouts, countGuestWorkouts, leaveGuestWorkouts } from "@/lib/training/guest-workouts";
import { loadPastWorkouts } from "@/lib/training/history";
import { PlanStore } from "@/lib/training/plan-store";
import { listOutbox, type KeyValueStorage } from "@/lib/training/store";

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

const weighed = { id: "b1", at: "2026-12-21T07:00:00.000Z", weightKg: 78.4 };

let data: Map<string, string>;
/** How many more writes work before the app "dies". */
let writesLeft: number;
let storage: KeyValueStorage;

beforeEach(() => {
  writesLeft = Infinity;
  data = new Map([
    ["@training/v1/earlier-owner", "guest"],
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

async function plansOf(owner: typeof ME | typeof SOMEONE_ELSE): Promise<PlanStore> {
  const plans = new PlanStore(storage);
  await plans.open(owner);
  return plans;
}
const ids = async (owner: "guest" | typeof ME) => (await loadPastWorkouts(owner, storage)).map((w) => w.id);

describe("workouts done before signing in", () => {
  it("stay the guest's until the person says they are theirs", async () => {
    expect(await countGuestWorkouts(ME, storage)).toEqual({ workouts: 2, checkIns: 1 });
    expect(await ids(ME)).toEqual([]);
  });

  it("are not asked about again after saying no, but another account still is", async () => {
    await leaveGuestWorkouts(ME, storage);
    expect(await countGuestWorkouts(ME, storage)).toEqual({ workouts: 0, checkIns: 0 });
    expect(await countGuestWorkouts(SOMEONE_ELSE, storage)).toEqual({ workouts: 2, checkIns: 1 });
    expect(await ids("guest")).toEqual(["w1", "run"]);
  });

  it("move with the plan and own workouts, and are queued for backup", async () => {
    const plans = await plansOf(ME);
    await addGuestWorkouts(ME, storage, plans);
    expect(await ids(ME)).toEqual(["w1", "run"]);
    expect(await ids("guest")).toEqual([]);
    expect((await listOutbox(storage, ME)).map((row) => row.id)).toEqual(["w1"]);
    const { plan, custom } = plans.getState();
    expect(plan?.schedule.map((day) => day.focus)).toEqual(["Push"]);
    expect(custom.map((workout) => workout.day.day)).toEqual(["Hotel room"]);
    expect(await countGuestWorkouts(ME, storage)).toEqual({ workouts: 0, checkIns: 0 });
  });

  it("do not replace a plan the account already has", async () => {
    const plans = await plansOf(ME);
    await plans.savePlan({ id: 3, schedule: [{ day: "Friday", focus: "Legs", exercises: [] }] });
    await addGuestWorkouts(ME, storage, plans);
    expect(plans.getState().plan?.id).toBe(3);
  });

  it("are never lost or doubled when the app is closed halfway", async () => {
    const before = new Map(data);
    for (let writes = 0; writes < 14; writes++) {
      data.clear();
      before.forEach((value, key) => data.set(key, value));
      writesLeft = Infinity;
      const plans = await plansOf(ME);
      writesLeft = writes;
      await addGuestWorkouts(ME, storage, plans).catch(() => {});

      writesLeft = Infinity;
      const again = await plansOf(ME);
      await addGuestWorkouts(ME, storage, again);
      expect(await ids(ME), `closed after ${writes} writes`).toEqual(["w1", "run"]);
      expect(again.getState().custom, `closed after ${writes} writes`).toHaveLength(1);
      expect(await loadBodyLog(storage, ME), `closed after ${writes} writes`).toEqual([weighed]);
    }
  });
});
