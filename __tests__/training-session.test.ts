import { describe, expect, it } from "vitest";
import { normalizeSession } from "@/lib/training/plan-parser";
import {
  IDLE_LIMIT_MS,
  MAX_SETS,
  cleanValues,
  convertWeight,
  countAllSets,
  countLoggedSets,
  createSession,
  elapsedMs,
  isEverythingLogged,
  isForgotten,
  nextUp,
  reduceSession,
  restPhase,
  restRemainingMs,
  timedMs,
  toCompletedWorkout,
  type CreateSessionInput,
  type SessionEvent,
  type WorkoutSession,
} from "@/lib/training/session";

const START = Date.UTC(2026, 11, 24, 18, 0, 0);
const SEC = 1000;
const MIN = 60 * SEC;

const plan = normalizeSession(
  {
    day: "Thursday",
    focus: "Push Day",
    exercises: [
      { name: "Bench Press", sets: "3x8", rest: "90s" },
      { name: "Shoulder Press", sets: "2x10-12", rest: "60s" },
      { name: "Plank", sets: "1x45s" },
    ],
  },
  7,
)!;

function start(overrides: Partial<CreateSessionInput> = {}): WorkoutSession {
  return createSession({
    id: "w1",
    now: START,
    localDate: "2026-12-24",
    timezone: "Europe/London",
    unit: "kg",
    plan,
    defaultRest: () => 75,
    ...overrides,
  });
}

/** Applies events in order and returns the final session. */
function run(session: WorkoutSession, ...events: SessionEvent[]): WorkoutSession {
  return events.reduce(reduceSession, session);
}

const log = (exercise: string, set: number, at: number, values?: { weight?: number; reps?: number; seconds?: number }): SessionEvent => ({
  type: "logSet",
  at,
  exercise,
  set: `${exercise}:${set}`,
  values,
});

describe("starting a workout", () => {
  it("builds one row per planned set, with rest from the plan or the default", () => {
    const s = start();
    expect(s.exercises.map((ex) => [ex.exerciseId, ex.sets.length, ex.restSeconds])).toEqual([
      ["ex:bench-press", 3, 90],
      ["ex:dumbbell-shoulder-press", 2, 60],
      ["ex:plank", 1, 75],
    ]);
    expect(s.exercises[0].sets[0]).toMatchObject({ status: "planned", weight: null, reps: 8, seconds: null });
    expect(s.exercises[2].sets[0]).toMatchObject({ reps: null, seconds: 45 });
    expect(countAllSets(s)).toBe(6);
  });

  it("suggests last time's weight set by set, converted to the current unit", () => {
    const s = start({
      unit: "lb",
      previous: { "ex:bench-press": { unit: "kg", sets: [{ weight: 60, reps: 8, seconds: null }, { weight: 62.5, reps: 6, seconds: null }] } },
    });
    expect(s.exercises[0].sets.map((x) => x.weight)).toEqual([132.25, 137.75, 137.75]);
    expect(s.exercises[0].sets.map((x) => x.reps)).toEqual([8, 8, 8]); // The plan's target, not last time's reps.
    expect(s.exercises[0].previous).toHaveLength(2);
    expect(s.exercises[1].sets[0].weight).toBeNull();
  });
});

describe("logging sets", () => {
  it("logs the named set once, however many times it is tapped", () => {
    const once = run(start(), log("e1", 1, START + MIN, { weight: 60, reps: 8 }));
    const twice = reduceSession(once, log("e1", 1, START + MIN + 200, { weight: 60, reps: 8 }));
    expect(countLoggedSets(once)).toBe(1);
    expect(twice).toBe(once);
  });

  it("keeps unknown weight unknown instead of recording zero", () => {
    const s = run(start(), log("e1", 1, START + MIN));
    expect(s.exercises[0].sets[0]).toMatchObject({ status: "logged", weight: null, reps: 8 });
  });

  it("carries a new weight to straight sets but leaves a pyramid alone", () => {
    const straight = run(start(), log("e1", 1, START, { weight: 60 }));
    expect(straight.exercises[0].sets.map((x) => x.weight)).toEqual([60, 60, 60]);

    const previous = { "ex:bench-press": { unit: "kg" as const, sets: [60, 70, 80].map((weight) => ({ weight, reps: 8, seconds: null })) } };
    const pyramid = run(start({ previous }), log("e1", 1, START, { weight: 62.5 }));
    expect(pyramid.exercises[0].sets.map((x) => x.weight)).toEqual([62.5, 70, 80]);
  });

  it("follows what is typed in the end, not the numbers on the way there", () => {
    const typed = (weights: number[], ...boxes: (number | null)[]) => {
      const previous = { "ex:bench-press": { unit: "kg" as const, sets: weights.map((weight) => ({ weight, reps: 8, seconds: null })) } };
      const keys: SessionEvent[] = boxes.map((weight) => ({ type: "editSet", at: START, exercise: "e1", set: "e1:1", values: { weight } }));
      return run(start({ previous }), ...keys).exercises[0].sets.map((x) => x.weight);
    };
    expect(typed([80, 80, 80], 8, null, 7, 75)).toEqual([75, 75, 75]);
    expect(typed([80, 80, 80], null, 8, 82, 82.5)).toEqual([82.5, 82.5, 82.5]);
    expect(typed([100, 100, 100], 10, 1, null, 9, 95)).toEqual([95, 95, 95]);
    // The second set happens to weigh what the first one says half-way.
    expect(typed([60, 10, 60], 1, 10, 100)).toEqual([100, 10, 100]);
    // Emptied and left empty: the next sets keep their weight.
    expect(typed([80, 80, 80], 8, null)).toEqual([null, 80, 80]);
  });

  it("starts from what is there when an earlier set is typed over again later", () => {
    const edit = (set: number, weight: number): SessionEvent => ({ type: "editSet", at: START, exercise: "e1", set: `e1:${set}`, values: { weight } });
    const s = run(start(), edit(1, 6), edit(1, 60), edit(3, 5), edit(3, 50), edit(1, 7), edit(1, 70));
    expect(s.exercises[0].sets.map((x) => x.weight)).toEqual([70, 70, 50]);
    expect(run(s, { type: "undo", at: START }).exercises[0].sets.map((x) => x.weight)).toEqual([60, 60, 50]);
  });

  it("moves to the next exercise after the last set, and back to anything left open", () => {
    let s = run(start(), { type: "goTo", at: START, exercise: "e2" }, log("e2", 1, START), log("e2", 2, START));
    expect(s.currentExercise).toBe(2);
    s = run(s, log("e3", 1, START));
    expect(s.exercises[s.currentExercise].id).toBe("e1");
    expect(nextUp(s)?.set.id).toBe("e1:1");
  });

  it("ignores sets and exercises that do not exist", () => {
    const s = start();
    expect(reduceSession(s, log("e9", 1, START))).toBe(s);
    expect(reduceSession(s, log("e1", 9, START))).toBe(s);
  });

  it("rejects impossible numbers and keeps small plates exact", () => {
    const current = { weight: 60, reps: 8, seconds: null };
    expect(cleanValues({ weight: NaN, reps: -1 }, current)).toMatchObject({ weight: null, reps: null });
    expect(cleanValues({ weight: 1.15 }, current).weight).toBe(1.15);
    expect(cleanValues({ weight: 0.1 + 0.2, reps: 7.6 }, current)).toMatchObject({ weight: 0.3, reps: 8 });
    expect(cleanValues({ weight: 99999, reps: 5000 }, current)).toMatchObject({ weight: 1000, reps: 999 });
    expect(convertWeight(100, "kg", "lb")).toBe(220.5);
    expect(convertWeight(null, "kg", "lb")).toBeNull();
  });
});

describe("rest timer", () => {
  const rested = run(start(), log("e1", 1, START));

  it("counts down from the clock, so closing the app does not stretch it", () => {
    expect(restRemainingMs(rested, START + 30 * SEC)).toBe(60 * SEC);
    const reopened: WorkoutSession = JSON.parse(JSON.stringify(rested));
    expect(restRemainingMs(reopened, START + 80 * SEC)).toBe(10 * SEC);
  });

  it("becomes ready when time is up and never logs a set by itself", () => {
    expect(restPhase(rested, START + 89 * SEC)).toBe("resting");
    expect(restPhase(rested, START + 10 * MIN)).toBe("ready");
    expect(countLoggedSets(rested)).toBe(1);
  });

  it("adds, removes, pauses and ends time", () => {
    const longer = run(rested, { type: "adjustRest", at: START + 30 * SEC, deltaSeconds: 15 });
    expect(restRemainingMs(longer, START + 30 * SEC)).toBe(75 * SEC);
    const gone = run(rested, { type: "adjustRest", at: START + 80 * SEC, deltaSeconds: -15 });
    expect(restPhase(gone, START + 80 * SEC)).toBe("ready");
    const late = run(rested, { type: "adjustRest", at: START + 5 * MIN, deltaSeconds: 15 });
    expect(restRemainingMs(late, START + 5 * MIN)).toBe(15 * SEC);

    const paused = run(rested, { type: "pauseRest", at: START + 30 * SEC });
    expect(restPhase(paused, START + 20 * MIN)).toBe("paused");
    const resumed = run(paused, { type: "resumeRest", at: START + 20 * MIN });
    expect(restRemainingMs(resumed, START + 20 * MIN)).toBe(60 * SEC);
    expect(restPhase(run(rested, { type: "endRest", at: START }), START)).toBe("none");
  });

  it("does not restart when a logged set is corrected", () => {
    const fixed = run(rested, log("e1", 1, START + 40 * SEC, { weight: 65 }));
    expect(fixed.rest).toEqual(rested.rest);
    expect(fixed.exercises[0].sets[0]).toMatchObject({ weight: 65, loggedAt: START });
  });

  it("does not start after the very last set", () => {
    const s = run(start(), log("e1", 1, 1), log("e1", 2, 2), log("e1", 3, 3), log("e2", 1, 4), log("e2", 2, 5), log("e3", 1, 6));
    expect(isEverythingLogged(s)).toBe(true);
    expect(s.rest).toBeNull();
  });

  it("never shows more than the planned rest if the phone clock jumps back", () => {
    expect(restRemainingMs(rested, START - 60 * MIN)).toBe(90 * SEC);
  });
});

describe("changing the workout", () => {
  it("undoes a logged set, including the weight it carried forward", () => {
    const before = start();
    const s = run(before, log("e1", 1, START, { weight: 60 }), { type: "undo", at: START + SEC });
    expect(s.exercises).toEqual(before.exercises);
    expect(s.rest).toBeNull();
  });

  it("undoes a run of taps on one stepper as a single change", () => {
    const taps: SessionEvent[] = [2.5, 5, 7.5, 10].map((weight) => ({ type: "editSet", at: START, exercise: "e1", set: "e1:1", values: { weight } }));
    const s = run(start(), ...taps);
    expect(s.exercises[0].sets.map((x) => x.weight)).toEqual([10, 10, 10]);
    expect(s.undo).toHaveLength(1);
    expect(run(s, { type: "undo", at: START }).exercises[0].sets[0].weight).toBeNull();
  });

  it("skips an exercise without losing the sets already logged", () => {
    const s = run(start(), log("e1", 1, START), { type: "skipExercise", at: START, exercise: "e1" });
    expect(countLoggedSets(s)).toBe(1);
    expect(countAllSets(s)).toBe(4);
    expect(nextUp(s)?.exercise.id).toBe("e2");
    const back = run(s, { type: "restoreExercise", at: START, exercise: "e1" });
    expect(nextUp(back)?.set.id).toBe("e1:2");
  });

  it("adds and removes sets without ever reusing an id", () => {
    let s = run(start(), { type: "addSet", at: START, exercise: "e3" });
    expect(s.exercises[2].sets.map((x) => x.id)).toEqual(["e3:1", "e3:2"]);
    s = run(s, { type: "removeSet", at: START, exercise: "e3", set: "e3:1" }, { type: "addSet", at: START, exercise: "e3" });
    expect(s.exercises[2].sets.map((x) => x.id)).toEqual(["e3:2", "e3:3"]);
    s = run(s, { type: "removeSet", at: START, exercise: "e3", set: "e3:2" }, { type: "removeSet", at: START, exercise: "e3", set: "e3:3" });
    expect(s.exercises[2].sets).toHaveLength(1); // An exercise always keeps one row.
  });

  it("swaps an exercise only while nothing is logged for it", () => {
    const replacement = normalizeSession({ exercises: [{ name: "Push Up", sets: "3x12" }] })!.exercises[0];
    const swap: SessionEvent = { type: "swapExercise", at: START, exercise: "e1", replacement, restSeconds: 60 };
    const swapped = run(start(), swap);
    expect(swapped.exercises[0]).toMatchObject({ id: "e1", exerciseId: "ex:push-up", restSeconds: 60 });
    expect(swapped.exercises[0].sets).toHaveLength(3);
    const logged = run(start(), log("e1", 1, START));
    expect(reduceSession(logged, swap)).toBe(logged);
  });
});

describe("time", () => {
  it("leaves pauses out of the elapsed time and freezes the rest timer", () => {
    let s = run(start(), log("e1", 1, START + 5 * MIN), { type: "pause", at: START + 5 * MIN + 30 * SEC });
    expect(elapsedMs(s, START + 60 * MIN)).toBe(5 * MIN + 30 * SEC);
    s = run(s, { type: "resume", at: START + 15 * MIN + 30 * SEC });
    expect(elapsedMs(s, START + 20 * MIN + 30 * SEC)).toBe(10 * MIN + 30 * SEC);
    expect(restRemainingMs(s, START + 15 * MIN + 30 * SEC)).toBe(60 * SEC);
  });

  it("treats logging a set as coming back from a pause", () => {
    const s = run(start(), { type: "pause", at: START + MIN }, log("e1", 1, START + 11 * MIN));
    expect(s.status).toBe("active");
    expect(elapsedMs(s, START + 11 * MIN)).toBe(MIN);
  });

  it("does not count hours with the app closed as training", () => {
    const s = run(start(), log("e1", 1, START + 10 * MIN));
    const later = START + 5 * 60 * MIN;
    expect(isForgotten(s, START + 20 * MIN)).toBe(false);
    expect(isForgotten(s, later)).toBe(true);
    expect(toCompletedWorkout(run(s, { type: "finish", at: later })).durationMinutes).toBe(10);
    const continued = run(s, { type: "resume", at: later });
    expect(elapsedMs(continued, later + 5 * MIN)).toBe(15 * MIN);
  });

  it("ends a workout that was paused and then forgotten at the pause", () => {
    const s = run(start(), log("e1", 1, START + 10 * MIN), { type: "pause", at: START + 12 * MIN }, { type: "finish", at: START + 9 * 60 * MIN });
    expect(toCompletedWorkout(s).durationMinutes).toBe(12);
  });

  it("stops the clock when the app is closed, and lets the person count that time after all", () => {
    const closed = run(start(), log("e1", 1, START + 10 * MIN), { type: "appClosed", at: START + 12 * MIN });
    expect(closed).toMatchObject({ status: "paused", closed: true });
    expect(elapsedMs(closed, START + 25 * MIN)).toBe(12 * MIN);

    const goesOn = run(closed, { type: "resume", at: START + 25 * MIN });
    expect(goesOn).toMatchObject({ status: "active", closed: false });
    expect(elapsedMs(goesOn, START + 30 * MIN)).toBe(17 * MIN);

    const counted = run(closed, { type: "resume", at: START + 25 * MIN, countAway: true });
    expect(elapsedMs(counted, START + 30 * MIN)).toBe(30 * MIN);
  });

  it("lets the rest go on while the app is closed, and drops it once it is over", () => {
    const closed = run(start(), log("e1", 1, START), { type: "appClosed", at: START + 10 * SEC });
    const soon = run(closed, { type: "resume", at: START + 40 * SEC });
    expect(restRemainingMs(soon, START + 40 * SEC)).toBe(50 * SEC);
    expect(restPhase(run(closed, { type: "resume", at: START + 2 * MIN }), START + 2 * MIN)).toBe("none");
  });

  it("keeps a pause the person chose as it was when the app closes", () => {
    const paused = run(start(), log("e1", 1, START), { type: "pause", at: START + 30 * SEC });
    expect(run(paused, { type: "appClosed", at: START + 5 * MIN })).toBe(paused);
    const resting = run(start(), log("e1", 1, START), { type: "pauseRest", at: START + 30 * SEC }, { type: "appClosed", at: START + MIN });
    expect(restPhase(run(resting, { type: "resume", at: START + 9 * MIN }), START + 9 * MIN)).toBe("paused");
  });

  it("ends a workout that is finished after closing the app where the app was closed", () => {
    const s = run(start(), log("e1", 1, START + 10 * MIN), { type: "appClosed", at: START + 12 * MIN });
    for (const at of [START + 20 * MIN, START + 9 * 60 * MIN]) expect(toCompletedWorkout(run(s, { type: "finish", at })).durationMinutes).toBe(12);
  });

  it("takes time out of a running workout, but never more than there is", () => {
    const at = START + 20 * MIN;
    expect(elapsedMs(run(start(), { type: "leaveOut", at, ms: 8 * MIN }), at)).toBe(12 * MIN);
    expect(elapsedMs(run(start(), { type: "leaveOut", at, ms: 80 * MIN }), at)).toBe(0);
  });

  it("does not call a long timed set forgotten", () => {
    const run45 = normalizeSession({ exercises: [{ name: "Easy run", sets: "45min" }] })!;
    const s = start({ plan: run45 });
    expect(isForgotten(s, START + 50 * MIN)).toBe(false);
    expect(isForgotten(s, START + 45 * MIN + IDLE_LIMIT_MS + 1)).toBe(true);
  });
});

describe("the finished record", () => {
  it("contains only what was logged", () => {
    const s = run(
      start(),
      log("e1", 1, START + MIN, { weight: 60, reps: 8 }),
      log("e1", 2, START + 4 * MIN, { weight: 60, reps: 6 }),
      { type: "skipExercise", at: START + 5 * MIN, exercise: "e2" },
      { type: "finish", at: START + 20 * MIN },
    );
    const record = toCompletedWorkout(s);
    expect(record).toMatchObject({ id: "w1", title: "Push Day", localDate: "2026-12-24", durationMinutes: 20, unit: "kg" });
    expect(record.exercises).toHaveLength(1);
    expect(record.exercises[0]).toMatchObject({ name: "Bench Press", plannedSets: 3 });
    expect(record.exercises[0].sets.map((x) => [x.weight, x.reps])).toEqual([[60, 8], [60, 6]]);
  });

  it("ignores every event after finishing", () => {
    const s = run(start(), log("e1", 1, START), { type: "finish", at: START + MIN });
    expect(run(s, log("e1", 2, START + 2 * MIN), { type: "undo", at: START + 2 * MIN })).toBe(s);
  });
});

describe("timing a set", () => {
  const begin: SessionEvent = { type: "startTiming", at: START + MIN, exercise: "e3", set: "e3:1" };

  it("records the time that passed, without counting a pause", () => {
    const s = run(
      start(),
      begin,
      { type: "pause", at: START + 2 * MIN },
      { type: "resume", at: START + 10 * MIN },
    );
    expect(timedMs(s, START + 10 * MIN + 30 * SEC)).toBe(90 * SEC);
    const logged = run(s, { type: "logSet", at: START + 10 * MIN + 30 * SEC, exercise: "e3", set: "e3:1" });
    expect(logged.exercises[2].sets[0]).toMatchObject({ status: "logged", seconds: 90 });
    expect(logged.timing).toBeNull();
  });

  it("keeps running with the phone locked", () => {
    const s = run(start(), begin);
    expect(timedMs(s, START + 26 * MIN)).toBe(25 * MIN);
    expect(isForgotten(s, START + 26 * MIN)).toBe(false);
  });

  it("stops when the app is closed, and has the whole run when the person counts it", () => {
    const closed = run(start(), begin, { type: "appClosed", at: START + 3 * MIN });
    const at = START + 26 * MIN;
    expect(timedMs(run(closed, { type: "resume", at }), at)).toBe(2 * MIN);
    expect(timedMs(run(closed, { type: "resume", at, countAway: true }), at)).toBe(25 * MIN);
  });

  it("fills in the time when stopped, and uses a typed time over the clock", () => {
    const stopped = run(start(), begin, { type: "stopTiming", at: START + MIN + 40 * SEC });
    expect(stopped.exercises[2].sets[0]).toMatchObject({ status: "planned", seconds: 40 });
    expect(stopped.timing).toBeNull();
    const typed = run(start(), begin, log("e3", 1, START + 5 * MIN, { seconds: 60 }));
    expect(typed.exercises[2].sets[0].seconds).toBe(60);
  });

  it("ends the rest, and stops when its exercise is skipped", () => {
    const s = run(start(), log("e1", 1, START), begin);
    expect(s.rest).toBeNull();
    expect(s.currentExercise).toBe(2);
    expect(run(s, { type: "skipExercise", at: START + 2 * MIN, exercise: "e3" }).timing).toBeNull();
  });
});

describe("any order of taps", () => {
  /** Small seeded generator, so a failure can be repeated. */
  function random(seed: number) {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  it("keeps the session consistent and survives being saved and reopened", () => {
    for (let seed = 1; seed <= 150; seed++) {
      const next = random(seed);
      const pick = <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)];
      let s = start();
      let at = START;
      for (let i = 0; i < 80; i++) {
        at += Math.floor(next() * 4 * MIN);
        const exercise = pick(s.exercises);
        const set = pick(exercise.sets).id;
        const target = { at, exercise: exercise.id };
        const event = pick<SessionEvent>([
          { type: "logSet", ...target, set, values: { weight: Math.round(next() * 100), reps: Math.round(next() * 15) } },
          { type: "logSet", ...target, set },
          { type: "editSet", ...target, set, values: { weight: next() * 200 - 20 } },
          { type: "unlogSet", ...target, set },
          { type: "addSet", ...target },
          { type: "removeSet", ...target, set },
          { type: "skipExercise", ...target },
          { type: "restoreExercise", ...target },
          { type: "goTo", ...target },
          { type: "startTiming", ...target, set },
          { type: "stopTiming", at },
          { type: "adjustRest", at, deltaSeconds: pick([-15, 15]) },
          { type: "pauseRest", at },
          { type: "resumeRest", at },
          { type: "endRest", at },
          { type: "pause", at },
          { type: "appClosed", at },
          { type: "resume", at },
          { type: "resume", at, countAway: true },
          { type: "leaveOut", at, ms: next() * 6 * MIN },
          { type: "undo", at },
        ]);
        const before = s;
        s = reduceSession(s, event);

        expect(s.revision).toBe(s === before ? before.revision : before.revision + 1);
        const ids = s.exercises.flatMap((ex) => ex.sets.map((x) => x.id));
        expect(new Set(ids).size).toBe(ids.length);
        for (const ex of s.exercises) {
          expect(ex.sets.length).toBeGreaterThan(0);
          expect(ex.sets.length).toBeLessThanOrEqual(MAX_SETS);
          for (const x of ex.sets) {
            expect(x.loggedAt !== null).toBe(x.status === "logged");
            expect(x.weight === null || (x.weight >= 0 && Number.isFinite(x.weight))).toBe(true);
          }
        }
        expect(countLoggedSets(s)).toBeLessThanOrEqual(countAllSets(s));
        expect(elapsedMs(s, at)).toBeGreaterThanOrEqual(0);
        expect(elapsedMs(s, at)).toBeLessThanOrEqual(at - START);
        expect(restRemainingMs(s, at)).toBeGreaterThanOrEqual(0);
        if (s.timing) {
          const timed = s.exercises.find((ex) => ex.id === s.timing!.exercise)!;
          expect(timed.skipped).toBe(false);
          expect(timed.sets.find((x) => x.id === s.timing!.set)?.status).toBe("planned");
        }
        s = JSON.parse(JSON.stringify(s));
      }
      const logged = countLoggedSets(s);
      const record = toCompletedWorkout(reduceSession(s, { type: "finish", at: at + MIN }));
      expect(record.exercises.reduce((n, ex) => n + ex.sets.length, 0)).toBe(logged);
      expect(record.durationMinutes).toBeGreaterThanOrEqual(0);
    }
  });
});
