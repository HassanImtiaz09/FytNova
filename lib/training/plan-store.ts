/**
 * The weekly plan and the person's own workouts, kept on the phone so Train
 * works offline.
 *
 * Earlier versions kept custom workouts inside the plan, so building a new plan
 * deleted them. They are separate here, and both belong to one person.
 */
import { findCatalogueExercise } from "./exercise-identity";
import { fixedTarget, repsAfterSwap } from "./exercise-targets";
import { isRestDay, normalizeExercise, normalizeSession, type PlannedSession } from "./plan-parser";
import type { PastWorkout } from "./history";
import { localDateOf } from "@/lib/local-date";
import { insist, ownsEarlierData, type KeyValueStorage, type Owner } from "./store";

/** Where earlier versions kept the plan. Every change went to the first, and only some to the second. */
const EARLIER_PLAN_KEYS = ["@guest_workout_plan", "@cached_workout_plan"];

export const planKey = (owner: Owner) => `@training/v1/${owner}/plan`;
export const customKey = (owner: Owner) => `@training/v1/${owner}/custom`;
export const weekKey = (owner: Owner) => `@training/v1/${owner}/week`;

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** A day as the plan writer produced it. `normalizeSession` turns it into something safe to use. */
export interface RawDay {
  day: string;
  focus?: string;
  isRest?: boolean;
  exercises?: any[];
  [key: string]: unknown;
}

export interface SavedPlan {
  /** The server's id, when the plan belongs to an account. */
  id: number | null;
  schedule: RawDay[];
  insight: string | null;
  savedAt: string;
}

export interface CustomWorkout {
  id: string;
  day: RawDay;
}

export type Energy = "low" | "normal" | "high";

interface WeekNotes {
  /** Monday's date. Notes from an earlier week are ignored. */
  start: string;
  /** Plan days ticked off by hand. */
  marked: Record<string, boolean>;
  /** How the person said they felt, by date. */
  energy: Record<string, Energy>;
}

export interface PlanState {
  owner: Owner | null;
  ready: boolean;
  /** A plan is being written right now. */
  building: boolean;
  plan: SavedPlan | null;
  custom: CustomWorkout[];
  week: WeekNotes;
}

export function weekStartOf(date: Date): string {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
  return localDateOf(monday);
}

/** "Mon", "monday" and "Day 1" all mean Monday. Null for anything else, such as a custom workout's name. */
export function weekdayOf(label: unknown): number | null {
  const text = String(label ?? "").trim().toLowerCase();
  const named = WEEKDAYS.findIndex((day) => text === day.toLowerCase() || text === day.slice(0, 3).toLowerCase());
  if (named >= 0) return named;
  const numbered = text.match(/^day\s*([1-7])$/);
  return numbered ? Number(numbered[1]) - 1 : null;
}

/** Some plans have the focus in the label: "Monday - Push", "Day 1: Legs". */
const withoutFocus = (label: unknown) => String(label ?? "").split(/\s*[-–—:,(|/]/)[0];

/** Splits what a plan writer returned into weekdays and workouts of the person's own. */
export function splitSchedule(schedule: unknown): { days: RawDay[]; custom: RawDay[] } {
  const days: RawDay[] = [];
  const custom: RawDay[] = [];
  for (const entry of Array.isArray(schedule) ? schedule : []) {
    if (!entry || typeof entry !== "object") continue;
    const weekday = weekdayOf(withoutFocus(entry.day));
    // A second Monday would never be shown, so it is kept as a workout of their own.
    if (weekday === null || days.some((other) => other.day === WEEKDAYS[weekday])) custom.push(entry);
    else days.push({ ...entry, day: WEEKDAYS[weekday] });
  }
  return { days, custom };
}

function parse(raw: string | null): any {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const emptyWeek = (now: Date): WeekNotes => ({ start: weekStartOf(now), marked: {}, energy: {} });

type PlanAndOwn = Pick<PlanState, "plan" | "custom">;

/** Rejects when it cannot be read, which is not the same as having no plan. */
export async function readPlan(storage: KeyValueStorage, owner: Owner): Promise<PlanAndOwn> {
  const [plan, custom] = await Promise.all([storage.getItem(planKey(owner)), storage.getItem(customKey(owner))]);
  // Each is looked up by itself: saving one must not hide what an earlier version kept of the other.
  const earlier = plan === null || custom === null ? await readEarlierPlan(storage, owner) : null;
  const saved = parse(plan);
  const own = parse(custom);
  return {
    plan: plan === null ? (earlier?.plan ?? null) : Array.isArray(saved?.schedule) ? saved : null,
    custom: custom === null ? (earlier?.custom ?? []) : Array.isArray(own) ? own : [],
  };
}

async function readEarlierPlan(storage: KeyValueStorage, owner: Owner): Promise<PlanAndOwn | null> {
  if (!(await ownsEarlierData(storage, owner))) return null;
  let days: RawDay[] = [];
  let insight: string | null = null;
  const found = new Map<string, CustomWorkout>();
  for (const key of EARLIER_PLAN_KEYS) {
    const earlier = parse(await storage.getItem(key));
    const split = splitSchedule(earlier?.schedule);
    if (days.length === 0 && split.days.length > 0) {
      days = split.days;
      insight = earlier.insight ?? null;
    }
    for (const day of split.custom) found.set(JSON.stringify(day), { id: `earlier-${found.size + 1}`, day });
  }
  return {
    plan: days.length > 0 ? { id: null, schedule: days, insight, savedAt: new Date(0).toISOString() } : null,
    custom: [...found.values()],
  };
}

export class PlanStore {
  private state: PlanState = { owner: null, ready: false, building: false, plan: null, custom: [], week: emptyWeek(new Date()) };
  private listeners = new Set<() => void>();
  private opening: Promise<void> = Promise.resolve();

  constructor(private readonly storage: KeyValueStorage) {}

  getState = (): PlanState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private set(patch: Partial<PlanState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  /** Safe to call again with the same owner. Rejects when the plan can't be read. */
  open(owner: Owner | null): Promise<void> {
    if (owner === this.state.owner) return this.opening;
    this.set({ owner, ready: false, plan: null, custom: [], week: emptyWeek(new Date()) });
    this.opening = owner ? this.read(owner) : Promise.resolve();
    return this.opening;
  }

  private async read(owner: Owner): Promise<void> {
    const saved = await insist(() => readPlan(this.storage, owner)).catch((error) => {
      if (this.state.owner === owner) this.set({ owner: null }); // The next call reads it again.
      throw error;
    });
    const week = await this.readWeek(owner);
    if (this.state.owner === owner) this.set({ ready: true, ...saved, week });
  }

  private async readWeek(owner: Owner): Promise<WeekNotes> {
    const notes = parse(await this.storage.getItem(weekKey(owner)).catch(() => null)) as WeekNotes | null;
    const thisWeek = emptyWeek(new Date());
    return notes?.start === thisWeek.start ? { ...thisWeek, ...notes } : thisWeek;
  }

  /** Runs `write` with `building` on, and saves the plan it returns. Never stored, so it cannot get stuck. */
  async build(write: () => Promise<{ id?: number | null; schedule?: unknown; insight?: unknown }>): Promise<void> {
    this.set({ building: true });
    try {
      await this.savePlan(await write());
    } finally {
      this.set({ building: false });
    }
  }

  private owner(): Owner {
    if (!this.state.owner) throw new Error("Nobody is signed in.");
    return this.state.owner;
  }

  /** Replaces the weekly plan. Workouts of the person's own are kept, and any inside it are added to them. */
  async savePlan(source: { id?: number | null; schedule?: unknown; insight?: unknown }): Promise<void> {
    const owner = this.owner();
    await this.opening;
    const { days, custom } = splitSchedule(source.schedule);
    if (days.length === 0) throw new Error("The plan has no days in it.");
    const plan: SavedPlan = {
      id: typeof source.id === "number" ? source.id : null,
      schedule: days,
      insight: typeof source.insight === "string" ? source.insight : null,
      savedAt: new Date().toISOString(),
    };
    await this.storage.setItem(planKey(owner), JSON.stringify(plan));
    if (this.state.owner === owner) this.set({ plan });
    for (const day of custom) await this.addCustom(day);
  }

  /**
   * Takes the account's plan when it is newer than the one here, for example
   * because it was made on another phone. Otherwise the plan on this phone, with
   * its changes, stays.
   */
  async adoptServerPlan(server: { id: number; schedule: unknown; insight?: unknown; createdAt: string | Date }): Promise<void> {
    await this.opening;
    const { plan } = this.state;
    if (plan && (plan.id === server.id || new Date(server.createdAt).getTime() <= new Date(plan.savedAt).getTime())) return;
    if (splitSchedule(server.schedule).days.length > 0) await this.savePlan(server);
  }

  /** Takes in a guest's own workouts and, when there is no plan here, the guest's plan and week. Says whether the plan was taken. */
  async takeOver(guest: PlanAndOwn): Promise<boolean> {
    await this.opening;
    const known = new Set(this.state.custom.map((workout) => JSON.stringify(workout.day)));
    // Written even when nothing is new, so that earlier data can't bring back what the guest had removed.
    await this.writeCustom([...this.state.custom, ...guest.custom.filter(({ day }) => !known.has(JSON.stringify(day)))]);
    if (!guest.plan || this.state.plan) return false;
    const [theirs, week] = [await this.readWeek("guest"), this.weekNotes(new Date())];
    await this.writeWeek({ ...week, marked: { ...theirs.marked, ...week.marked }, energy: { ...theirs.energy, ...week.energy } });
    await this.savePlan({ ...guest.plan, id: null });
    return true;
  }

  async updateDay(dayName: string, change: (day: RawDay) => RawDay): Promise<void> {
    const { plan } = this.state;
    if (!plan) return;
    const next = { ...plan, schedule: plan.schedule.map((day) => (day.day === dayName ? change(day) : day)) };
    await this.storage.setItem(planKey(this.owner()), JSON.stringify(next));
    this.set({ plan: next });
  }

  async addCustom(day: RawDay): Promise<void> {
    await this.opening;
    const id = `own-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
    await this.writeCustom([...this.state.custom, { id, day }]);
  }

  async removeCustom(id: string): Promise<void> {
    await this.writeCustom(this.state.custom.filter((workout) => workout.id !== id));
  }

  private async writeCustom(custom: CustomWorkout[]): Promise<void> {
    await this.storage.setItem(customKey(this.owner()), JSON.stringify(custom));
    this.set({ custom });
  }

  async markDay(dayName: string, done: boolean, now = new Date()): Promise<void> {
    const week = this.weekNotes(now);
    await this.writeWeek({ ...week, marked: { ...week.marked, [dayName]: done } });
  }

  async setEnergy(energy: Energy, now = new Date()): Promise<void> {
    const week = this.weekNotes(now);
    await this.writeWeek({ ...week, energy: { ...week.energy, [localDateOf(now)]: energy } });
  }

  private weekNotes(now: Date): WeekNotes {
    return this.state.week.start === weekStartOf(now) ? this.state.week : emptyWeek(now);
  }

  private async writeWeek(week: WeekNotes): Promise<void> {
    await this.storage.setItem(weekKey(this.owner()), JSON.stringify(week));
    this.set({ week });
  }
}

// ── The week, as shown ───────────────────────────────────────────────────────

export interface WeekDay {
  /** 0 is Monday. */
  weekday: number;
  name: string;
  date: string;
  isToday: boolean;
  isPast: boolean;
  /** Null when the plan has nothing for this day. */
  session: PlannedSession | null;
  done: boolean;
}

export interface WeekView {
  days: WeekDay[];
  today: WeekDay;
  /** Training days in the plan. */
  planned: number;
  /** Workouts finished this week, planned or not. */
  finished: number;
}

export function buildWeek(
  plan: SavedPlan | null,
  workouts: Pick<PastWorkout, "dayName" | "localDate">[],
  marked: Record<string, boolean>,
  now: Date,
): WeekView {
  const start = weekStartOf(now);
  const today = localDateOf(now);
  const thisWeek = workouts.filter((w) => w.localDate >= start && w.localDate <= today);
  const trained = new Set(thisWeek.map((w) => weekdayOf(w.dayName)));
  const [year, month, date] = start.split("-").map(Number);

  const days = WEEKDAYS.map((name, weekday): WeekDay => {
    const raw = plan?.schedule.find((day) => day.day === name);
    const day = localDateOf(new Date(year, month - 1, date + weekday));
    return {
      weekday,
      name,
      date: day,
      isToday: day === today,
      isPast: day < today,
      session: raw ? normalizeSession(raw, plan?.id) : null,
      done: raw !== undefined && !isRestDay(raw) && (trained.has(weekday) || marked[name] === true),
    };
  });
  const byHand = days.filter((day) => day.done && !trained.has(day.weekday)).length;
  return {
    days,
    today: days.find((day) => day.isToday) ?? days[0],
    planned: days.filter((day) => day.session && !day.session.isRest).length,
    finished: thisWeek.length + byHand,
  };
}

/**
 * Replaces one exercise of a day, counted the way the screen shows them. Sets
 * and rest stay, and so do the reps unless one of the two is timed. The note
 * goes, because it was about the old exercise.
 */
export function replaceExercise(day: RawDay, index: number, name: string): RawDay {
  let shown = -1;
  return {
    ...day,
    exercises: (day.exercises ?? []).map((raw) => {
      const old = normalizeExercise(raw);
      if (!old || ++shown !== index) return raw;
      const reps = repsAfterSwap(old.target, name);
      return {
        ...(typeof raw === "string" ? null : raw),
        ...(reps === null ? null : { sets: old.setCount, reps }),
        name,
        muscleGroup: findCatalogueExercise(name)?.primaryMuscles[0] ?? "",
        notes: fixedTarget(name)?.notes ?? "",
      };
    }),
  };
}

/** The session for how the person feels: a set less and three exercises, or a set more. */
export function adjustForEnergy(session: PlannedSession, energy: Energy | undefined): PlannedSession {
  if (!energy || energy === "normal") return session;
  const exercises = energy === "low" ? session.exercises.slice(0, 3) : session.exercises;
  return {
    ...session,
    exercises: exercises.map((ex) => {
      if (ex.setCount <= 1) return ex; // One long block, such as a run.
      return { ...ex, setCount: energy === "low" ? Math.max(2, ex.setCount - 1) : ex.setCount + 1 };
    }),
  };
}
