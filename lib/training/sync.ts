/**
 * Backs finished workouts up to the person's account.
 *
 * The phone's copy is the original. An upload leaves the queue only when the
 * server has answered that it is saved, so "backed up" is never a guess.
 */
import type { CompletedWorkout } from "./session";
import { donePrefix, listOutbox, outboxPrefix, type KeyValueStorage, type OutboxEntry, type Owner } from "./store";

export type AccountOwner = Exclude<Owner, "guest">;

export type SaveFailure =
  | { kind: "retry" } // No connection, or the server is having trouble.
  | { kind: "signedOut" }
  | { kind: "refused"; reason: string }; // Sending the same thing again cannot work.

export interface WorkoutBackend {
  /** Resolves only when the server confirms the workout is saved. */
  save(record: CompletedWorkout, userId: number): Promise<void>;
  /** True when the server already has this workout, sent at or after `since`. */
  has(record: CompletedWorkout, since: number): Promise<boolean>;
  explain(error: unknown): SaveFailure;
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
  options: { now: () => number; isCurrentOwner: () => boolean },
): Promise<SyncResult> {
  const current = running.get(owner);
  if (current) return current;
  const job = send(storage, owner, backend, options).finally(() => running.delete(owner));
  running.set(owner, job);
  return job;
}

async function send(
  storage: KeyValueStorage,
  owner: AccountOwner,
  backend: WorkoutBackend,
  { now, isCurrentOwner }: { now: () => number; isCurrentOwner: () => boolean },
): Promise<SyncResult> {
  const queue = await listOutbox(storage, owner);
  const result: SyncResult = { backedUp: 0, waiting: 0, refused: 0 };
  let stopped = false;

  for (const { id, value: entry } of queue) {
    if (entry.refused) {
      result.refused++;
      continue;
    }
    // The sign-in on this phone is shared, so check whose it is right before every upload.
    if (stopped || !isCurrentOwner()) {
      result.waiting++;
      continue;
    }
    const key = outboxPrefix(owner) + id;
    const raw = await storage.getItem(donePrefix(owner) + id);
    if (!raw) {
      await storage.removeItem(key);
      continue;
    }
    const record = JSON.parse(raw) as CompletedWorkout;
    const firstSentAt = entry.firstSentAt ?? now();
    const attempt: OutboxEntry = { attempts: entry.attempts + 1, firstSentAt, refused: null };
    try {
      // An earlier try may have arrived even though its reply did not.
      const alreadyThere = entry.firstSentAt !== null && (await backend.has(record, entry.firstSentAt));
      if (!alreadyThere) {
        // Written before sending: if the app dies now, the next try knows to look first.
        await storage.setItem(key, JSON.stringify(attempt));
        await backend.save(record, userIdOf(owner));
      }
      await storage.removeItem(key);
      result.backedUp++;
    } catch (error) {
      const failure = backend.explain(error);
      if (failure.kind === "refused") {
        await storage.setItem(key, JSON.stringify({ ...attempt, refused: failure.reason }));
        result.refused++;
      } else {
        stopped = true;
        result.waiting++;
      }
    }
  }
  return result;
}
