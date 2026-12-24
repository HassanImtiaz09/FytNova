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
  loadLogEntries,
  loadPastWorkouts,
  loadPreviousSets,
  loadSessions,
  moveEarlierData,
  onlyOnServer,
  saveTypedWorkout,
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
    expect(await loadPastWorkouts()).toHaveLength(1);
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

describe("workouts on the server", () => {
  it("are added only when this phone does not have them", async () => {
    await writeCompleted(trainingStorage, "guest", [done("a", "2026-12-21", 60)]);
    const local = await loadSessions();
    const server = [
      { operationId: "a", completedAt: "2026-12-21T18:40:00.000Z", durationMinutes: 40, completedExercisesJson: "[]" },
      { operationId: null, completedAt: "2026-12-21T18:41:00.000Z", durationMinutes: 40, completedExercisesJson: '["Bench Press"]' },
      { operationId: "other-phone", completedAt: "2026-12-20T18:40:00.000Z", durationMinutes: 40, completedExercisesJson: "[]" },
      { operationId: null, completedAt: "2026-12-01T18:40:00.000Z", durationMinutes: 25, completedExercisesJson: "[]" },
    ];
    expect(onlyOnServer(server, local).map((s) => s.completedAt)).toEqual(["2026-12-20T18:40:00.000Z", "2026-12-01T18:40:00.000Z"]);
  });
});
