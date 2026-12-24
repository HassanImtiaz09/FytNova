import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ACCOUNT_LIMIT, backUpBodyLog, changeBodyLog, loadBodyLog, mergeAccount, moveGuestBodyLog,
  type AccountCheckIn, type AccountEntry, type BodyAccount, type BodyEntry,
} from "@/lib/progress/body-log";
import { amountText, describeChange, readingsOf, ticksFor, typedAmount } from "@/lib/progress/trend";
import type { KeyValueStorage } from "@/lib/training/store";

const ME = "user:7" as const;
const MY_LOG = "@progress/v1/user:7/body";

let data: Map<string, string>;
let storage: KeyValueStorage;

beforeEach(() => {
  data = new Map([["@training/v1/earlier-owner", ME]]);
  storage = {
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => void data.set(key, value),
    removeItem: async (key) => void data.delete(key),
  } as KeyValueStorage;
});

const weighed = (id: string, at: string, weightKg: number): BodyEntry => ({ id, at, weightKg });
const add = (entry: BodyEntry) => changeBodyLog(storage, ME, (log) => [...log, entry]);

/** An account that behaves like the server. `lose` makes it save without the answer arriving. */
function fakeAccount(entries: AccountEntry[] = [], checkIns: AccountCheckIn[] = []) {
  const account = {
    kept: entries,
    lose: false,
    current: true,
    isReady: async () => account.current,
    entries: async () => account.kept,
    checkIns: async () => checkIns,
    save: vi.fn(async (entry: BodyEntry) => {
      const id = account.kept.length + 1;
      account.kept = [...account.kept, { id, weightKg: entry.weightKg ?? null, bodyFatPercent: entry.bodyFatPercent ?? null, note: entry.note ?? null, recordedAt: entry.at }];
      if (account.lose) throw new Error("no connection");
      return id;
    }),
  };
  return account satisfies BodyAccount;
}
const backUp = (account: BodyAccount, isStillSignedIn = () => true) => backUpBodyLog(storage, ME, account, isStillSignedIn);

describe("check-ins from older versions", () => {
  beforeEach(() => {
    data.set("peakpulse_checkins", JSON.stringify([{ date: "2026-11-02", weightKg: 80, estimatedBF: 21, photoUri: "file:///cache/a.jpg", notes: " " }, { date: "nonsense", weightKg: 80 }]));
    data.set("progress_checkin_history", JSON.stringify([{ date: "2026-12-01T08:00:00.000Z", weightKg: 79, bodyFatEstimate: null, photoUrl: null }]));
    data.set("@progress_photos", JSON.stringify([{ uri: "file:///cache/b.jpg", date: "2026-10-01T08:00:00.000Z" }]));
  });

  it("are read, and body fat an AI guessed is marked as a guess", async () => {
    expect(await loadBodyLog(storage, ME)).toMatchObject([
      { at: "2026-12-01T08:00:00.000Z", weightKg: 79 },
      { at: new Date(2026, 10, 2, 12).toISOString(), weightKg: 80, bodyFatPercent: 21, guessed: true, photo: "file:///cache/a.jpg" },
      { at: "2026-10-01T08:00:00.000Z", photo: "file:///cache/b.jpg" },
    ]);
  });

  it("are not shown to anyone else on the phone", async () => {
    expect(await loadBodyLog(storage, "user:12")).toEqual([]);
    expect(await loadBodyLog(storage, "guest")).toEqual([]);
  });

  it("stay after something new is added", async () => {
    await add(weighed("new", "2026-12-24T08:00:00.000Z", 78));
    expect((await loadBodyLog(storage, ME)).map((entry) => entry.weightKg)).toEqual([78, 79, 80, undefined]);
  });
});

describe("keeping the log", () => {
  it("keeps both of two entries added at once", async () => {
    await Promise.all([add(weighed("a", "2026-12-01T08:00:00.000Z", 80)), add(weighed("b", "2026-12-02T08:00:00.000Z", 79))]);
    expect((await loadBodyLog(storage, ME)).map((entry) => entry.id)).toEqual(["b", "a"]);
  });

  it("never saves a log without the older entries because those could not be read", async () => {
    data.set("@progress_photos", JSON.stringify([{ uri: "file:///cache/b.jpg", date: "2026-10-01T08:00:00.000Z" }]));
    const read = storage.getItem;
    storage.getItem = async (key) => {
      if (key === "@progress_photos") throw new Error("database is locked");
      return read(key);
    };
    await expect(add(weighed("a", "2026-12-01T08:00:00.000Z", 80))).rejects.toThrow("locked");
    storage.getItem = read;
    expect(await loadBodyLog(storage, ME)).toHaveLength(1);
  });

  it("never writes over a log it cannot read", async () => {
    data.set(MY_LOG, "{broken");
    await expect(add(weighed("a", "2026-12-01T08:00:00.000Z", 80))).rejects.toThrow();
    expect(data.get(MY_LOG)).toBe("{broken");
  });

  it("moves a guest's log to the account once, even when the move is repeated", async () => {
    await changeBodyLog(storage, "guest", () => [weighed("g", "2026-12-01T08:00:00.000Z", 80)]);
    const guestLog = data.get("@progress/v1/guest/body")!;
    await add(weighed("mine", "2026-12-02T08:00:00.000Z", 79));
    await moveGuestBodyLog(storage, ME);
    data.set("@progress/v1/guest/body", guestLog); // The app closed before the guest's copy was removed.
    await moveGuestBodyLog(storage, ME);
    expect((await loadBodyLog(storage, ME)).map((entry) => entry.id)).toEqual(["mine", "g"]);
    expect(await loadBodyLog(storage, "guest")).toEqual([]);
  });
});

describe("backing up to the account", () => {
  it("sends each entry once, and never a photo", async () => {
    await add({ ...weighed("a", "2026-12-01T08:00:00.000Z", 80), photo: "a.jpg" });
    await add({ id: "only-photo", at: "2026-12-02T08:00:00.000Z", photo: "b.jpg" });
    const account = fakeAccount();
    await Promise.all([backUp(account), backUp(account)]);
    expect(account.save).toHaveBeenCalledTimes(1);
    expect(account.kept).toEqual([{ id: 1, weightKg: 80, bodyFatPercent: null, note: null, recordedAt: "2026-12-01T08:00:00.000Z" }]);
    expect(await loadBodyLog(storage, ME)).toMatchObject([{ id: "only-photo" }, { id: "a", accountId: 1, photo: "a.jpg" }]);
  });

  it("does not send an entry again when only the answer got lost", async () => {
    await add(weighed("a", "2026-12-01T08:00:00.000Z", 80));
    const account = fakeAccount();
    account.lose = true;
    await expect(backUp(account)).rejects.toThrow("no connection");
    account.lose = false;
    await backUp(account);
    expect(account.kept).toHaveLength(1);
    expect(await loadBodyLog(storage, ME)).toMatchObject([{ id: "a", accountId: 1 }]);
  });

  it("keeps two equal readings on one day as two", async () => {
    await add(weighed("morning", "2026-12-01T08:00:00.000Z", 80));
    await add(weighed("noon", "2026-12-01T12:00:00.000Z", 80));
    const account = fakeAccount();
    await backUp(account);
    await backUp(account);
    expect(account.kept).toHaveLength(2);
    expect(await loadBodyLog(storage, ME)).toHaveLength(2);
  });

  it("picks up what another phone added, and lets go of what it deleted", async () => {
    await add({ ...weighed("deleted-elsewhere", "2026-12-01T08:00:00.000Z", 80), accountId: 5 });
    await backUp(fakeAccount([{ id: 6, weightKg: 79, bodyFatPercent: null, note: null, recordedAt: new Date("2026-12-03T08:00:00.000Z") }]));
    expect(await loadBodyLog(storage, ME)).toEqual([{ id: "account-6", at: "2026-12-03T08:00:00.000Z", weightKg: 79, accountId: 6 }]);
  });

  it("deletes nothing when the account may have more than it sent", () => {
    const many = Array.from({ length: ACCOUNT_LIMIT }, (_, i) => ({ id: i + 100, weightKg: 70 + i / 100, bodyFatPercent: null, note: null, recordedAt: "2026-12-03T08:00:00.000Z" }));
    expect(mergeAccount([{ ...weighed("old", "2024-01-01T08:00:00.000Z", 85), accountId: 5 }], many, []).some((entry) => entry.id === "old")).toBe(true);
  });

  it("waits while the server is too old to delete them with the account", async () => {
    await add(weighed("a", "2026-12-01T08:00:00.000Z", 80));
    const account = fakeAccount();
    account.current = false;
    await backUp(account);
    expect(account.save).not.toHaveBeenCalled();
    account.current = true;
    await backUp(account);
    expect(account.kept).toHaveLength(1);
  });

  it("does not let one entry the server won't take hold up the others", async () => {
    await add(weighed("a", "2026-12-01T08:00:00.000Z", 80));
    await add(weighed("b", "2026-12-02T08:00:00.000Z", 79));
    await add(weighed("c", "2026-12-03T08:00:00.000Z", 78));
    const account = fakeAccount();
    const { save } = account;
    await backUp({ ...account, save: async (entry) => {
      if (entry.id === "b") throw Object.assign(new Error("too long"), { data: { httpStatus: 400 } });
      return save(entry);
    } });
    expect((await loadBodyLog(storage, ME)).map((entry) => [entry.id, entry.accountId !== undefined])).toEqual([["c", true], ["b", false], ["a", true]]);
  });

  it("stops when someone else signs in", async () => {
    await add(weighed("a", "2026-12-01T08:00:00.000Z", 80));
    const account = fakeAccount();
    let signedIn = true;
    const entries = account.entries;
    account.entries = async () => {
      signedIn = false;
      return entries();
    };
    await backUp(account, () => signedIn);
    expect(account.save).not.toHaveBeenCalled();
  });
});

describe("the chart", () => {
  it("leaves out what an AI guessed, and starts with the oldest", () => {
    const log: BodyEntry[] = [
      { id: "c", at: "2026-12-03T08:00:00.000Z", weightKg: 78, bodyFatPercent: 18 },
      { id: "b", at: "2026-12-02T08:00:00.000Z", bodyFatPercent: 25, guessed: true },
      { id: "a", at: "2026-12-01T08:00:00.000Z", weightKg: 80 },
    ];
    expect(readingsOf(log, "weightKg").map(({ value }) => value)).toEqual([80, 78]);
    expect(readingsOf(log, "bodyFatPercent").map(({ value }) => value)).toEqual([18]);
    expect(readingsOf(log, "weightKg", new Date("2026-12-02").getTime())).toHaveLength(1);
  });

  it("puts round numbers around the readings, and keeps a small change small", () => {
    expect(ticksFor([18, 18.2])).toEqual([17, 18, 19, 20]);
    expect(ticksFor([80])).toEqual([79, 80, 81]);
    expect(ticksFor([62, 91])).toEqual([60, 80, 100]);
  });

  it("states a change without judging it", () => {
    const readings = [{ at: 1, value: 80 }, { at: 2, value: 78.4 }, { at: 3, value: 80 }, { at: 4, value: 81 }];
    const day = (at: number) => `day ${at}`;
    expect(readings.map((_, i) => describeChange(readings, i, "kg", day))).toEqual(["The first one shown", "1.6 kg less than on day 1", "The same as on day 1", "1 kg more than on day 1"]);
    expect(amountText(18.25, "%")).toBe("18.3%");
  });

  it("reads numbers with a comma, and refuses ones that can't be right", () => {
    expect([typedAmount("78,4", 20, 400), typedAmount(" 78.4 ", 20, 400), typedAmount("", 20, 400), typedAmount("7", 20, 400), typedAmount("abc", 20, 400)]).toEqual([78.4, 78.4, undefined, null, null]);
  });
});
