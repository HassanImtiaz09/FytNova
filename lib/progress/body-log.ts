/**
 * Weight, body fat, notes and photos a person adds about their own body.
 *
 * The phone's copy is the original. Numbers and notes are also backed up to the
 * account. Photos added here never leave the phone.
 */
import { localDateOf } from "@/lib/local-date";
import { ownsEarlierData, type KeyValueStorage, type Owner } from "@/lib/training/store";

export interface BodyEntry {
  id: string;
  /** When it was measured, as an ISO time. */
  at: string;
  weightKg?: number;
  bodyFatPercent?: number;
  note?: string;
  /** The name of a photo file on this phone, or a whole address from an older version. */
  photo?: string;
  /** An AI guessed the body fat from a photo, in an older version. */
  guessed?: boolean;
  /** Its number in the account, once it is there. */
  accountId?: number;
  /** Its number among the photo check-ins an older version saved in the account. */
  checkInId?: number;
}

/** What the account keeps, as the server sends it. */
export interface AccountEntry {
  id: number;
  weightKg: number | null;
  bodyFatPercent: number | null;
  note: string | null;
  recordedAt: Date | string;
}
export interface AccountCheckIn {
  id: number;
  weightKg: number | null;
  bodyFatEstimate: number | null;
  photoUrl: string | null;
  createdAt: Date | string;
}
export interface BodyAccount {
  /** False while the server is too old to delete check-ins together with the account. */
  isReady(): Promise<boolean>;
  entries(): Promise<AccountEntry[]>;
  checkIns(): Promise<AccountCheckIn[]>;
  /** Resolves with the entry's number once the server has it. */
  save(entry: BodyEntry): Promise<number>;
}

/** The most the server sends at once. */
export const ACCOUNT_LIMIT = 500;

const logKey = (owner: Owner) => `@progress/v1/${owner}/body`;
/** Where older versions kept check-ins and photos, without saying whose they were. */
const OLD_DAILY_KEY = "peakpulse_checkins";
const OLD_PHOTO_CHECK_IN_KEY = "progress_checkin_history";
const OLD_PHOTOS_KEY = "@progress_photos";

const newestFirst = (a: BodyEntry, b: BodyEntry) => b.at.localeCompare(a.at);
const amount = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined);
const words = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined);

/** Null when there is no usable date, or nothing was recorded. */
function entryFrom(
  id: string,
  when: unknown,
  values: { weight?: unknown; fat?: unknown; guess?: unknown; note?: unknown; photo?: unknown },
  link: Pick<BodyEntry, "accountId" | "checkInId"> = {},
): BodyEntry | null {
  const at = new Date(when as string);
  const guess = amount(values.guess);
  const found = {
    weightKg: amount(values.weight),
    bodyFatPercent: amount(values.fat) ?? guess,
    note: words(values.note),
    photo: words(values.photo),
  };
  if (Number.isNaN(at.getTime()) || Object.values(found).every((value) => value === undefined)) return null;
  return { id, at: at.toISOString(), ...found, ...(guess ? { guessed: true } : {}), ...link };
}

const isEntry = (entry: BodyEntry | null): entry is BodyEntry => entry !== null;

async function readOldList(storage: KeyValueStorage, key: string): Promise<any[]> {
  const saved = await storage.getItem(key);
  try {
    const list = JSON.parse(saved ?? "[]");
    return Array.isArray(list) ? list.filter(Boolean) : [];
  } catch {
    return [];
  }
}

async function readOldCheckIns(storage: KeyValueStorage): Promise<BodyEntry[]> {
  const [daily, withPhoto, photos] = await Promise.all([OLD_DAILY_KEY, OLD_PHOTO_CHECK_IN_KEY, OLD_PHOTOS_KEY].map((key) => readOldList(storage, key)));
  return [
    // These only kept the day, so noon stands in for the time.
    ...daily.map((c) => entryFrom(`old-daily-${c.date}`, `${c.date}T12:00:00`, { weight: c.weightKg, guess: c.estimatedBF, note: c.notes, photo: c.photoUrl ?? c.photoUri })),
    ...withPhoto.map((c) => entryFrom(`old-check-in-${c.date}`, c.date, { weight: c.weightKg, guess: c.bodyFatEstimate, photo: c.photoUrl })),
    ...photos.map((p) => entryFrom(`old-photo-${p.date}`, p.date, { note: p.note, photo: p.uri })),
  ]
    .filter(isEntry)
    .sort(newestFirst);
}

/** Newest first. Rejects when the saved log cannot be read, so that nothing is ever written over it. */
export async function loadBodyLog(storage: KeyValueStorage, owner: Owner): Promise<BodyEntry[]> {
  const saved = await storage.getItem(logKey(owner));
  if (saved !== null) return JSON.parse(saved);
  return (await ownsEarlierData(storage, owner)) ? readOldCheckIns(storage) : [];
}

const listeners = new Set<() => void>();
export function onBodyLogChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

let changes: Promise<unknown> = Promise.resolve();

/** Changes happen one after another, so two at once never lose each other's work. */
export function changeBodyLog(storage: KeyValueStorage, owner: Owner, change: (log: BodyEntry[]) => BodyEntry[]): Promise<BodyEntry[]> {
  const job = changes.then(async () => {
    const log = change(await loadBodyLog(storage, owner)).sort(newestFirst);
    await storage.setItem(logKey(owner), JSON.stringify(log));
    listeners.forEach((listener) => listener());
    return log;
  });
  changes = job.catch(() => {});
  return job;
}

const isLinked = (entry: BodyEntry) => entry.accountId !== undefined || entry.checkInId !== undefined;

/** A photo alone has nothing to back up: photos stay on the phone. */
export const waitsForBackup = (entry: BodyEntry) =>
  !isLinked(entry) && (entry.weightKg !== undefined || entry.bodyFatPercent !== undefined || entry.note !== undefined);

const sameReading = (a: BodyEntry, b: BodyEntry) =>
  localDateOf(new Date(a.at)) === localDateOf(new Date(b.at)) && a.weightKg === b.weightKg && a.bodyFatPercent === b.bodyFatPercent;

/**
 * The phone's log together with what the account has. An entry that was saved
 * while the answer got lost is recognised by its day and numbers, not sent twice.
 */
export function mergeAccount(log: BodyEntry[], entries: AccountEntry[], checkIns: AccountCheckIn[]): BodyEntry[] {
  const ids = new Set(entries.map((entry) => entry.id));
  // Gone from the account means deleted on another phone, but only if the account sent everything it has.
  const complete = entries.length < ACCOUNT_LIMIT;
  const merged = log.filter((entry) => !complete || entry.accountId === undefined || ids.has(entry.accountId)).map((entry) => ({ ...entry }));

  const add = (found: BodyEntry | null, link: "accountId" | "checkInId") => {
    if (!found || merged.some((entry) => entry[link] === found[link])) return;
    const same = merged.find((entry) => !isLinked(entry) && sameReading(entry, found));
    if (same) same[link] = found[link];
    else merged.push(found);
  };
  for (const e of entries) add(entryFrom(`account-${e.id}`, e.recordedAt, { weight: e.weightKg, fat: e.bodyFatPercent, note: e.note }, { accountId: e.id }), "accountId");
  for (const c of checkIns) add(entryFrom(`check-in-${c.id}`, c.createdAt, { weight: c.weightKg, guess: c.bodyFatEstimate, photo: c.photoUrl }, { checkInId: c.id }), "checkInId");
  return merged;
}

const wasAnswered = (error: unknown) => (error as { data?: { httpStatus?: number } } | null)?.data?.httpStatus !== undefined;

let backups: Promise<unknown> = Promise.resolve();

/** Backs up what is waiting, and picks up what was added on another phone. One at a time, so nothing is sent twice. */
export function backUpBodyLog(storage: KeyValueStorage, owner: Owner, account: BodyAccount, isStillSignedIn: () => boolean): Promise<void> {
  const job = backups.then(async () => {
    if (!isStillSignedIn()) return;
    const [entries, checkIns] = await Promise.all([account.entries(), account.checkIns()]);
    if (!isStillSignedIn()) return;
    const log = await changeBodyLog(storage, owner, (mine) => mergeAccount(mine, entries, checkIns));
    const waiting = log.filter(waitsForBackup);
    if (waiting.length === 0 || !(await account.isReady())) return;
    for (const entry of waiting) {
      if (!isStillSignedIn()) return;
      const accountId = await account.save(entry).catch((error) => {
        if (wasAnswered(error)) return null;
        throw error;
      });
      if (accountId === null) continue; // One the server won't take must not hold up the rest.
      await changeBodyLog(storage, owner, (mine) => mine.map((e) => (e.id === entry.id ? { ...e, accountId } : e)));
    }
  });
  backups = job.catch(() => {});
  return job;
}

/** Adds what was logged as a guest to the account, and then forgets the guest's copy. */
export async function moveGuestBodyLog(storage: KeyValueStorage, account: Exclude<Owner, "guest">): Promise<void> {
  const guest = await loadBodyLog(storage, "guest");
  if (guest.length === 0) return;
  await changeBodyLog(storage, account, (log) => [...log, ...guest.filter((entry) => !log.some((mine) => mine.id === entry.id))]);
  await storage.removeItem(logKey("guest"));
}
