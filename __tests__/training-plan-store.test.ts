import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));

import { normalizeSession } from "../lib/training/plan-parser";
import { adjustForEnergy, buildWeek, PlanStore, readPlan, splitSchedule, weekdayOf, weekStartOf, replaceExercise } from "../lib/training/plan-store";
import type { KeyValueStorage } from "../lib/training/store";

function memory(seed: Record<string, string> = {}): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => void data.set(key, value),
    removeItem: async (key) => void data.delete(key),
    getAllKeys: async () => [...data.keys()],
    multiGet: async (keys) => keys.map((key) => [key, data.get(key) ?? null] as const),
    multiSet: async (pairs) => pairs.forEach(([key, value]) => data.set(key, value)),
    multiRemove: async (keys) => keys.forEach((key) => data.delete(key)),
  };
}

const press = { name: "Bench Press", sets: "4x8", rest: "90s" };
const run = { name: "Easy Run", sets: "20-30min" };
const week = [
  { day: "Monday", focus: "Push", exercises: [press, press, press, press] },
  { day: "Tuesday", focus: "Rest", isRest: true, exercises: [] },
  { day: "Wednesday", focus: "Run", exercises: [run] },
  { day: "Friday", focus: "Pull", exercises: [press] },
];
const own = { day: "Hotel room", focus: "chest", exercises: [press] };
// Wednesday 23 December 2026, local time.
const wednesday = new Date(2026, 11, 23, 9, 0);

describe("reading a plan", () => {
  it("understands weekdays however the plan writer labels them", () => {
    expect(["Monday", "mon", "Day 1", "Sunday", "day 7"].map(weekdayOf)).toEqual([0, 0, 0, 6, 6]);
    expect(["Hotel room", "Monster legs", "Day 9", ""].map(weekdayOf)).toEqual([null, null, null, null]);
  });

  it("separates the person's own workouts from the plan", () => {
    const { days, custom } = splitSchedule([...week, own, null]);
    expect(days.map((d) => d.day)).toEqual(["Monday", "Tuesday", "Wednesday", "Friday"]);
    expect(custom).toEqual([own]);
  });

  it("reads the day from a label with the focus in it, and keeps a day it already has as an own workout", () => {
    const labels = ["Monday - Push", "Tue: Pull", "Day 3 – Legs", "Thursday (light)", "Monday: Arms", "Leg day - heavy"];
    const { days, custom } = splitSchedule(labels.map((day) => ({ day, exercises: [press] })));
    expect(days.map((d) => d.day)).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday"]);
    expect(custom.map((d) => d.day)).toEqual(["Monday: Arms", "Leg day - heavy"]);
  });
});

describe("a plan from an earlier version", () => {
  const swapped = week.map((day) => (day.day === "Monday" ? { ...day, focus: "Swapped" } : day));
  // Changes and own workouts only ever reached the second of these.
  const before = { "@cached_workout_plan": JSON.stringify({ schedule: week }), "@guest_workout_plan": JSON.stringify({ schedule: [...swapped, own] }) };
  const names = (list: { day: { day?: string } }[]) => list.map((workout) => workout.day.day);

  it("is carried over with its changes, for its owner only", async () => {
    const storage = memory(before);
    const mine = await readPlan(storage, "guest");
    expect(mine.plan?.schedule.map((day) => day.focus)).toEqual(["Swapped", "Rest", "Run", "Pull"]);
    expect(names(mine.custom)).toEqual(["Hotel room"]);
    expect(await readPlan(storage, "user:7")).toEqual({ plan: null, custom: [] });
  });

  it("is still there at the next launch after an own workout was added", async () => {
    const storage = memory(before);
    const store = new PlanStore(storage);
    await store.open("guest");
    await store.addCustom({ day: "Garden", exercises: [press] });
    const next = await readPlan(storage, "guest");
    expect(next.plan?.schedule).toHaveLength(4);
    expect(names(next.custom)).toEqual(["Hotel room", "Garden"]);
  });

  it("leaves its own workouts in place when the plan is replaced", async () => {
    const storage = memory(before);
    const store = new PlanStore(storage);
    await store.open("guest");
    await store.savePlan({ schedule: week.slice(0, 1) });
    const next = await readPlan(storage, "guest");
    expect(next.plan?.schedule).toHaveLength(1);
    expect(names(next.custom)).toEqual(["Hotel room"]);
  });

  it("does not bring back an own workout that was removed", async () => {
    const storage = memory(before);
    const store = new PlanStore(storage);
    await store.open("guest");
    await store.removeCustom(store.getState().custom[0].id);
    expect((await readPlan(storage, "guest")).custom).toEqual([]);
  });
});

describe("when the phone's storage does not answer", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** Fails this many reads first. */
  function failing(times: number) {
    const storage = memory({ "@training/v1/guest/plan": JSON.stringify({ id: null, schedule: week, insight: null, savedAt: "" }) });
    const read = storage.getItem;
    storage.getItem = async (key) => {
      if (times-- > 0) throw new Error("database is locked");
      return read(key);
    };
    return storage;
  }

  it("tries again before giving up", async () => {
    const store = new PlanStore(failing(2));
    const opened = store.open("guest");
    await vi.runAllTimersAsync();
    await opened;
    expect(store.getState().plan?.schedule).toHaveLength(4);
  });

  it("never takes that for having no plan, and reads it when asked again", async () => {
    const store = new PlanStore(failing(8));
    const opened = store.open("guest").catch((error: Error) => error.message);
    const added = store.addCustom(own).catch(() => "not added");
    await vi.runAllTimersAsync();
    expect(await opened).toBe("database is locked");
    expect(await added).toBe("not added");
    expect(store.getState().ready).toBe(false);
    await vi.runAllTimersAsync();
    const again = store.open("guest");
    await vi.runAllTimersAsync();
    await again;
    expect(store.getState()).toMatchObject({ ready: true, custom: [] });
    expect(store.getState().plan?.schedule).toHaveLength(4);
  });
});

describe("PlanStore", () => {
  it("keeps custom workouts when the plan is rebuilt", async () => {
    const storage = memory();
    const store = new PlanStore(storage);
    await store.open("guest");
    await store.addCustom(own);
    await store.savePlan({ schedule: week });
    await store.savePlan({ schedule: week.slice(0, 1) });
    const reopened = new PlanStore(storage);
    await reopened.open("guest");
    expect(reopened.getState().custom.map((w) => w.day.day)).toEqual(["Hotel room"]);
    expect(reopened.getState().plan?.schedule).toHaveLength(1);
  });

  it("keeps changes to the account's plan until the account has a newer one", async () => {
    const store = new PlanStore(memory());
    await store.open("user:7");
    await store.adoptServerPlan({ id: 1, schedule: week, createdAt: "2026-12-01T09:00:00Z" });
    await store.updateDay("Monday", (day) => ({ ...day, focus: "Swapped" }));
    await store.adoptServerPlan({ id: 1, schedule: week, createdAt: "2026-12-01T09:00:00Z" });
    expect(store.getState().plan?.schedule[0].focus).toBe("Swapped");
    const later = new Date(Date.now() + 60_000);
    await store.adoptServerPlan({ id: 2, schedule: week, createdAt: later });
    expect(store.getState().plan?.schedule[0].focus).toBe("Push");
  });

  it("does not let an older account plan replace one made on this phone", async () => {
    const store = new PlanStore(memory());
    await store.open("user:7");
    await store.savePlan({ schedule: week.slice(0, 1) });
    await store.adoptServerPlan({ id: 1, schedule: week, createdAt: "2026-12-01T09:00:00Z" });
    expect(store.getState().plan).toMatchObject({ id: null });
    expect(store.getState().plan?.schedule).toHaveLength(1);
  });

  it("never shows one person's plan to another", async () => {
    const store = new PlanStore(memory());
    await store.open("user:7");
    await store.savePlan({ schedule: week });
    await store.open("user:8");
    expect(store.getState()).toMatchObject({ owner: "user:8", ready: true, plan: null, custom: [] });
  });

  it("says it is building only while it is, also when that fails", async () => {
    const store = new PlanStore(memory());
    await store.open("guest");
    const seen: boolean[] = [];
    store.subscribe(() => seen.push(store.getState().building));
    await expect(store.build(async () => { throw new Error("no connection"); })).rejects.toThrow("no connection");
    expect(seen).toEqual([true, false]);
    await store.build(async () => ({ schedule: week }));
    expect(store.getState()).toMatchObject({ building: false, plan: { schedule: [{ focus: "Push" }, {}, {}, {}] } });
  });

  it("refuses an empty plan instead of wiping the good one", async () => {
    const store = new PlanStore(memory());
    await store.open("guest");
    await store.savePlan({ schedule: week });
    await expect(store.savePlan({ schedule: [] })).rejects.toThrow();
    expect(store.getState().plan?.schedule).toHaveLength(4);
  });

  it("forgets last week's ticks", async () => {
    const storage = memory();
    const store = new PlanStore(storage);
    await store.open("guest");
    await store.markDay("Monday", true, new Date(2020, 0, 6));
    const reopened = new PlanStore(storage);
    await reopened.open("guest");
    expect(reopened.getState().week.marked).toEqual({});
  });
});

describe("the week", () => {
  const plan = { id: null, schedule: week, insight: null, savedAt: "" };

  it("starts on Monday, also on a Sunday and across a clock change", () => {
    expect(weekStartOf(wednesday)).toBe("2026-12-21");
    expect(weekStartOf(new Date(2026, 11, 27, 23, 59))).toBe("2026-12-21");
    expect(weekStartOf(new Date(2026, 2, 29, 12))).toBe("2026-03-23");
  });

  it("counts this week's workouts and nothing from before", () => {
    const view = buildWeek(
      plan,
      [
        { dayName: "Monday", localDate: "2026-12-21" },
        { dayName: "Walk", localDate: "2026-12-22" },
        { dayName: "Friday", localDate: "2026-12-18" },
      ],
      {},
      wednesday,
    );
    expect(view.planned).toBe(3);
    expect(view.finished).toBe(2);
    expect(view.days.filter((d) => d.done).map((d) => d.name)).toEqual(["Monday"]);
    expect(view.today.name).toBe("Wednesday");
    expect(view.today.session?.title).toBe("Run");
  });

  it("does not count a day twice when it was trained and ticked", () => {
    const view = buildWeek(plan, [{ dayName: "Monday", localDate: "2026-12-21" }], { Monday: true, Wednesday: true }, wednesday);
    expect(view.finished).toBe(2);
  });

  it("shows nothing for a day the plan does not mention", () => {
    const view = buildWeek(plan, [], {}, new Date(2026, 11, 24, 9));
    expect(view.today).toMatchObject({ name: "Thursday", session: null, done: false });
  });
});

describe("adjusting for energy", () => {
  const push = normalizeSession(week[0])!;
  it("does less when energy is low and never less than two sets", () => {
    const low = adjustForEnergy(push, "low");
    expect(low.exercises).toHaveLength(3);
    expect(low.exercises.every((ex) => ex.setCount === 3)).toBe(true);
    expect(adjustForEnergy(low, "low").exercises[0].setCount).toBe(2);
  });
  it("adds a set when energy is high, but does not double a run", () => {
    expect(adjustForEnergy(push, "high").exercises[0].setCount).toBe(5);
    expect(adjustForEnergy(normalizeSession(week[2])!, "high").exercises[0].setCount).toBe(1);
  });
  it("leaves the plan alone otherwise", () => {
    expect(adjustForEnergy(push, "normal")).toBe(push);
    expect(adjustForEnergy(push, undefined)).toBe(push);
  });
});

describe("replaceExercise", () => {
  it("swaps the exercise that was tapped, even when unusable entries come before it", () => {
    const day = { day: "Monday", exercises: [{ sets: 3 }, { name: "Bench Press", sets: "4x8", rest: "90s", notes: "Elbows in" }, "Plank"] };
    const swapped = replaceExercise(day, 0, "Push Up");
    expect(swapped.exercises![1]).toMatchObject({ name: "Push Up", sets: "4x8", rest: "90s", notes: "", muscleGroup: "chest" });
    expect(swapped.exercises![2]).toBe("Plank");
    expect(replaceExercise(day, 1, "Crunch").exercises![2]).toMatchObject({ name: "Crunch" });
    expect(replaceExercise(day, 9, "Push Up").exercises).toEqual(day.exercises);
  });

  it("asks for seconds from a held exercise and reps from a counted one", () => {
    const day = { day: "Monday", exercises: [{ name: "Crunch", sets: "3x15" }, { name: "Plank", sets: 3, reps: "30s" }] };
    expect(normalizeSession(replaceExercise(day, 0, "Plank"))!.exercises[0]).toMatchObject({ setCount: 3, target: { kind: "time", minSeconds: 30 } });
    expect(normalizeSession(replaceExercise(day, 1, "Crunch"))!.exercises[1]).toMatchObject({ setCount: 3, target: { kind: "reps", min: 10, max: 12 } });
  });
});
