import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { guestDataImports } from "../drizzle/schema";
import {
  GUEST_IMPORT_MAX_CHARS,
  GUEST_IMPORT_PROTOCOL,
  isGuestImportKey,
  type GuestImportAck,
} from "../shared/guest-import.js";
import { getDb } from "./db";

export interface GuestImportInput {
  key: string;
  /** Protocol 2: the exact string stored in AsyncStorage. */
  raw?: string;
  /** Legacy clients send the parsed value instead. */
  data?: unknown;
  protocol?: number;
}

/**
 * Store one guest-mode item verbatim for the signed-in user, then read it back
 * to prove it was persisted. Throws instead of acknowledging anything it could
 * not store, so the client keeps its local copy.
 */
export async function persistGuestImport(userId: number, input: GuestImportInput): Promise<GuestImportAck> {
  if (!isGuestImportKey(input.key)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: `Unsupported guest data key: ${input.key}` });
  }

  const raw = typeof input.raw === "string"
    ? input.raw
    : input.data === undefined ? undefined : JSON.stringify(input.data);
  if (raw === undefined) {
    throw new TRPCError({ code: "BAD_REQUEST", message: `No data supplied for ${input.key}` });
  }
  if (raw.length > GUEST_IMPORT_MAX_CHARS) {
    throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: `${input.key} is too large to import` });
  }

  const db = await getDb();
  if (!db) {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable; nothing was imported" });
  }

  await db
    .insert(guestDataImports)
    .values({ userId, storageKey: input.key, payload: raw, payloadLength: raw.length })
    .onDuplicateKeyUpdate({ set: { payload: raw, payloadLength: raw.length } });

  const [stored] = await db
    .select({ payload: guestDataImports.payload })
    .from(guestDataImports)
    .where(and(eq(guestDataImports.userId, userId), eq(guestDataImports.storageKey, input.key)))
    .limit(1);
  if (!stored || stored.payload !== raw) {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: `${input.key} could not be verified after saving` });
  }

  // Log sizes only: payloads are personal health data.
  console.log(`[GuestImport] user=${userId} key=${input.key} chars=${raw.length}`);

  if (input.protocol !== GUEST_IMPORT_PROTOCOL) {
    // Older app builds delete local data after any success response. Refuse
    // (after saving a backup) so they keep their local copy until updated.
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Your data was backed up, but this version of FytNova can't finish the import. Please update the app.",
    });
  }

  return { persisted: true, key: input.key, length: raw.length };
}
