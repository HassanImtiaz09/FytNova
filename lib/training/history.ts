/**
 * One list of past workouts, whichever version of the app saved them.
 *
 * Earlier versions used two separate stores: guided workouts went to one and
 * workouts typed in by hand to the other, so no screen showed both. Everything
 * reads from here now.
 */
import type { WorkoutData } from "@/lib/health-service";
import { exerciseIdFor } from "./exercise-identity";
import { convertWeight, type PreviousSets, type WeightUnit } from "./session";
import { currentOwner, trainingStorage } from "./runtime";
import { listCompleted, type KeyValueStorage, type Owner } from "./store";

/** Guided workouts from before V5: exercise names only. */
const EARLIER_SESSIONS_KEY = "@workout_sessions_local";
/** Workouts typed in by hand before V5. */
const EARLIER_LOGS_KEY = "@workout_log_history";
/** Average weight and reps per exercise, kept by earlier versions. */
const EARLIER_PROGRESSION_KEY = "@workout_progression_history";
/** The stores above are not tied to an account, so exactly one person may see them. */
const EARLIER_OWNER_KEY = "@training/v1/earlier-owner";

const typedPrefix = (owner: Owner) => `@training/v1/${owner}/typed/`;

export interface PastSet {
  weight: number | null;
  reps: number | null;
  seconds: number | null;
}

export interface PastWorkout {
  id: string;
  source: "player" | "typed" | "earlier";
  title: string;
  dayName: string;
  completedAt: string;
  /** The day it belongs to, as the person lived it. */
  localDate: string;
  durationMinutes: number;
  unit: WeightUnit;
  /** sets is null when only the exercise name was kept. */
  exercises: { exerciseId: string; name: string; sets: PastSet[] | null }[];
  /** Only for workouts typed in by hand. */
  activity: WorkoutData | null;
}

/** How a typed-in workout has always been stored. */
export interface TypedWorkout {
  id: string;
  workout: WorkoutData;
  savedToHealthPlatform: boolean;
  platform: string;
  loggedAt: string;
}

export function localDateOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseList(raw: string | null): any[] {
  try {
    const value = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function validDate(value: unknown): Date | null {
  const date = new Date(value as string);
  return value && !Number.isNaN(date.getTime()) ? date : null;
}

/** The first person to open the app after updating keeps the earlier data. Nobody else sees it. */
async function ownsEarlierData(storage: KeyValueStorage, owner: Owner): Promise<boolean> {
  const saved = await storage.getItem(EARLIER_OWNER_KEY);
  if (saved) return saved === owner;
  await storage.setItem(EARLIER_OWNER_KEY, owner);
  return true;
}

/** Moves the earlier data along when a guest's workouts are added to their account. */
export async function moveEarlierData(storage: KeyValueStorage, from: Owner, to: Owner): Promise<void> {
  if (await ownsEarlierData(storage, from)) await storage.setItem(EARLIER_OWNER_KEY, to);
}

function fromTyped(entry: TypedWorkout): PastWorkout | null {
  const start = validDate(entry?.workout?.startDate) ?? validDate(entry?.loggedAt);
  if (!start) return null;
  const title = entry.workout.title || entry.workout.type || "Workout";
  return {
    id: String(entry.id ?? `typed:${start.toISOString()}`),
    source: "typed",
    title,
    dayName: title,
    completedAt: start.toISOString(),
    localDate: localDateOf(start),
    durationMinutes: Number(entry.workout.durationMinutes) || 0,
    unit: "kg",
    exercises: [],
    activity: entry.workout,
  };
}

function fromEarlierSession(entry: any): PastWorkout | null {
  // Typed-in workouts also left a copy here without a finish time. They are already in the other store.
  const ended = validDate(entry?.completedAt);
  if (!ended) return null;
  let names: unknown = [];
  try {
    names = JSON.parse(entry.completedExercisesJson ?? "[]");
  } catch {}
  return {
    id: `earlier:${ended.toISOString()}`,
    source: "earlier",
    title: entry.focus || entry.dayName || "Workout",
    dayName: entry.dayName ?? "",
    completedAt: ended.toISOString(),
    localDate: localDateOf(ended),
    durationMinutes: Number(entry.durationMinutes) || 0,
    unit: "kg",
    exercises: (Array.isArray(names) ? names : [])
      .map((ex) => (typeof ex === "string" ? ex : ex?.name))
      .filter((name): name is string => typeof name === "string" && name.length > 0)
      .map((name) => ({ exerciseId: exerciseIdFor(name), name, sets: null })),
    activity: null,
  };
}

/** Everything this person has done, newest first. */
export async function loadPastWorkouts(
  owner?: Owner | null,
  storage: KeyValueStorage = trainingStorage,
): Promise<PastWorkout[]> {
  const who = owner ?? (await currentOwner());
  if (!who) return [];

  const done = (await listCompleted(storage, who)).map(
    (r): PastWorkout => ({
      id: r.id,
      source: "player",
      title: r.title,
      dayName: r.dayName,
      completedAt: r.endedAt,
      localDate: r.localDate,
      durationMinutes: r.durationMinutes,
      unit: r.unit,
      exercises: r.exercises.map(({ exerciseId, name, sets }) => ({ exerciseId, name, sets })),
      activity: null,
    }),
  );

  const typedKeys = (await storage.getAllKeys()).filter((key) => key.startsWith(typedPrefix(who)));
  const typedRows = typedKeys.length ? await storage.multiGet(typedKeys) : [];
  const typed = typedRows.flatMap(([, raw]) => parseList(raw && `[${raw}]`));
  let earlier: any[] = [];
  if (await ownsEarlierData(storage, who)) {
    const [logs, sessions] = await Promise.all([storage.getItem(EARLIER_LOGS_KEY), storage.getItem(EARLIER_SESSIONS_KEY)]);
    typed.push(...parseList(logs));
    earlier = parseList(sessions);
  }

  return [...done, ...typed.map(fromTyped), ...earlier.map(fromEarlierSession)]
    .filter((w): w is PastWorkout => w !== null)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

// ── Workouts typed in by hand ────────────────────────────────────────────────

export async function saveTypedWorkout(entry: TypedWorkout, storage: KeyValueStorage = trainingStorage): Promise<void> {
  const owner = await currentOwner();
  if (!owner) throw new Error("Saved workouts have not loaded yet.");
  await storage.setItem(typedPrefix(owner) + entry.id, JSON.stringify(entry));
}

/** Removes a typed-in workout, wherever that version of the app kept it. */
export async function deleteTypedWorkout(id: string, storage: KeyValueStorage = trainingStorage): Promise<void> {
  const owner = await currentOwner();
  if (!owner) return;
  await storage.removeItem(typedPrefix(owner) + id);
  if (!(await ownsEarlierData(storage, owner))) return;
  const logs = parseList(await storage.getItem(EARLIER_LOGS_KEY));
  const kept = logs.filter((entry) => entry?.id !== id);
  if (kept.length !== logs.length) await storage.setItem(EARLIER_LOGS_KEY, JSON.stringify(kept));
}

// ── What was done last time ──────────────────────────────────────────────────

/** The most recent sets for each exercise, by stable exercise id. */
export async function loadPreviousSets(
  owner?: Owner | null,
  storage: KeyValueStorage = trainingStorage,
): Promise<Record<string, PreviousSets>> {
  const who = owner ?? (await currentOwner());
  if (!who) return {};
  const previous: Record<string, PreviousSets> = {};
  for (const workout of await listCompleted(storage, who)) {
    for (const ex of workout.exercises) {
      previous[ex.exerciseId] ??= {
        unit: workout.unit,
        sets: ex.sets.map(({ weight, reps, seconds }) => ({ weight, reps, seconds })),
      };
    }
  }
  if (await ownsEarlierData(storage, who)) {
    let history: Record<string, { sessions?: any[] }> = {};
    try {
      history = JSON.parse((await storage.getItem(EARLIER_PROGRESSION_KEY)) ?? "{}") ?? {};
    } catch {}
    for (const [name, { sessions }] of Object.entries(history)) {
      const last = sessions?.[sessions.length - 1];
      if (!last || !(last.reps > 0)) continue;
      const count = Math.min(20, Math.max(1, Number(last.completedSets) || 1));
      const set = { weight: last.weight > 0 ? last.weight : null, reps: last.reps, seconds: null };
      previous[exerciseIdFor(name)] ??= { unit: "kg", sets: Array.from({ length: count }, () => ({ ...set })) };
    }
  }
  return previous;
}

// ── Shapes that older screens were built on ──────────────────────────────────

export interface SessionShape {
  /** The phone's id, which the server also stores as operationId. */
  operationId?: string;
  dayName: string;
  focus: string;
  completedExercisesJson: string;
  durationMinutes: number;
  completedAt: string;
  /** Weight times reps over every logged set. */
  volumeKg: number;
  caloriesBurned: number;
}

export function volumeKg(workout: PastWorkout): number {
  let total = 0;
  for (const ex of workout.exercises) {
    for (const s of ex.sets ?? []) total += (convertWeight(s.weight, workout.unit, "kg") ?? 0) * (s.reps ?? 0);
  }
  return Math.round(total);
}

export async function loadSessions(): Promise<SessionShape[]> {
  return (await loadPastWorkouts()).map((w) => ({
    operationId: w.id,
    dayName: w.dayName,
    focus: w.title,
    completedExercisesJson: JSON.stringify(w.exercises.map((ex) => ex.name)),
    durationMinutes: w.durationMinutes,
    completedAt: w.completedAt,
    volumeKg: volumeKg(w),
    caloriesBurned: w.activity?.caloriesBurned ?? 0,
  }));
}

export interface LogEntryShape {
  id: string;
  source: PastWorkout["source"];
  workout: WorkoutData & { dayName: string; focus: string; completedExercisesJson: string; completedAt: string };
  savedToHealthPlatform: boolean;
  platform: string;
  loggedAt: string;
}

export async function loadLogEntries(): Promise<LogEntryShape[]> {
  return (await loadPastWorkouts()).map((w) => ({
    id: w.id,
    source: w.source,
    workout: {
      type: w.activity?.type ?? "strength_training",
      title: w.title,
      startDate: w.completedAt,
      endDate: w.completedAt,
      caloriesBurned: 0,
      ...w.activity,
      durationMinutes: w.durationMinutes,
      dayName: w.dayName,
      focus: w.title,
      completedAt: w.completedAt,
      completedExercisesJson: JSON.stringify(
        w.exercises.map((ex) => ({
          name: ex.name,
          logs: (ex.sets ?? []).map((s) => ({
            weight: String(convertWeight(s.weight, w.unit, "kg") ?? ""),
            reps: String(s.reps ?? ""),
            completed: true,
          })),
        })),
      ),
    },
    savedToHealthPlatform: false,
    platform: "",
    loggedAt: w.completedAt,
  }));
}

interface ServerSession {
  operationId?: string | null;
  completedExercisesJson?: string | null;
  durationMinutes?: number | null;
  completedAt: string | Date;
}

/** Workouts that are only on the server, such as those from an earlier phone. */
export function onlyOnServer<T extends ServerSession>(server: T[], local: SessionShape[]): T[] {
  const ids = new Set(local.map((s) => s.operationId));
  const looks = new Set(
    local.map((s) => `${localDateOf(new Date(s.completedAt))}|${s.durationMinutes}|${s.completedExercisesJson}`),
  );
  return server.filter((s) =>
    s.operationId
      ? !ids.has(s.operationId)
      : !looks.has(`${localDateOf(new Date(s.completedAt))}|${s.durationMinutes ?? 0}|${s.completedExercisesJson ?? "[]"}`),
  );
}
