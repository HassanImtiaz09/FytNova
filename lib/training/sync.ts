/**
 * Backs finished workouts up to the person's account.
 *
 * The phone's copy is the original. An upload leaves the queue only when the
 * server has answered that it is saved, so "backed up" is never a guess. The
 * server knows a workout by its id, so sending one twice does no harm.
 */
import type { CompletedWorkout } from "./session";
import { donePrefix, listOutbox, outboxPrefix, type KeyValueStorage, type OutboxEntry, type Owner } from "./store";

export type AccountOwner = Exclude<Owner, "guest">;

export interface WorkoutBackend {
  /** False while the server would lose part of a workout. */
  isReady(): Promise<boolean>;
  /** Resolves only when the server confirms the workout is saved. */
  save(record: CompletedWorkout, userId: number): Promise<void>;
  /** Why the server will never take this workout. Null when it can work later. */
  refusal(error: unknown): string | null;
}

export interface SyncResult {
  backedUp: number;
  waiting: number;
  refused: number;
}

export function userIdOf(owner: AccountOwner): number {
  return Number(owner.slice("user:".length));
}

const running = new Map<Owner, Promise<SyncResult>>();

/** Sends everything that is waiting. Calls made while one is running share its result. */
export function backUpWorkouts(
  storage: KeyValueStorage,
  owner: AccountOwner,
  backend: WorkoutBackend,
  isCurrentOwner: () => boolean,
): Promise<SyncResult> {
  const current = running.get(owner);
  if (current) return current;
  const job = send(storage, owner, backend, isCurrentOwner).finally(() => running.delete(owner));
  running.set(owner, job);
  return job;
}

async function send(storage: KeyValueStorage, owner: AccountOwner, backend: WorkoutBackend, isCurrentOwner: () => boolean): Promise<SyncResult> {
  const queue = await listOutbox(storage, owner);
  const toSend = queue.filter((row) => !row.value.refused);
  const result: SyncResult = { backedUp: 0, waiting: 0, refused: queue.length - toSend.length };
  if (toSend.length === 0) return result;

  let canSend = await backend.isReady().catch(() => false);
  // What failed before goes last, so one workout can never hold up all the others.
  for (const { id, value: entry } of toSend.sort((a, b) => a.value.attempts - b.value.attempts)) {
    const key = outboxPrefix(owner) + id;
    const raw = canSend ? await storage.getItem(donePrefix(owner) + id) : null;
    // The sign-in on this phone is shared, so check whose it is right before every upload.
    if (!canSend || !isCurrentOwner()) {
      result.waiting++;
      continue;
    }
    if (!raw) {
      await storage.removeItem(key);
      continue;
    }
    try {
      await backend.save(JSON.parse(raw) as CompletedWorkout, userIdOf(owner));
      await storage.removeItem(key);
      result.backedUp++;
    } catch (error) {
      const refused = backend.refusal(error);
      await storage.setItem(key, JSON.stringify({ attempts: entry.attempts + 1, refused } satisfies OutboxEntry));
      if (refused) result.refused++;
      else {
        canSend = false;
        result.waiting++;
      }
    }
  }
  return result;
}
