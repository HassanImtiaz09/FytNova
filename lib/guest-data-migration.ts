/**
 * Guest Data Migration Service
 *
 * When a guest signs in, this copies their locally stored guest-mode data to
 * their account on the server.
 *
 * Safety rules:
 * - Each item is sent as the exact string stored on the device, and only
 *   counts as imported when the server acknowledges the same key and length.
 * - Local data is never deleted here: the app still reads several of these
 *   keys after sign-in, so removing them would hide the user's data.
 * - The prompt stops appearing only after every item was verified as stored.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  GUEST_IMPORT_KEYS,
  GUEST_IMPORT_PROTOCOL,
  type GuestImportAck,
} from "@/shared/guest-import";

/** Set once every guest item has been verified as stored on the server. */
export const GUEST_IMPORT_MARKER_KEY = "@fytnova_guest_import_v2";

export interface GuestImportItem {
  key: string;
  raw: string;
  protocol: typeof GUEST_IMPORT_PROTOCOL;
}

/** Sends one item to the server and returns its acknowledgement. */
export type GuestUploadFn = (item: GuestImportItem) => Promise<GuestImportAck | unknown>;

export interface MigrationResult {
  success: boolean;
  migratedItems: string[];
  failedItems: string[];
  totalItemsFound: number;
  errors: string[];
}

/**
 * Collect all guest data from AsyncStorage as the exact stored strings.
 */
export async function collectGuestData(): Promise<Record<string, string>> {
  const data: Record<string, string> = {};
  const pairs = await AsyncStorage.multiGet([...GUEST_IMPORT_KEYS]);
  for (const [key, value] of pairs) {
    if (value !== null) data[key] = value;
  }
  return data;
}

/**
 * Check if there is guest data that has not yet been verifiably imported.
 */
export async function hasGuestDataToMigrate(): Promise<boolean> {
  if ((await AsyncStorage.getItem(GUEST_IMPORT_MARKER_KEY)) !== null) return false;

  const criticalKeys = [
    "@peakpulse_workout_sessions",
    "@peakpulse_today_meals",
    "@peakpulse_progress_photos",
    "@peakpulse_workout_plan",
    "@peakpulse_meal_plan",
    "@peakpulse_body_scans",
    "@peakpulse_personal_records",
  ];

  const pairs = await AsyncStorage.multiGet(criticalKeys);
  return pairs.some(([, value]) => {
    if (!value) return false;
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.length > 0;
      if (typeof parsed === "object" && parsed !== null) return Object.keys(parsed).length > 0;
      return true;
    } catch {
      return false;
    }
  });
}

function isMatchingAck(ack: unknown, key: string, raw: string): boolean {
  if (typeof ack !== "object" || ack === null) return false;
  const a = ack as Partial<GuestImportAck>;
  return a.persisted === true && a.key === key && a.length === raw.length;
}

/**
 * Copy all guest data to the signed-in user's account.
 * Local data is left in place whatever the outcome.
 */
export async function migrateGuestDataToAccount(uploadFn: GuestUploadFn): Promise<MigrationResult> {
  const result: MigrationResult = {
    success: false,
    migratedItems: [],
    failedItems: [],
    totalItemsFound: 0,
    errors: [],
  };

  try {
    const entries = Object.entries(await collectGuestData());
    result.totalItemsFound = entries.length;

    for (const [key, raw] of entries) {
      try {
        const ack = await uploadFn({ key, raw, protocol: GUEST_IMPORT_PROTOCOL });
        if (isMatchingAck(ack, key, raw)) {
          result.migratedItems.push(key);
        } else {
          result.failedItems.push(key);
          result.errors.push(`${key}: server did not confirm it was saved`);
        }
      } catch (err: any) {
        result.failedItems.push(key);
        result.errors.push(`${key}: ${err?.message ?? "Unknown error"}`);
      }
    }

    result.success = result.failedItems.length === 0;
    if (result.success) {
      await AsyncStorage.setItem(
        GUEST_IMPORT_MARKER_KEY,
        JSON.stringify({ importedAt: new Date().toISOString(), keys: result.migratedItems }),
      );
    }
  } catch (err: any) {
    result.success = false;
    result.errors.push(`Migration failed: ${err?.message ?? "Unknown error"}`);
  }

  return result;
}

/**
 * Show a migration prompt to the user after they sign up.
 * Returns true if user wants to migrate, false if they want fresh start.
 */
export function getMigrationPromptConfig() {
  return {
    title: "Import Your Data?",
    message:
      "We found workout sessions, meal logs, and other data from your guest account. " +
      "Would you like to import it into your new account?",
    confirmLabel: "Import My Data",
    cancelLabel: "Start Fresh",
  };
}
