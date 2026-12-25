/**
 * The workout session engine: one pure state machine for the whole manual
 * workout, from the first set to the finished record.
 *
 * Rules it guarantees:
 * - Time comes from the clock, never from counting ticks, so a locked phone
 *   cannot drift the rest timer or the elapsed time.
 * - Time with the app closed is not workout time, unless the person says it was.
 * - Events name the set they act on, so a double tap edits the same set
 *   instead of logging two.
 * - A passed rest deadline only means "ready". It never logs a set.
 * - Missing weight or reps stay null. Unknown is not zero.
 */
import type { PlannedExercise, PlannedSession, RepTarget } from "./plan-parser";

export type WeightUnit = "kg" | "lb";
export type Effort = "easy" | "right" | "hard";

export interface SetRecord {
  id: string;
  status: "planned" | "logged";
  weight: number | null;
  reps: number | null;
  seconds: number | null;
  /** How it felt. Always optional. */
  effort: Effort | null;
  /** Epoch ms, only while the set is logged. */
  loggedAt: number | null;
}

export interface SessionExercise {
  id: string;
  exerciseId: string;
  name: string;
  target: RepTarget;
  plannedSets: number;
  restSeconds: number;
  notes: string | null;
  muscleGroup: string | null;
  skipped: boolean;
  /** What was logged last time, in this session's unit. Shown, never counted. */
  previous: { weight: number | null; reps: number | null; seconds: number | null }[];
  sets: SetRecord[];
}

export interface RestState {
  /** The exercise whose set was just logged. */
  exerciseId: string;
  endsAt: number;
  durationMs: number;
  /** Set while the countdown is paused. */
  pausedRemainingMs: number | null;
}

/** A timed set under way. Counted in workout time, so pausing the workout pauses it too. */
export interface TimingState {
  exercise: string;
  set: string;
  /** How long the workout had run when the set began. */
  fromElapsedMs: number;
}

interface UndoEntry {
  label: string;
  /** Repeated edits of one set share a key and undo together. */
  key: string | null;
  index: number;
  before: SessionExercise;
  currentExercise: number;
}

export interface WorkoutSession {
  schemaVersion: 1;
  /** Also the idempotency key when the finished workout is synced. */
  id: string;
  source: { kind: "plan" | "quick" | "custom"; planId: number | null; dayName: string };
  title: string;
  unit: WeightUnit;
  /** The day the workout belongs to: the local date when it started. */
  localDate: string;
  timezone: string;
  startedAt: number;
  endedAt: number | null;
  status: "active" | "paused" | "completed";
  pausedAt: number | null;
  pausedMs: number;
  /** Paused because the app was closed, not because the person asked for it. Missing in older workouts. */
  closed?: boolean;
  currentExercise: number;
  exercises: SessionExercise[];
  rest: RestState | null;
  timing: TimingState | null;
  undo: UndoEntry[];
  revision: number;
  updatedAt: number;
}

export interface SetValues {
  weight?: number | null;
  reps?: number | null;
  seconds?: number | null;
  effort?: Effort | null;
}

export type SessionEvent =
  | { type: "logSet"; at: number; exercise: string; set: string; values?: SetValues }
  | { type: "editSet"; at: number; exercise: string; set: string; values: SetValues }
  | { type: "unlogSet"; at: number; exercise: string; set: string }
  | { type: "addSet"; at: number; exercise: string }
  | { type: "removeSet"; at: number; exercise: string; set: string }
  | { type: "skipExercise"; at: number; exercise: string }
  | { type: "restoreExercise"; at: number; exercise: string }
  | { type: "swapExercise"; at: number; exercise: string; replacement: PlannedExercise; restSeconds: number }
  | { type: "goTo"; at: number; exercise: string }
  | { type: "startTiming"; at: number; exercise: string; set: string }
  | { type: "stopTiming"; at: number }
  | { type: "adjustRest"; at: number; deltaSeconds: number }
  | { type: "pauseRest"; at: number }
  | { type: "resumeRest"; at: number }
  | { type: "endRest"; at: number }
  | { type: "pause"; at: number }
  /** The app was closed. `at` is when it was last known to be open. */
  | { type: "appClosed"; at: number }
  | { type: "resume"; at: number; countAway?: boolean }
  /** Takes time that was not training back out of a running workout. */
  | { type: "leaveOut"; at: number; ms: number }
  | { type: "undo"; at: number }
  | { type: "finish"; at: number };

export const MAX_SETS = 20;
const MAX_UNDO = 10;
const MAX_WEIGHT = 1000;
const MAX_REPS = 999;
const MAX_SECONDS = 6 * 3600;
/** With nothing touched for this long (plus any timed set under way), the person has probably left. */
export const IDLE_LIMIT_MS = 30 * 60 * 1000;

// ── Values ───────────────────────────────────────────────────────────────────

function bounded(value: number | null | undefined, max: number, decimals: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  const scale = 10 ** decimals;
  return Math.min(max, Math.round(value * scale) / scale);
}

/** Weights keep two decimals (1.25 kg plates); reps and seconds are whole numbers. */
export function cleanValues(values: SetValues, current: SetValues): Required<SetValues> {
  const merged = { ...current, ...values };
  return {
    weight: bounded(merged.weight, MAX_WEIGHT, 2),
    reps: bounded(merged.reps, MAX_REPS, 0),
    seconds: bounded(merged.seconds, MAX_SECONDS, 0),
    effort: merged.effort ?? null,
  };
}

const LB_PER_KG = 2.2046226218;

export function convertWeight(weight: number | null, from: WeightUnit, to: WeightUnit): number | null {
  if (weight === null || from === to) return weight;
  const converted = to === "lb" ? weight * LB_PER_KG : weight / LB_PER_KG;
  return Math.round(converted * 4) / 4;
}

// ── Creating a session ───────────────────────────────────────────────────────

export interface PreviousSets {
  unit: WeightUnit;
  sets: { weight: number | null; reps: number | null; seconds: number | null }[];
}

export interface CreateSessionInput {
  id: string;
  now: number;
  localDate: string;
  timezone: string;
  unit: WeightUnit;
  plan: PlannedSession;
  kind?: WorkoutSession["source"]["kind"];
  /** Rest to use when the plan gives none. */
  defaultRest: (exerciseName: string) => number;
  /** What the person last logged for an exercise, by stable exercise id. */
  previous?: Record<string, PreviousSets | undefined>;
}

function suggestedValues(target: RepTarget) {
  return {
    weight: null,
    reps: target.kind === "reps" ? target.min : null,
    seconds: target.kind === "time" ? target.minSeconds : null,
    effort: null,
  };
}

/** Set ids only ever count up, so a removed set's id is never reused. */
function nextSetId(exercise: { id: string; sets: SetRecord[] }): string {
  const highest = exercise.sets.reduce((max, s) => Math.max(max, Number(s.id.split(":")[1]) || 0), 0);
  return `${exercise.id}:${highest + 1}`;
}

function buildExercise(
  id: string,
  planned: PlannedExercise,
  restSeconds: number,
  unit: WeightUnit,
  previous: PreviousSets | undefined,
): SessionExercise {
  const last = (previous?.sets ?? []).map((set) => ({
    weight: convertWeight(set.weight, previous!.unit, unit),
    reps: set.reps,
    seconds: set.seconds,
  }));
  const suggestion = suggestedValues(planned.target);
  const sets: SetRecord[] = Array.from({ length: Math.min(MAX_SETS, planned.setCount) }, (_, i) => {
    const before = last[Math.min(i, last.length - 1)];
    return {
      id: `${id}:${i + 1}`,
      status: "planned",
      weight: before?.weight ?? null,
      reps: suggestion.reps ?? (planned.target.kind === "time" ? null : before?.reps ?? null),
      seconds: suggestion.seconds,
      effort: null,
      loggedAt: null,
    };
  });
  return {
    id,
    exerciseId: planned.exerciseId,
    name: planned.name,
    target: planned.target,
    plannedSets: sets.length,
    restSeconds,
    notes: planned.notes,
    muscleGroup: planned.muscleGroup,
    skipped: false,
    previous: last,
    sets,
  };
}

export function createSession(input: CreateSessionInput): WorkoutSession {
  const { plan, now, unit } = input;
  return {
    schemaVersion: 1,
    id: input.id,
    source: { kind: input.kind ?? "plan", planId: plan.planId, dayName: plan.dayName },
    title: plan.title,
    unit,
    localDate: input.localDate,
    timezone: input.timezone,
    startedAt: now,
    endedAt: null,
    status: "active",
    pausedAt: null,
    pausedMs: 0,
    currentExercise: 0,
    exercises: plan.exercises.map((ex, i) =>
      buildExercise(`e${i + 1}`, ex, ex.restSeconds ?? input.defaultRest(ex.name), unit, input.previous?.[ex.exerciseId]),
    ),
    rest: null,
    timing: null,
    undo: [],
    revision: 0,
    updatedAt: now,
  };
}

// ── Reading a session ────────────────────────────────────────────────────────

export function elapsedMs(session: WorkoutSession, now: number): number {
  const end = session.endedAt ?? session.pausedAt ?? now;
  return Math.max(0, end - session.startedAt - session.pausedMs);
}

export function restRemainingMs(session: WorkoutSession, now: number): number {
  const { rest } = session;
  if (!rest) return 0;
  // The upper bound covers a phone clock that was moved back mid-rest.
  return Math.min(rest.durationMs, Math.max(0, rest.pausedRemainingMs ?? rest.endsAt - now));
}

/** How long the timed set has run, or null when none is. */
export function timedMs(session: WorkoutSession, now: number): number | null {
  return session.timing ? Math.max(0, elapsedMs(session, now) - session.timing.fromElapsedMs) : null;
}

export type RestPhase = "none" | "resting" | "paused" | "ready";

export function restPhase(session: WorkoutSession, now: number): RestPhase {
  if (!session.rest) return "none";
  if (session.rest.pausedRemainingMs !== null) return "paused";
  return now >= session.rest.endsAt ? "ready" : "resting";
}

export function nextPlannedSet(exercise: SessionExercise | undefined): SetRecord | null {
  if (!exercise || exercise.skipped) return null;
  return exercise.sets.find((s) => s.status === "planned") ?? null;
}

export function countLoggedSets(session: WorkoutSession): number {
  return session.exercises.reduce((n, ex) => n + ex.sets.filter((s) => s.status === "logged").length, 0);
}

/** Sets still in play: skipped exercises only count what was logged before skipping. */
export function countAllSets(session: WorkoutSession): number {
  return session.exercises.reduce(
    (n, ex) => n + (ex.skipped ? ex.sets.filter((s) => s.status === "logged").length : ex.sets.length),
    0,
  );
}

export function isEverythingLogged(session: WorkoutSession): boolean {
  return countLoggedSets(session) > 0 && session.exercises.every((ex) => nextPlannedSet(ex) === null);
}

export function lastActivityAt(session: WorkoutSession): number {
  let last = session.startedAt;
  for (const ex of session.exercises) for (const s of ex.sets) if (s.loggedAt !== null) last = Math.max(last, s.loggedAt);
  return last;
}

function lastTouchedAt(session: WorkoutSession): number {
  return Math.max(lastActivityAt(session), session.updatedAt);
}

/** True when an open workout has not been touched for so long that the person has probably left. */
export function isForgotten(session: WorkoutSession, now: number): boolean {
  if (session.status === "completed") return false;
  // A 45-minute run is 45 minutes without a tap, and it is still training.
  const target = nextUp(session)?.exercise.target;
  const timedSet = target?.kind === "time" ? target.maxSeconds * 1000 : 0;
  return now - lastTouchedAt(session) > IDLE_LIMIT_MS + timedSet;
}

/** The exercise and set the person should do next, looking forward first, then back. */
export function nextUp(session: WorkoutSession): { exercise: SessionExercise; set: SetRecord; index: number } | null {
  const n = session.exercises.length;
  for (let step = 0; step < n; step++) {
    const index = (session.currentExercise + step) % n;
    const set = nextPlannedSet(session.exercises[index]);
    if (set) return { exercise: session.exercises[index], set, index };
  }
  return null;
}

// ── Changing a session ───────────────────────────────────────────────────────

/** Applies one event. Returns the same object when nothing changed. */
export function reduceSession(session: WorkoutSession, event: SessionEvent): WorkoutSession {
  if (session.status === "completed") return session;
  const next = dropStaleTiming(apply(session, event));
  if (next === session) return session;
  return { ...next, revision: session.revision + 1, updatedAt: event.at };
}

/** The timer belongs to one open set. Once that set is logged, skipped or gone, so is the timer. */
function dropStaleTiming(session: WorkoutSession): WorkoutSession {
  const { timing } = session;
  if (!timing) return session;
  const exercise = session.exercises.find((ex) => ex.id === timing.exercise);
  const open = !exercise?.skipped && exercise?.sets.some((s) => s.id === timing.set && s.status === "planned");
  return open && session.status !== "completed" ? session : { ...session, timing: null };
}

function apply(session: WorkoutSession, event: SessionEvent): WorkoutSession {
  switch (event.type) {
    case "logSet":
      return logSet(session, event);

    case "editSet": {
      const key = `edit:${event.set}`;
      const last = session.undo[session.undo.length - 1];
      return changeExercise(
        session,
        event.exercise,
        "Set edited",
        (ex) => writeSet(ex, event.set, event.values, undefined, last?.key === key ? last.before : ex),
        key,
      );
    }

    case "unlogSet": {
      const next = changeExercise(session, event.exercise, "Set reopened", (ex) =>
        writeSet(ex, event.set, {}, { status: "planned", loggedAt: null }),
      );
      return next === session ? session : { ...next, rest: null };
    }

    case "addSet":
      return changeExercise(session, event.exercise, "Set added", (ex) => {
        if (ex.sets.length >= MAX_SETS) return ex;
        const last = ex.sets[ex.sets.length - 1];
        const values = last ? { weight: last.weight, reps: last.reps, seconds: last.seconds, effort: null } : suggestedValues(ex.target);
        return { ...ex, skipped: false, sets: [...ex.sets, { id: nextSetId(ex), status: "planned", loggedAt: null, ...values }] };
      });

    case "removeSet":
      return changeExercise(session, event.exercise, "Set removed", (ex) =>
        ex.sets.length <= 1 || !ex.sets.some((s) => s.id === event.set)
          ? ex
          : { ...ex, sets: ex.sets.filter((s) => s.id !== event.set) },
      );

    case "skipExercise": {
      const next = changeExercise(session, event.exercise, "Exercise skipped", (ex) => (ex.skipped ? ex : { ...ex, skipped: true }));
      return next === session ? session : { ...moveToOpenExercise(next), rest: null };
    }

    case "restoreExercise": {
      const next = changeExercise(session, event.exercise, "Exercise restored", (ex) => (ex.skipped ? { ...ex, skipped: false } : ex));
      return next === session ? session : { ...next, currentExercise: indexOf(next, event.exercise) };
    }

    case "swapExercise":
      return changeExercise(session, event.exercise, "Exercise swapped", (ex) =>
        ex.sets.some((s) => s.status === "logged")
          ? ex // Logged sets belong to the exercise that was actually done.
          : buildExercise(ex.id, { ...event.replacement, setCount: ex.sets.length }, event.restSeconds, session.unit, undefined),
      );

    case "goTo": {
      const index = indexOf(session, event.exercise);
      return index < 0 || index === session.currentExercise ? session : { ...session, currentExercise: index };
    }

    case "startTiming": {
      const set = session.exercises.find((ex) => ex.id === event.exercise)?.sets.find((s) => s.id === event.set);
      if (set?.status !== "planned" || session.timing?.set === event.set) return session;
      const active = resume(session, event.at);
      const timing = { exercise: event.exercise, set: event.set, fromElapsedMs: elapsedMs(active, event.at) };
      return { ...active, currentExercise: indexOf(active, event.exercise), rest: null, timing };
    }

    case "stopTiming": {
      const { timing } = session;
      if (!timing) return session;
      const seconds = Math.round((timedMs(session, event.at) ?? 0) / 1000);
      const next = changeExercise(session, timing.exercise, "Time recorded", (ex) => writeSet(ex, timing.set, { seconds }));
      return { ...next, timing: null };
    }

    case "adjustRest": {
      const { rest } = session;
      if (!rest) return session;
      // Adding time after the deadline starts a fresh countdown from now.
      const remaining = Math.max(0, restRemainingMs(session, event.at) + event.deltaSeconds * 1000);
      const durationMs = Math.max(remaining, rest.durationMs + event.deltaSeconds * 1000);
      return {
        ...session,
        rest:
          rest.pausedRemainingMs !== null
            ? { ...rest, durationMs, pausedRemainingMs: remaining }
            : { ...rest, durationMs, endsAt: event.at + remaining },
      };
    }

    case "pauseRest": {
      const { rest } = session;
      if (!rest || rest.pausedRemainingMs !== null) return session;
      return { ...session, rest: { ...rest, pausedRemainingMs: Math.max(0, rest.endsAt - event.at) } };
    }

    case "resumeRest": {
      const { rest } = session;
      if (!rest || rest.pausedRemainingMs === null) return session;
      return { ...session, rest: { ...rest, endsAt: event.at + rest.pausedRemainingMs, pausedRemainingMs: null } };
    }

    case "endRest":
      return session.rest ? { ...session, rest: null } : session;

    case "pause": {
      if (session.status === "paused") return session;
      const paused = apply(session, { type: "pauseRest", at: event.at });
      return { ...paused, status: "paused", pausedAt: event.at };
    }

    case "appClosed":
      // The rest timer goes on: a body recovers whether the app is open or not.
      return session.status === "paused" ? session : { ...session, status: "paused", pausedAt: event.at, closed: true };

    case "leaveOut": {
      const ms = Math.min(Math.max(0, event.ms), elapsedMs(session, event.at));
      return ms > 0 ? { ...session, pausedMs: session.pausedMs + ms } : session;
    }

    case "resume": {
      if (session.status === "paused") return resume(session, event.at, event.countAway);
      // Coming back to a workout that was left running: the time away was not training.
      if (!isForgotten(session, event.at)) return session;
      return { ...session, pausedMs: session.pausedMs + event.at - lastTouchedAt(session), rest: null };
    }

    case "undo": {
      const entry = session.undo[session.undo.length - 1];
      if (!entry) return session;
      return {
        ...session,
        exercises: session.exercises.map((ex, i) => (i === entry.index ? entry.before : ex)),
        currentExercise: entry.currentExercise,
        rest: null,
        undo: session.undo.slice(0, -1),
      };
    }

    case "finish": {
      // Hours with the app closed are not hours of training, so a forgotten workout ends when it was last touched.
      const forgotten = isForgotten(session, event.at);
      const ended = forgotten ? { ...session, pausedAt: null } : resume(session, event.at);
      return { ...ended, endedAt: forgotten ? lastTouchedAt(session) : event.at, status: "completed", rest: null, undo: [] };
    }

    default: {
      const unreachable: never = event;
      return unreachable;
    }
  }
}

function resume(session: WorkoutSession, at: number, countAway = false): WorkoutSession {
  if (session.status !== "paused" || session.pausedAt === null) return session;
  const running: WorkoutSession = {
    ...session,
    status: "active",
    pausedMs: session.pausedMs + (countAway ? 0 : Math.max(0, at - session.pausedAt)),
    pausedAt: null,
    closed: false,
  };
  if (!session.closed) return apply(running, { type: "resumeRest", at });
  // Nobody was looking when the rest ended, so there is nothing left to announce.
  return restPhase(running, at) === "ready" ? { ...running, rest: null } : running;
}

function logSet(session: WorkoutSession, event: Extract<SessionEvent, { type: "logSet" }>): WorkoutSession {
  const existing = session.exercises.find((ex) => ex.id === event.exercise)?.sets.find((s) => s.id === event.set);
  if (!existing) return session;

  const active = resume(session, event.at);
  const running = session.timing?.set === event.set ? timedMs(session, event.at) : null;
  const values: SetValues = { ...(running === null ? null : { seconds: Math.round(running / 1000) }), ...event.values };
  const logged = changeExercise(active, event.exercise, "Set logged", (ex) => {
    const next = writeSet(ex, event.set, values, { status: "logged", loggedAt: existing.loggedAt ?? event.at });
    return next === ex ? ex : { ...next, skipped: false };
  });
  // A second tap on the same set carries the same values: nothing to do.
  if (logged === active) return session;
  // Correcting a set that was already logged must not restart the rest timer.
  if (existing.status === "logged") return logged;

  const exercise = logged.exercises[indexOf(logged, event.exercise)];
  const moved = nextPlannedSet(exercise) ? logged : moveToOpenExercise(logged);
  const durationMs = exercise.restSeconds * 1000;
  return {
    ...moved,
    rest:
      durationMs > 0 && nextUp(moved)
        ? { exerciseId: exercise.id, endsAt: event.at + durationMs, durationMs, pausedRemainingMs: null }
        : null,
  };
}

/**
 * Writes values to one set. A new weight also moves the later planned sets that
 * had the same weight, so straight sets follow and pyramids are left alone.
 * What they had is read from `start`, the exercise before the first keystroke:
 * on the way from 80 to 75 the box says 8, nothing and 7.
 */
function writeSet(
  exercise: SessionExercise,
  setId: string,
  values: SetValues,
  state?: Pick<SetRecord, "status" | "loggedAt">,
  start = exercise,
): SessionExercise {
  const index = exercise.sets.findIndex((s) => s.id === setId);
  if (index < 0) return exercise;
  const before = exercise.sets[index];
  const after: SetRecord = { ...before, ...cleanValues(values, before), ...state };
  const unchanged = (Object.keys(after) as (keyof SetRecord)[]).every((key) => after[key] === before[key]);
  if (unchanged) return exercise;
  const weightAtStart = (id: string) => start.sets.find((s) => s.id === id)?.weight;
  const had = weightAtStart(setId) ?? null;
  const follows = (s: SetRecord, i: number) => i > index && s.status === "planned" && weightAtStart(s.id) === had;
  return {
    ...exercise,
    // An empty box says nothing about the sets after it.
    sets: exercise.sets.map((s, i) => (i === index ? after : follows(s, i) ? { ...s, weight: after.weight ?? had } : s)),
  };
}

function indexOf(session: WorkoutSession, exerciseId: string): number {
  return session.exercises.findIndex((ex) => ex.id === exerciseId);
}

function moveToOpenExercise(session: WorkoutSession): WorkoutSession {
  const next = nextUp(session);
  return next && next.index !== session.currentExercise ? { ...session, currentExercise: next.index } : session;
}

function changeExercise(
  session: WorkoutSession,
  exerciseId: string,
  label: string,
  change: (exercise: SessionExercise) => SessionExercise,
  key: string | null = null,
): WorkoutSession {
  const index = indexOf(session, exerciseId);
  if (index < 0) return session;
  const before = session.exercises[index];
  const after = change(before);
  if (after === before) return session;
  const top = session.undo[session.undo.length - 1];
  const sameEdit = key !== null && top?.key === key;
  return {
    ...session,
    exercises: session.exercises.map((ex, i) => (i === index ? after : ex)),
    undo: sameEdit
      ? session.undo
      : [...session.undo, { label, key, index, before, currentExercise: session.currentExercise }].slice(-MAX_UNDO),
  };
}

// ── The finished record ──────────────────────────────────────────────────────

export interface CompletedExercise {
  exerciseId: string;
  name: string;
  plannedSets: number;
  sets: { weight: number | null; reps: number | null; seconds: number | null; effort: Effort | null; loggedAt: string | null }[];
}

export interface CompletedWorkout {
  schemaVersion: 1;
  id: string;
  title: string;
  dayName: string;
  source: WorkoutSession["source"];
  unit: WeightUnit;
  localDate: string;
  timezone: string;
  startedAt: string;
  endedAt: string;
  durationMinutes: number;
  exercises: CompletedExercise[];
}

/** Only sets that were logged are part of the record. */
export function toCompletedWorkout(session: WorkoutSession): CompletedWorkout {
  const endedAt = session.endedAt ?? session.updatedAt;
  return {
    schemaVersion: 1,
    id: session.id,
    title: session.title,
    dayName: session.source.dayName,
    source: session.source,
    unit: session.unit,
    localDate: session.localDate,
    timezone: session.timezone,
    startedAt: new Date(session.startedAt).toISOString(),
    endedAt: new Date(endedAt).toISOString(),
    durationMinutes: Math.round(elapsedMs(session, endedAt) / 60000),
    exercises: session.exercises
      .map((ex) => ({
        exerciseId: ex.exerciseId,
        name: ex.name,
        plannedSets: ex.plannedSets,
        sets: ex.sets
          .filter((s) => s.status === "logged")
          .map((s) => ({
            weight: s.weight,
            reps: s.reps,
            seconds: s.seconds,
            effort: s.effort,
            loggedAt: s.loggedAt === null ? null : new Date(s.loggedAt).toISOString(),
          })),
      }))
      .filter((ex) => ex.sets.length > 0),
  };
}
