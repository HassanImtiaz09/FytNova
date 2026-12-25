/**
 * Keeps the open workout and the finished ones on the phone.
 *
 * - Every change is saved as it happens, so a crash or a call mid-set loses nothing.
 * - Everything is kept per owner. A second person signing in on the same phone
 *   never sees, continues or uploads someone else's workout.
 * - A finished workout is saved before the open one is cleared. Whichever moment
 *   the app dies, it is found exactly once afterwards.
 * - While a workout runs, the phone keeps noting that the app is open. A workout
 *   found running after a restart stopped at the last of those notes.
 */
import {
  countLoggedSets,
  isForgotten,
  reduceSession,
  toCompletedWorkout,
  type CompletedWorkout,
  type SessionEvent,
  type WorkoutSession,
} from "./session";

export type Owner = "guest" | `user:${number}`;

/** The parts of AsyncStorage this needs, so tests can supply their own. */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys(): Promise<readonly string[]>;
  multiGet(keys: readonly string[]): Promise<readonly (readonly [string, string | null])[]>;
  multiSet(pairs: [string, string][]): Promise<void>;
  multiRemove(keys: readonly string[]): Promise<void>;
}

const ROOT = "@training/v1";
export const activeKey = (owner: Owner) => `${ROOT}/${owner}/active`;
export const seenKey = (owner: Owner) => `${ROOT}/${owner}/seen`;
export const discardedKey = (owner: Owner) => `${ROOT}/${owner}/discarded`;
export const donePrefix = (owner: Owner) => `${ROOT}/${owner}/done/`;
export const outboxPrefix = (owner: Owner) => `${ROOT}/${owner}/outbox/`;

export interface OutboxEntry {
  attempts: number;
  /** Set when the server refused it. It stays on the phone and is not sent again on its own. */
  refused: string | null;
}

export interface TrainingState {
  owner: Owner | null;
  /** False until this owner's saved workout has been read. */
  ready: boolean;
  session: WorkoutSession | null;
  /** True while the latest change could not be saved to the phone. */
  saveFailed: boolean;
  /** How long the person has just been out of the app, when that is long enough to ask about. */
  awayMs: number | null;
}

/** Longer than any rest between sets, so a locked phone or a change of song raises no question. */
export const AWAY_WORTH_ASKING_MS = 5 * 60 * 1000;

const NOTHING_OPEN = { session: null, saveFailed: false, awayMs: null };

/** Data from before V5 is not tied to an account, so exactly one person may see it. */
export const EARLIER_OWNER_KEY = `${ROOT}/earlier-owner`;

/** The first person to open the app after updating keeps the earlier data. Nobody else sees it. */
export async function ownsEarlierData(storage: KeyValueStorage, owner: Owner): Promise<boolean> {
  const saved = await storage.getItem(EARLIER_OWNER_KEY);
  if (saved) return saved === owner;
  await storage.setItem(EARLIER_OWNER_KEY, owner);
  return true;
}

/** Moves the earlier data along when a guest's workouts are added to their account. */
export async function moveEarlierData(storage: KeyValueStorage, from: Owner, to: Owner): Promise<void> {
  if (await ownsEarlierData(storage, from)) await storage.setItem(EARLIER_OWNER_KEY, to);
}

const READ_AGAIN_AFTER_MS = [200, 1000];

/**
 * Tries a failed read again. What can't be read must never count as "nothing
 * saved", because the next change would then be written over it.
 */
export async function insist<T>(read: () => Promise<T>): Promise<T> {
  for (const wait of READ_AGAIN_AFTER_MS) {
    try {
      return await read();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return read();
}

function parse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function isSession(value: unknown): value is WorkoutSession {
  const s = value as WorkoutSession | null;
  return s?.schemaVersion === 1 && typeof s.id === "string" && Array.isArray(s.exercises) && typeof s.startedAt === "number";
}

/** A workout that was still running when the app closed stopped then, not now. */
async function stoppedWhenClosed(storage: KeyValueStorage, owner: Owner, session: WorkoutSession): Promise<WorkoutSession> {
  if (session.status !== "active") return session;
  const seen = parse<{ id: string; at: number }>(await storage.getItem(seenKey(owner)).catch(() => null));
  const lastSeen = seen?.id === session.id && Number.isFinite(seen.at) ? seen.at : 0;
  return reduceSession(session, { type: "appClosed", at: Math.max(lastSeen, session.updatedAt) });
}

/** The workout someone left open, if there is one. */
export async function readOpenWorkout(storage: KeyValueStorage, owner: Owner): Promise<WorkoutSession | null> {
  const saved = parse<unknown>(await storage.getItem(activeKey(owner)));
  return isSession(saved) && !(await storage.getItem(donePrefix(owner) + saved.id)) ? stoppedWhenClosed(storage, owner, saved) : null;
}

export class TrainingStore {
  private state: TrainingState = { owner: null, ready: false, ...NOTHING_OPEN };
  private seenAt = 0;
  private listeners = new Set<() => void>();
  private opening: Promise<void> = Promise.resolve();
  private finishing: Promise<CompletedWorkout | null> | null = null;
  /** Latest unsaved value for each key. Newer values replace older ones that were not written yet. */
  private unsaved = new Map<string, string | null>();
  private saving: Promise<void> | null = null;

  constructor(private readonly storage: KeyValueStorage) {}

  getState = (): TrainingState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(patch: Partial<TrainingState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  /** Switches to a person's own workout. Safe to call again with the same owner. Rejects when it can't be read. */
  open(owner: Owner): Promise<void> {
    if (this.state.owner === owner) return this.opening;
    this.set({ owner, ready: false, ...NOTHING_OPEN });
    this.opening = this.read(owner).catch((error) => {
      if (this.state.owner === owner) this.set({ owner: null }); // The next call reads it again.
      throw error;
    });
    return this.opening;
  }

  /** Nobody is signed in: put the open workout away until its owner is back. */
  close(): void {
    if (this.state.owner === null) return;
    this.set({ owner: null, ready: false, ...NOTHING_OPEN });
    this.opening = this.flush();
  }

  private async read(owner: Owner): Promise<void> {
    await this.flush();
    const raw = await insist(() => this.storage.getItem(activeKey(owner)));
    let session: WorkoutSession | null = null;
    if (raw) {
      const saved = parse<unknown>(raw);
      if (isSession(saved)) {
        const alreadyDone = await this.storage.getItem(donePrefix(owner) + saved.id).catch(() => null);
        if (alreadyDone) this.save(activeKey(owner), null);
        else session = await stoppedWhenClosed(this.storage, owner, saved);
      } else {
        // Unreadable, perhaps from a newer version. Set it aside instead of deleting it.
        await this.storage.setItem(`${activeKey(owner)}.unreadable`, raw).catch(() => {});
        this.save(activeKey(owner), null);
      }
    }
    if (this.state.owner === owner) this.set({ ready: true, session });
  }

  /** Begins a workout. An open one must be finished or discarded first. */
  start(session: WorkoutSession): void {
    const { owner, ready } = this.state;
    if (!owner || !ready) throw new Error("Saved workouts have not loaded yet.");
    if (this.state.session) throw new Error("A workout is already open.");
    this.set({ session });
    this.save(activeKey(owner), JSON.stringify(session));
  }

  dispatch = (event: SessionEvent): void => {
    const { owner, session } = this.state;
    if (!owner || !session || this.finishing || event.type === "finish") return;
    const next = reduceSession(session, event);
    if (next === session) return;
    this.set({ session: next, awayMs: null });
    this.save(activeKey(owner), JSON.stringify(next));
  };

  // ── Time with the app closed or out of sight ──────────────────────────────

  /** Notes that the app is open. Called every few seconds during a workout, and on leaving the app. */
  seen(at: number): void {
    const { owner, session } = this.state;
    if (!owner || session?.status !== "active") return;
    this.seenAt = at;
    this.save(seenKey(owner), JSON.stringify({ id: session.id, at }));
  }

  /** The app is in front again. It was only out of sight, so the clock went on: people train with a locked phone. */
  cameBack(at: number): void {
    const { session } = this.state;
    if (session?.status !== "active" || session.timing || this.seenAt < session.startedAt || isForgotten(session, at)) return;
    const awayMs = at - Math.max(this.seenAt, session.updatedAt);
    if (awayMs >= AWAY_WORTH_ASKING_MS) this.set({ awayMs });
  }

  /** Android can take the pages down and keep the code in memory. To the person the app was closed all the same. */
  reopened(): void {
    const { session } = this.state;
    if (session?.status === "active") this.dispatch({ type: "appClosed", at: Math.max(this.seenAt, session.updatedAt) });
  }

  /**
   * Saves the workout to history and closes it. Resolves to null when nothing
   * was logged. Rejects, leaving the workout open, when the phone cannot save.
   */
  finish(at: number): Promise<CompletedWorkout | null> {
    this.finishing ??= this.complete(at).finally(() => {
      this.finishing = null;
    });
    return this.finishing;
  }

  private async complete(at: number): Promise<CompletedWorkout | null> {
    const { owner, session } = this.state;
    if (!owner || !session || countLoggedSets(session) === 0) return null;
    const record = toCompletedWorkout(reduceSession(session, { type: "finish", at }));
    await writeCompleted(this.storage, owner, [record]);
    this.save(activeKey(owner), null);
    if (this.state.owner === owner) this.set(NOTHING_OPEN);
    return record;
  }

  /** Closes the workout without recording it. It can be brought back until the next one is discarded. */
  async discard(): Promise<void> {
    const { owner, session } = this.state;
    if (!owner || !session || this.finishing) return;
    await this.storage.setItem(discardedKey(owner), JSON.stringify(session));
    this.save(activeKey(owner), null);
    if (this.state.owner === owner) this.set(NOTHING_OPEN);
  }

  async restoreDiscarded(): Promise<boolean> {
    const { owner } = this.state;
    if (!owner || this.state.session) return false;
    const saved = parse<unknown>(await this.storage.getItem(discardedKey(owner)));
    if (!isSession(saved) || this.state.owner !== owner || this.state.session) return false;
    this.start(saved);
    await this.storage.removeItem(discardedKey(owner));
    return true;
  }

  /** Goes on with the workout a guest has open. It stays the guest's when this account has one open itself. */
  async takeOver(): Promise<void> {
    await this.opening;
    const { owner } = this.state;
    const open = await readOpenWorkout(this.storage, "guest");
    if (!owner || !open) return;
    const finished = await this.storage.getItem(donePrefix(owner) + open.id);
    if (!finished && this.state.session?.id !== open.id) {
      if (this.state.session || this.state.owner !== owner) return;
      this.start(open);
      await this.flush();
      if (this.state.saveFailed) throw new Error("The open workout could not be saved.");
    }
    await this.storage.removeItem(activeKey("guest"));
  }

  // ── Saving ────────────────────────────────────────────────────────────────

  private save(key: string, value: string | null): void {
    this.unsaved.set(key, value);
    this.saving ??= this.drain().finally(() => {
      this.saving = null;
    });
  }

  private async drain(): Promise<void> {
    for (const [key, value] of this.unsaved) {
      try {
        await (value === null ? this.storage.removeItem(key) : this.storage.setItem(key, value));
      } catch {
        // Keep it: the next change, or flush(), tries again.
        this.set({ saveFailed: true });
        return;
      }
      // A newer value may have arrived while this one was being written.
      if (this.unsaved.get(key) === value) this.unsaved.delete(key);
    }
    if (this.unsaved.size > 0) return this.drain();
    if (this.state.saveFailed) this.set({ saveFailed: false });
  }

  /** Waits for pending saves, trying once more if the last one failed. */
  async flush(): Promise<void> {
    await this.saving;
    if (this.unsaved.size === 0) return;
    this.saving ??= this.drain().finally(() => {
      this.saving = null;
    });
    await this.saving;
  }
}

// ── Finished workouts ────────────────────────────────────────────────────────

/** Saves finished workouts and, for an account, queues them for backup in the same write. */
export async function writeCompleted(storage: KeyValueStorage, owner: Owner, records: CompletedWorkout[]): Promise<void> {
  const pairs: [string, string][] = records.map((r) => [donePrefix(owner) + r.id, JSON.stringify(r)]);
  if (owner !== "guest") {
    const entry: OutboxEntry = { attempts: 0, refused: null };
    for (const r of records) pairs.push([outboxPrefix(owner) + r.id, JSON.stringify(entry)]);
  }
  await storage.multiSet(pairs);
}

async function readAll<T>(storage: KeyValueStorage, prefix: string): Promise<{ id: string; value: T }[]> {
  const keys = (await storage.getAllKeys()).filter((key) => key.startsWith(prefix));
  if (keys.length === 0) return [];
  const rows = await storage.multiGet(keys);
  return rows.flatMap(([key, raw]) => {
    const value = parse<T>(raw);
    return value ? [{ id: key.slice(prefix.length), value }] : [];
  });
}

/** This owner's finished workouts, newest first. */
export async function listCompleted(storage: KeyValueStorage, owner: Owner): Promise<CompletedWorkout[]> {
  const rows = await readAll<CompletedWorkout>(storage, donePrefix(owner));
  return rows
    .map((row) => row.value)
    .filter((r) => r.schemaVersion === 1 && Array.isArray(r.exercises))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export function listOutbox(storage: KeyValueStorage, owner: Owner): Promise<{ id: string; value: OutboxEntry }[]> {
  return readAll<OutboxEntry>(storage, outboxPrefix(owner));
}

/**
 * Moves guest workouts into an account after the person agrees to it.
 * Copies first and removes second, so stopping halfway repeats instead of losing.
 */
export async function claimGuestWorkouts(storage: KeyValueStorage, owner: `user:${number}`): Promise<number> {
  const records = await listCompleted(storage, "guest");
  if (records.length === 0) return 0;
  await writeCompleted(storage, owner, records);
  await storage.multiRemove(records.map((r) => donePrefix("guest") + r.id));
  return records.length;
}

/** A unique id for a workout, also used by the server to ignore repeats. */
export function newWorkoutId(): string {
  const native = globalThis.crypto?.randomUUID?.();
  if (native) return native;
  const hex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16));
  hex[12] = "4";
  hex[16] = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  const s = hex.join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}
