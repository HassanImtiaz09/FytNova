import { describe, expect, it } from "vitest";
import { getAllExercises } from "@/lib/exercise-data";
import {
  describeTarget,
  estimateMinutes,
  isRestDay,
  normalizeExercise,
  normalizeSession,
  parseRestSeconds,
  parseSets,
  parseTarget,
  planDayFor,
} from "@/lib/training/plan-parser";
import { exerciseIdFor, findCatalogueExercise } from "@/lib/training/exercise-identity";

describe("parseSets", () => {
  it("gives server plans real set rows", () => {
    // Regression: Array.from({ length: "4x8" }) made no rows, so AI plans could not be logged.
    expect(parseSets("4x8")).toEqual({ setCount: 4, target: { kind: "reps", min: 8, max: 8 } });
  });

  it.each([
    ["3x8-12", 3, { kind: "reps", min: 8, max: 12 }],
    ["3 x 10", 3, { kind: "reps", min: 10, max: 10 }],
    ["4×6", 4, { kind: "reps", min: 6, max: 6 }],
    ["3 sets of 12", 3, { kind: "reps", min: 12, max: 12 }],
    ["3xMax", 3, { kind: "max" }],
    ["3xAMRAP", 3, { kind: "max" }],
    ["3x30s", 3, { kind: "time", minSeconds: 30, maxSeconds: 30 }],
    ["3x10 each side", 3, { kind: "reps", min: 10, max: 10 }],
    ["20-30min", 1, { kind: "time", minSeconds: 1200, maxSeconds: 1800 }],
    ["10min", 1, { kind: "time", minSeconds: 600, maxSeconds: 600 }],
    ["tonight", 1, { kind: "open" }],
  ])("reads %s", (text, setCount, target) => {
    expect(parseSets(text)).toEqual({ setCount, target });
  });

  it("uses a separate reps field when there is one", () => {
    expect(parseSets(3, "8-10")).toEqual({ setCount: 3, target: { kind: "reps", min: 8, max: 10 } });
    expect(parseSets("4", 12)).toEqual({ setCount: 4, target: { kind: "reps", min: 12, max: 12 } });
  });

  it("never returns zero, negative or runaway set counts", () => {
    expect(parseSets(0).setCount).toBe(3);
    expect(parseSets(-2).setCount).toBe(3);
    expect(parseSets(NaN).setCount).toBe(3);
    expect(parseSets("500x1").setCount).toBe(20);
    expect(parseSets(undefined).setCount).toBe(3);
  });
});

describe("parseTarget and parseRestSeconds", () => {
  it("does not mistake words for time units", () => {
    expect(parseTarget("8 slow")).toEqual({ kind: "reps", min: 8, max: 8 });
    expect(parseTarget("")).toEqual({ kind: "open" });
    expect(parseTarget(null)).toEqual({ kind: "open" });
  });

  it.each([["90s", 90], ["2 min", 120], ["1:30", 90], [75, 75], ["60", 60], ["", null], [undefined, null], ["0s", null], ["1.5 min", 90]])(
    "reads rest %s",
    (value, expected) => {
      expect(parseRestSeconds(value)).toBe(expected);
    },
  );
});

describe("exercise identity", () => {
  it.each([
    ["Bench Press", "ex:bench-press"],
    ["barbell bench press", "ex:bench-press"],
    ["Pull-ups", "ex:pull-up"],
    ["Pullup", "ex:pull-up"],
    ["Bent-over Row", "ex:bent-over-row"],
    ["DB Flies", "ex:dumbbell-fly"],
    ["Barbell Squats", "ex:squat"],
    ["Triceps Pushdown", "ex:tricep-pushdown"],
    ["Lat Pull-Down", "ex:lat-pulldown"],
    ["Press-ups", "ex:push-up"],
    ["T-Bar Row", "ex:tbar-row"],
    ["Bicycle Crunches", "ex:bicycle-crunch"],
    ["RDL", "ex:romanian-deadlift"],
  ])("recognises %s", (name, id) => {
    expect(exerciseIdFor(name)).toBe(id);
  });

  it("keeps variations separate instead of guessing from part of the name", () => {
    expect(exerciseIdFor("Paused Bench Press")).toBe("custom:paused-bench-press");
    expect(exerciseIdFor("Weighted Pull-ups")).toBe("custom:weighted-pull-up");
    expect(findCatalogueExercise("Press")).toBeNull();
  });

  it("gives unknown exercises one stable id", () => {
    expect(exerciseIdFor("Zercher Carry (heavy)")).toBe(exerciseIdFor("zercher carry - heavy"));
    expect(exerciseIdFor("!!!")).toBe("custom:exercise");
  });

  it("finds every catalogue exercise by its own name", () => {
    for (const ex of getAllExercises()) expect(findCatalogueExercise(ex.name)?.key).toBe(ex.key);
  });
});

describe("normalizeSession", () => {
  const day = {
    day: "Monday",
    focus: "Push Day",
    isRest: false,
    exercises: [
      { name: "Bench Press", sets: "4x8", rest: "90s", notes: "" },
      { name: "  ", sets: "3x10" },
      { name: "Shoulder Press", sets: 3, reps: "10", rest: "75s", notes: "Slow down" },
    ],
  };

  it("keeps usable exercises and drops nameless ones", () => {
    const session = normalizeSession(day, 7);
    expect(session?.planId).toBe(7);
    expect(session?.title).toBe("Push Day");
    expect(session?.exercises.map((e) => [e.name, e.setCount, e.restSeconds, e.notes])).toEqual([
      ["Bench Press", 4, 90, null],
      ["Shoulder Press", 3, 75, "Slow down"],
    ]);
  });

  it("survives missing data", () => {
    expect(normalizeSession(null)).toBeNull();
    expect(normalizeSession({})).toMatchObject({ dayName: "Workout", title: "Workout", exercises: [] });
    expect(normalizeExercise("Plank")).toMatchObject({ name: "Plank", setCount: 3, target: { kind: "open" } });
  });
});

describe("rest days and today's entry", () => {
  const schedule = [
    { day: "Monday", focus: "Push", isRest: false, exercises: [{ name: "Bench Press", sets: "4x8" }] },
    { day: "Wed", focus: "Rest & Recovery", isRest: true, exercises: [{ name: "Light Walk", sets: "20-30min" }] },
  ];

  it("knows a rest day even when it lists light activity", () => {
    expect(isRestDay(schedule[1])).toBe(true);
    expect(isRestDay(schedule[0])).toBe(false);
    expect(isRestDay({ focus: "Active recovery", exercises: [{ name: "Walk" }] })).toBe(true);
    // An explicit training day stays one, whatever its title says.
    expect(isRestDay({ focus: "Off-season power", isRest: false, exercises: [{ name: "Squat" }] })).toBe(false);
  });

  it("matches the weekday and never substitutes another day", () => {
    expect(planDayFor(schedule, new Date(2026, 11, 21, 9))?.focus).toBe("Push"); // Monday
    expect(planDayFor(schedule, new Date(2026, 11, 23, 9))?.focus).toBe("Rest & Recovery"); // Wednesday
    expect(planDayFor(schedule, new Date(2026, 11, 25, 9))).toBeNull(); // Friday: nothing planned
    expect(planDayFor(undefined, new Date())).toBeNull();
  });
});

describe("labels", () => {
  it("describes targets in plain text", () => {
    expect(describeTarget(3, { kind: "reps", min: 10, max: 10 })).toBe("3 × 10");
    expect(describeTarget(4, { kind: "reps", min: 8, max: 12 })).toBe("4 × 8–12");
    expect(describeTarget(3, { kind: "max" })).toBe("3 × max");
    expect(describeTarget(1, { kind: "time", minSeconds: 1200, maxSeconds: 1800 })).toBe("20–30 min");
    expect(describeTarget(3, { kind: "time", minSeconds: 45, maxSeconds: 45 })).toBe("3 × 45 sec");
    expect(describeTarget(1, { kind: "open" })).toBe("1 set");
  });

  it("estimates length in five-minute steps and says nothing for an empty session", () => {
    const session = normalizeSession({
      exercises: [
        { name: "Bench Press", sets: "4x8", rest: "90s" },
        { name: "Row", sets: "3x10", rest: "75s" },
      ],
    });
    const minutes = estimateMinutes(session!.exercises);
    expect(minutes % 5).toBe(0);
    expect(minutes).toBeGreaterThanOrEqual(10);
    expect(minutes).toBeLessThanOrEqual(20);
    expect(estimateMinutes([])).toBe(0);
  });
});
