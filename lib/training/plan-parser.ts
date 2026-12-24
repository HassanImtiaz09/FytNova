/**
 * Turns a plan day from any source into one typed shape the workout player can
 * trust.
 *
 * Plans reach the app in different forms: the server writes sets as text
 * ("4x8", "3xMax", "20-30min"), custom workouts use a number plus a separate
 * reps field, and older cached plans mix both. Reading that text as a row count
 * gave the player zero sets to log, so everything goes through here first.
 */
import { exerciseIdFor } from "./exercise-identity";

export type RepTarget =
  | { kind: "reps"; min: number; max: number }
  | { kind: "max" }
  | { kind: "time"; minSeconds: number; maxSeconds: number }
  | { kind: "open" };

export interface PlannedExercise {
  /** Stable catalogue id ("ex:bench-press"), or "custom:<slug>" when unknown. */
  exerciseId: string;
  name: string;
  setCount: number;
  target: RepTarget;
  /** null when the plan gives no rest time. */
  restSeconds: number | null;
  notes: string | null;
  muscleGroup: string | null;
}

export interface PlannedSession {
  planId: number | null;
  dayName: string;
  title: string;
  isRest: boolean;
  exercises: PlannedExercise[];
}

const MAX_SETS = 20;
const DEFAULT_SETS = 3;

const DASH = "[-–—]|to";

function clampSets(n: number): number {
  if (!Number.isFinite(n) || n < 1) return DEFAULT_SETS;
  return Math.min(MAX_SETS, Math.floor(n));
}

function unitSeconds(unit: string): number {
  return unit.startsWith("h") ? 3600 : unit.startsWith("m") ? 60 : 1;
}

/** Reads a rep target such as "8", "8-12", "Max", "30s", "20-30min" or "10 each side". */
export function parseTarget(value: unknown): RepTarget {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? { kind: "reps", min: Math.floor(value), max: Math.floor(value) } : { kind: "open" };
  }
  if (typeof value !== "string") return { kind: "open" };
  const text = value.trim().toLowerCase();
  if (!text) return { kind: "open" };
  if (/\b(max|amrap|failure)\b/.test(text)) return { kind: "max" };

  const time = text.match(
    new RegExp(`(\\d+)\\s*(?:(?:${DASH})\\s*(\\d+)\\s*)?(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h)\\b`),
  );
  if (time) {
    const scale = unitSeconds(time[3]);
    const a = Number(time[1]) * scale;
    const b = time[2] ? Number(time[2]) * scale : a;
    return { kind: "time", minSeconds: Math.min(a, b), maxSeconds: Math.max(a, b) };
  }

  const reps = text.match(new RegExp(`(\\d+)\\s*(?:(?:${DASH})\\s*(\\d+))?`));
  if (reps) {
    const a = Number(reps[1]);
    const b = reps[2] ? Number(reps[2]) : a;
    if (a > 0) return { kind: "reps", min: Math.min(a, b), max: Math.max(a, b) };
  }
  return { kind: "open" };
}

/** Splits "4x8" style text into a set count and a target, using `reps` when it is separate. */
export function parseSets(sets: unknown, reps?: unknown): { setCount: number; target: RepTarget } {
  if (typeof sets === "number") return { setCount: clampSets(sets), target: parseTarget(reps) };

  if (typeof sets === "string") {
    const text = sets.trim().toLowerCase();
    const both = text.match(/^(\d+)\s*(?:sets?)?\s*(?:x|×|\*|of)\s*(.+)$/);
    if (both) {
      const fromReps = parseTarget(reps);
      return {
        setCount: clampSets(Number(both[1])),
        target: fromReps.kind === "open" ? parseTarget(both[2]) : fromReps,
      };
    }
    if (/^\d+\s*(sets?)?$/.test(text)) {
      return { setCount: clampSets(parseInt(text, 10)), target: parseTarget(reps) };
    }
    // "20-30min" or "10min": one timed block. Anything else ("tonight") is one open block.
    const target = parseTarget(text);
    return { setCount: 1, target: target.kind === "time" ? target : parseTarget(reps) };
  }

  return { setCount: DEFAULT_SETS, target: parseTarget(reps) };
}

/** Reads "90s", "2 min", "1:30" or 90. Returns null when no rest is given. */
export function parseRestSeconds(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? Math.round(value) : null;
  if (typeof value !== "string") return null;
  const text = value.trim().toLowerCase();
  const clock = text.match(/^(\d+):([0-5]\d)$/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]) || null;
  const match = text.match(/(\d+(?:\.\d+)?)\s*(h|m|s)?/);
  if (!match) return null;
  const seconds = Math.round(Number(match[1]) * unitSeconds(match[2] ?? "s"));
  return seconds > 0 ? seconds : null;
}

function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text ? text : null;
}

export function normalizeExercise(raw: any): PlannedExercise | null {
  const name = cleanText(typeof raw === "string" ? raw : raw?.name);
  if (!name) return null;
  const source = typeof raw === "string" ? {} : raw;
  const { setCount, target } = parseSets(source.sets, source.reps);
  return {
    exerciseId: exerciseIdFor(name),
    name,
    setCount,
    target,
    restSeconds: parseRestSeconds(source.rest ?? source.restSeconds),
    notes: cleanText(source.notes),
    muscleGroup: cleanText(source.muscleGroup),
  };
}

const REST_WORDS = /\b(rest|recovery|recover|off)\b/i;

export function isRestDay(day: any): boolean {
  if (!day) return false;
  if (day.isRest === true) return true;
  if (!Array.isArray(day.exercises) || day.exercises.length === 0) return true;
  return day.isRest !== false && REST_WORDS.test(String(day.focus ?? ""));
}

/** Returns null when the day has no usable data at all. */
export function normalizeSession(day: any, planId?: number | null): PlannedSession | null {
  if (!day || typeof day !== "object") return null;
  const exercises = (Array.isArray(day.exercises) ? day.exercises : [])
    .map(normalizeExercise)
    .filter((e: PlannedExercise | null): e is PlannedExercise => e !== null);
  const dayName = cleanText(day.day) ?? cleanText(day.name) ?? "Workout";
  return {
    planId: typeof planId === "number" ? planId : null,
    dayName,
    title: cleanText(day.focus) ?? dayName,
    isRest: isRestDay(day),
    exercises,
  };
}

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/**
 * The plan's entry for a given date, matched by weekday name.
 * Returns null when the plan has nothing for that weekday: guessing another
 * day's session would put the wrong workout in front of the user.
 */
export function planDayFor(schedule: any, date: Date): any | null {
  if (!Array.isArray(schedule)) return null;
  const today = DAY_NAMES[date.getDay()];
  return (
    schedule.find((d) => {
      const label = String(d?.day ?? "").trim().toLowerCase();
      return label === today || (label.length >= 3 && label.startsWith(today.slice(0, 3)));
    }) ?? null
  );
}

/** "3 × 10", "4 × 8–12", "3 × max", "20–30 min". */
export function describeTarget(setCount: number, target: RepTarget): string {
  const range = (a: number, b: number) => (a === b ? `${a}` : `${a}–${b}`);
  switch (target.kind) {
    case "reps":
      return `${setCount} × ${range(target.min, target.max)}`;
    case "max":
      return `${setCount} × max`;
    case "time": {
      const minutes = target.minSeconds >= 60 && target.minSeconds % 60 === 0 && target.maxSeconds % 60 === 0;
      const text = minutes
        ? `${range(target.minSeconds / 60, target.maxSeconds / 60)} min`
        : `${range(target.minSeconds, target.maxSeconds)} sec`;
      return setCount === 1 ? text : `${setCount} × ${text}`;
    }
    case "open":
      return setCount === 1 ? "1 set" : `${setCount} sets`;
    default: {
      const unreachable: never = target;
      return unreachable;
    }
  }
}

const SECONDS_PER_REP = 4;
const DEFAULT_REST = 75;

/** A planning estimate of session length in minutes, always shown as "about". */
export function estimateMinutes(exercises: PlannedExercise[]): number {
  let seconds = 0;
  for (const ex of exercises) {
    const work =
      ex.target.kind === "time" ? (ex.target.minSeconds + ex.target.maxSeconds) / 2
      : ex.target.kind === "reps" ? ((ex.target.min + ex.target.max) / 2) * SECONDS_PER_REP
      : 10 * SECONDS_PER_REP;
    const rest = ex.restSeconds ?? (ex.target.kind === "time" && ex.setCount === 1 ? 0 : DEFAULT_REST);
    seconds += ex.setCount * work + Math.max(0, ex.setCount - 1) * rest + 60;
  }
  return seconds === 0 ? 0 : Math.max(5, Math.round(seconds / 60 / 5) * 5);
}
