import { beforeEach, describe, expect, it, vi } from "vitest";

const phone = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (k: string) => phone.get(k) ?? null,
    setItem: async (k: string, v: string) => void phone.set(k, v),
    removeItem: async (k: string) => void phone.delete(k),
    getAllKeys: async () => [...phone.keys()],
    multiGet: async (ks: string[]) => ks.map((k) => [k, phone.get(k) ?? null]),
    multiSet: async (ps: [string, string][]) => ps.forEach(([k, v]) => phone.set(k, v)),
    multiRemove: async (ks: string[]) => ks.forEach((k) => phone.delete(k)),
  },
}));

import {
  deleteTypedWorkout,
  keepAccountWorkouts,
  loadLogEntries,
  loadPastWorkouts,
  loadPreviousSets,
  loadSessions,
  moveEarlierData,
  onHistoryChange,
  saveTypedWorkout,
  type AccountWorkout,
} from "@/lib/training/history";
import { openTrainingFor, trainingStorage } from "@/lib/training/runtime";
import type { CompletedWorkout } from "@/lib/training/session";
import { writeCompleted } from "@/lib/training/store";

const done = (id: string, day: string, weight: number, unit: "kg" | "lb" = "kg"): CompletedWorkout => ({
  schemaVersion: 1,
  id,
  title: "Push Day",
  dayName: "Monday",
  source: { kind: "plan", planId: 1, dayName: "Monday" },
  unit,
  localDate: day,
  timezone: "Europe/London",
  startedAt: `${day}T18:00:00.000Z`,
  endedAt: `${day}T18:40:00.000Z`,
  durationMinutes: 40,
  exercises: [
    {
      exerciseId: "ex:bench-press",
      name: "Bench Press",
      plannedSets: 2,
      sets: [8, 6].map((reps) => ({ weight, reps, seconds: null, effort: null, loggedAt: null })),
    },
  ],
});
const typed = (id: string, day: string) => ({
  id,
  workout: { type: "running" as const, startDate: `${day}T07:00:00.000Z`, endDate: `${day}T07:30:00.000Z`, durationMinutes: 30, caloriesBurned: 330, title: "Morning run" },
  savedToHealthPlatform: false,
  platform: "none",
  loggedAt: `${day}T07:31:00.000Z`,
});

/** What earlier versions of the app left on the phone. */
function earlierData() {
  phone.set(
    "@workout_sessions_local",
    JSON.stringify([
      { dayName: "Friday", focus: "Legs", completedExercisesJson: '["Squat","Leg Press"]', durationMinutes: 50, completedAt: "2026-12-18T18:00:00.000Z" },
      { date: "2026-12-19", type: "running", duration: 30, calories: 330 }, // The copy a typed-in workout left behind.
    ]),
  );
  phone.set("@workout_log_history", JSON.stringify([typed("old-run", "2026-12-19")]));
  phone.set(
    "@workout_progression_history",
    JSON.stringify({ squat: { sessions: [{ exerciseName: "Squat", completedSets: 3, weight: 80, reps: 5 }] } }),
  );
}

beforeEach(async () => {
  phone.clear();
  await openTrainingFor("guest");
  phone.clear();
});

describe("past workouts", () => {
  it("shows guided, typed-in and earlier workouts together, newest first, once each", async () => {
    earlierData();
    await writeCompleted(trainingStorage, "guest", [done("new", "2026-12-21", 60)]);
    await saveTypedWorkout(typed("new-run", "2026-12-22"));
    const all = await loadPastWorkouts();
    expect(all.map((w) => [w.source, w.title])).toEqual([
      ["typed", "Morning run"],
      ["player", "Push Day"],
      ["typed", "Morning run"],
      ["earlier", "Legs"],
    ]);
    expect(all[3].exercises.map((ex) => [ex.exerciseId, ex.sets])).toEqual([["ex:squat", null], ["ex:leg-press", null]]);
  });

  it("gives older screens names, sets and volume in kg", async () => {
    await writeCompleted(trainingStorage, "guest", [done("new", "2026-12-21", 100, "lb")]);
    const [session] = await loadSessions();
    expect(JSON.parse(session.completedExercisesJson)).toEqual(["Bench Press"]);
    expect(session.volumeKg).toBe(Math.round(45.25 * 14));
    const [entry] = await loadLogEntries();
    expect(JSON.parse(entry.workout.completedExercisesJson)[0].logs[0]).toEqual({ weight: "45.25", reps: "8", completed: true });
  });

  it("ignores damaged entries instead of failing", async () => {
    phone.set("@workout_sessions_local", '[null, {"completedAt":"nonsense"}, {"completedAt":"2026-12-18T18:00:00Z","completedExercisesJson":"{"}]');
    phone.set("@workout_log_history", "not json");
    phone.set("@training/v1/guest/typed/broken", '{"loggedAt":"2026-12-18T18:00:00Z"}');
    phone.set("@workout_progression_history", '{"squat":null}');
    expect(await loadPastWorkouts()).toHaveLength(1);
    expect(await loadPreviousSets()).toEqual({});
  });

  it("deletes a typed-in workout from whichever store holds it", async () => {
    earlierData();
    await saveTypedWorkout(typed("new-run", "2026-12-22"));
    await deleteTypedWorkout("old-run");
    await deleteTypedWorkout("new-run");
    expect((await loadPastWorkouts()).map((w) => w.source)).toEqual(["earlier"]);
  });
});

describe("earlier data on a shared phone", () => {
  it("belongs to the first person after the update, and nobody else", async () => {
    earlierData();
    await openTrainingFor("user:1");
    expect(await loadPastWorkouts()).toHaveLength(2);
    await openTrainingFor("user:2");
    expect(await loadPastWorkouts()).toEqual([]);
    expect(await loadPreviousSets()).toEqual({});
    await openTrainingFor("user:1");
    expect(await loadPastWorkouts()).toHaveLength(2);
  });

  it("follows a guest into their account", async () => {
    earlierData();
    await loadPastWorkouts("guest");
    await moveEarlierData(trainingStorage, "guest", "user:1");
    expect(await loadPastWorkouts("user:1")).toHaveLength(2);
    expect(await loadPastWorkouts("guest")).toEqual([]);
  });

  it("cannot be moved by someone it does not belong to", async () => {
    earlierData();
    await loadPastWorkouts("user:1");
    await moveEarlierData(trainingStorage, "guest", "user:2");
    expect(await loadPastWorkouts("user:2")).toEqual([]);
  });
});

describe("last time's sets", () => {
  it("come from the most recent workout, then from earlier versions", async () => {
    earlierData();
    await writeCompleted(trainingStorage, "guest", [done("a", "2026-12-14", 60), done("b", "2026-12-21", 62.5)]);
    const previous = await loadPreviousSets();
    expect(previous["ex:bench-press"].sets).toEqual([
      { weight: 62.5, reps: 8, seconds: null },
      { weight: 62.5, reps: 6, seconds: null },
    ]);
    expect(previous["ex:squat"]).toEqual({ unit: "kg", sets: Array(3).fill({ weight: 80, reps: 5, seconds: null }) });
  });
});

describe("workouts in the account", () => {
  const inAccount = (day: string, over: Partial<AccountWorkout> = {}): AccountWorkout => ({
    operationId: null, dayName: "Monday", focus: "Push Day", completedExercisesJson: '["Bench Press"]', durationMinutes: 40, completedAt: `${day}T19:05:00.000Z`, ...over,
  });
  const ME = "user:1" as const;
  const mine = async () => (await loadPastWorkouts(ME)).map((w) => [w.localDate, w.source, w.inAccount]);

  it("are shown next to this phone's own, each once, also without a connection", async () => {
    await writeCompleted(trainingStorage, ME, [done("a", "2026-12-21", 60), done("b", "2026-12-14", 60)]);
    await keepAccountWorkouts(trainingStorage, ME, [
      inAccount("2026-12-21", { operationId: "a", focus: "Renamed" }),
      inAccount("2026-12-14"), // Sent by an older version, which had no ids.
      inAccount("2026-12-07"),
      inAccount("2026-11-30", { operationId: "other-phone" }),
    ]);
    expect(await mine()).toEqual([
      ["2026-12-21", "player", true],
      ["2026-12-14", "player", true],
      ["2026-12-07", "account", true],
      ["2026-11-30", "account", true],
    ]);
    expect((await loadPastWorkouts(ME))[2].exercises).toEqual([{ exerciseId: "ex:bench-press", name: "Bench Press", sets: null }]);
  });

  it("does not claim that a workout is there before it is", async () => {
    await writeCompleted(trainingStorage, ME, [done("sent", "2026-12-21", 60), done("waiting", "2026-12-22", 60)]);
    await trainingStorage.removeItem("@training/v1/user:1/outbox/sent");
    await openTrainingFor(ME);
    await saveTypedWorkout(typed("run", "2026-12-23"));
    expect(await mine()).toEqual([
      ["2026-12-23", "typed", false],
      ["2026-12-22", "player", false],
      ["2026-12-21", "player", true],
    ]);
  });

  it("are not a guest's, or anyone else's", async () => {
    await keepAccountWorkouts(trainingStorage, ME, [inAccount("2026-12-21")]);
    await writeCompleted(trainingStorage, "guest", [done("g", "2026-12-20", 60)]);
    expect((await loadPastWorkouts("guest")).map((w) => [w.id, w.inAccount])).toEqual([["g", false]]);
    expect(await loadPastWorkouts("user:2")).toEqual([]);
  });

  it("tells the screens only when something changed", async () => {
    const heard = vi.fn();
    const stop = onHistoryChange(heard);
    await keepAccountWorkouts(trainingStorage, ME, [inAccount("2026-12-21")]);
    await keepAccountWorkouts(trainingStorage, ME, [inAccount("2026-12-21")]);
    stop();
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
