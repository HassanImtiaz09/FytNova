/**
 * Contract shared by the app and the API for importing guest-mode data.
 *
 * Protocol 2: the client sends each AsyncStorage value as its exact stored
 * string; the server stores it verbatim, reads it back, and acknowledges with
 * the stored length. The client only counts an item as imported when the
 * acknowledgement matches what it sent.
 */
export const GUEST_IMPORT_PROTOCOL = 2 as const;

/** Every AsyncStorage key guest mode may hold. Unknown keys are rejected. */
export const GUEST_IMPORT_KEYS = [
  "@peakpulse_guest_profile",
  "@peakpulse_onboarding_data",
  "@peakpulse_workout_plan",
  "@peakpulse_meal_plan",
  "@peakpulse_today_meals",
  "@peakpulse_calorie_goal",
  "@user_macro_targets",
  "@peakpulse_meal_favourites",
  "@peakpulse_progress_photos",
  "@peakpulse_workout_sessions",
  "@peakpulse_personal_records",
  "@peakpulse_streak",
  "@peakpulse_weekly_goals",
  "@peakpulse_body_scans",
  "@peakpulse_pantry_items",
  "@peakpulse_profile_photo",
  "@peakpulse_display_name",
  // Stored only as an archived copy. Never used to grant entitlements.
  "@peakpulse_subscription",
  "@peakpulse_preferences",
] as const;

export type GuestImportKey = (typeof GUEST_IMPORT_KEYS)[number];

/** Per-item size cap (characters). MEDIUMTEXT holds 16 MB; keep well below. */
export const GUEST_IMPORT_MAX_CHARS = 4 * 1024 * 1024;

export function isGuestImportKey(key: string): key is GuestImportKey {
  return (GUEST_IMPORT_KEYS as readonly string[]).includes(key);
}

export interface GuestImportAck {
  persisted: true;
  key: string;
  length: number;
}
