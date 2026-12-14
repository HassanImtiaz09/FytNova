import { beforeEach, describe, expect, it, vi } from "vitest";

// In-memory AsyncStorage so the client import logic runs against real key/value state.
const store = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async (k: string) => store.get(k) ?? null),
    setItem: vi.fn(async (k: string, v: string) => void store.set(k, v)),
    removeItem: vi.fn(async (k: string) => void store.delete(k)),
    multiGet: vi.fn(async (ks: string[]) => ks.map((k) => [k, store.get(k) ?? null])),
    multiRemove: vi.fn(async (ks: string[]) => ks.forEach((k) => store.delete(k))),
  },
}));

import {
  GUEST_IMPORT_MARKER_KEY,
  hasGuestDataToMigrate,
  migrateGuestDataToAccount,
} from "../lib/guest-data-migration";

const MEALS = JSON.stringify([{ name: "Oats", calories: 350 }]);
const PROFILE = JSON.stringify({ name: "Guest", goal: "build_muscle" });

beforeEach(() => {
  store.clear();
  store.set("@peakpulse_today_meals", MEALS);
  store.set("@peakpulse_guest_profile", PROFILE);
});

describe("guest data import (client)", () => {
  it("keeps local data when the server acknowledges without persisting (the original data-loss bug)", async () => {
    // Exactly what the old server did: resolve successfully, store nothing.
    const result = await migrateGuestDataToAccount(async () => undefined as never);
    expect(result.success).toBe(false);
    expect(store.get("@peakpulse_today_meals")).toBe(MEALS);
    expect(store.get("@peakpulse_guest_profile")).toBe(PROFILE);
  });

  it("never deletes local data, even after a verified import, because the app still reads these keys", async () => {
    const result = await migrateGuestDataToAccount(async ({ key, raw }) => ({
      persisted: true, key, length: raw.length,
    }));
    expect(result.success).toBe(true);
    expect(result.migratedItems.sort()).toEqual(["@peakpulse_guest_profile", "@peakpulse_today_meals"]);
    expect(store.get("@peakpulse_today_meals")).toBe(MEALS);
    expect(store.get("@peakpulse_guest_profile")).toBe(PROFILE);
  });

  it("sends the exact stored string so the server copy is byte-for-byte faithful", async () => {
    const sent: Record<string, string> = {};
    store.set("@peakpulse_streak", "not json {");
    await migrateGuestDataToAccount(async ({ key, raw }) => {
      sent[key] = raw;
      return { persisted: true, key, length: raw.length };
    });
    expect(sent["@peakpulse_today_meals"]).toBe(MEALS);
    expect(sent["@peakpulse_streak"]).toBe("not json {");
  });

  it("treats a mismatched acknowledgement as a failure", async () => {
    const result = await migrateGuestDataToAccount(async ({ key, raw }) => ({
      persisted: true, key, length: raw.length - 1,
    }));
    expect(result.success).toBe(false);
    expect(result.failedItems).toHaveLength(2);
  });

  it("records partial failures without marking the import complete, so it can be retried", async () => {
    const result = await migrateGuestDataToAccount(async ({ key, raw }) => {
      if (key === "@peakpulse_today_meals") throw new Error("network down");
      return { persisted: true, key, length: raw.length };
    });
    expect(result.success).toBe(false);
    expect(result.failedItems).toEqual(["@peakpulse_today_meals"]);
    expect(store.has(GUEST_IMPORT_MARKER_KEY)).toBe(false);
    expect(await hasGuestDataToMigrate()).toBe(true);
  });

  it("stops prompting once every item is verified as stored", async () => {
    await migrateGuestDataToAccount(async ({ key, raw }) => ({ persisted: true, key, length: raw.length }));
    expect(store.has(GUEST_IMPORT_MARKER_KEY)).toBe(true);
    expect(await hasGuestDataToMigrate()).toBe(false);
  });
});
