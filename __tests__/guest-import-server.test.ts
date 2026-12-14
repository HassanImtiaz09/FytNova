import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Minimal fake of the drizzle calls persistGuestImport makes, backed by a Map
// keyed on (userId, storageKey) to mirror the table's unique index.
const mocks = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("../server/db", () => ({ getDb: mocks.getDb }));

import { persistGuestImport } from "../server/guest-import";
import { GUEST_IMPORT_MAX_CHARS, GUEST_IMPORT_PROTOCOL } from "../shared/guest-import";

type Row = { userId: number; storageKey: string; payload: string; payloadLength: number };

function fakeDb(rows: Map<string, Row>, opts: { corruptReads?: boolean } = {}) {
  let lastWritten: Row | undefined;
  return {
    insert: () => ({
      values: (v: Row) => ({
        onDuplicateKeyUpdate: async ({ set }: { set: Partial<Row> }) => {
          const id = `${v.userId}:${v.storageKey}`;
          const existing = rows.get(id);
          lastWritten = existing ? { ...existing, ...set } : v;
          rows.set(id, lastWritten);
        },
      }),
    }),
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => {
            if (!lastWritten) return [];
            return [{ payload: opts.corruptReads ? lastWritten.payload.slice(1) : lastWritten.payload }];
          },
        }),
      }),
    }),
  };
}

const MEALS = JSON.stringify([{ name: "Oats", calories: 350 }]);
let rows: Map<string, Row>;

beforeEach(() => {
  rows = new Map();
  mocks.getDb.mockResolvedValue(fakeDb(rows));
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const v2 = (key: string, raw: string) => ({ key, raw, protocol: GUEST_IMPORT_PROTOCOL });

describe("guest data import (server)", () => {
  it("stores the payload verbatim and acknowledges its length", async () => {
    const ack = await persistGuestImport(7, v2("@peakpulse_today_meals", MEALS));
    expect(ack).toEqual({ persisted: true, key: "@peakpulse_today_meals", length: MEALS.length });
    expect(rows.get("7:@peakpulse_today_meals")?.payload).toBe(MEALS);
  });

  it("is idempotent: retrying the same key overwrites a single row", async () => {
    await persistGuestImport(7, v2("@peakpulse_today_meals", MEALS));
    await persistGuestImport(7, v2("@peakpulse_today_meals", MEALS));
    expect(rows.size).toBe(1);
  });

  it("keeps different users' data separate", async () => {
    await persistGuestImport(7, v2("@peakpulse_today_meals", MEALS));
    await persistGuestImport(8, v2("@peakpulse_today_meals", "[]"));
    expect(rows.get("7:@peakpulse_today_meals")?.payload).toBe(MEALS);
    expect(rows.get("8:@peakpulse_today_meals")?.payload).toBe("[]");
  });

  it("rejects unknown keys instead of silently skipping them", async () => {
    await expect(persistGuestImport(7, v2("@something_else", "1"))).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(rows.size).toBe(0);
  });

  it("rejects requests with no data", async () => {
    await expect(persistGuestImport(7, { key: "@peakpulse_streak", protocol: 2 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("rejects oversized payloads", async () => {
    const big = "x".repeat(GUEST_IMPORT_MAX_CHARS + 1);
    await expect(persistGuestImport(7, v2("@peakpulse_streak", big))).rejects.toMatchObject({ code: "PAYLOAD_TOO_LARGE" });
  });

  it("fails loudly when the database is unavailable", async () => {
    mocks.getDb.mockResolvedValue(null);
    await expect(persistGuestImport(7, v2("@peakpulse_today_meals", MEALS))).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
  });

  it("fails when the stored copy does not read back identically", async () => {
    mocks.getDb.mockResolvedValue(fakeDb(rows, { corruptReads: true }));
    await expect(persistGuestImport(7, v2("@peakpulse_today_meals", MEALS))).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
  });

  it("backs up data from old app builds but refuses to acknowledge, so they keep their local copy", async () => {
    const parsed = [{ name: "Oats", calories: 350 }];
    await expect(persistGuestImport(7, { key: "@peakpulse_today_meals", data: parsed })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(rows.get("7:@peakpulse_today_meals")?.payload).toBe(JSON.stringify(parsed));
  });

  it("never logs payload contents", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await persistGuestImport(7, v2("@peakpulse_today_meals", MEALS));
    expect(log.mock.calls.flat().join(" ")).not.toContain("Oats");
  });
});
