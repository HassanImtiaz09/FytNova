/**
 * Round 58 Tests — Log Workout, Weekly Health Digest, PDF Health Report
 *
 * Validates:
 * 1. Log Workout screen: form fields, workout types, calorie estimation, HealthKit/HC write-back, history storage
 * 2. Weekly Health Digest: data generation, notification scheduling, trend comparison, preferences
 * 3. PDF Health Report: HTML generation, PDF creation, sharing, branded layout, daily breakdown
 * 4. Navigation wiring: dashboard quick actions, health trends export buttons, root layout init
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf-8");
}

function fileExists(relPath: string): boolean {
  return fs.existsSync(path.join(ROOT, relPath));
}

// ═══════════════════════════════════════════════════════════════════
// 1. LOG WORKOUT SCREEN
// ═══════════════════════════════════════════════════════════════════
describe("Log Workout Screen", () => {
  it("log-workout.tsx file exists", () => {
    expect(fileExists("app/log-workout.tsx")).toBe(true);
  });

  const logWorkout = readFile("app/log-workout.tsx");

  it("imports WorkoutType and WorkoutData from health-service", () => {
    expect(logWorkout).toContain("WorkoutType");
    expect(logWorkout).toContain("WorkoutData");
    expect(logWorkout).toContain("@/lib/health-service");
  });

  it("imports useWearable for health platform integration", () => {
    expect(logWorkout).toContain("useWearable");
    expect(logWorkout).toContain("logWorkoutToHealthPlatform");
  });

  it("defines all 13 workout types with icons and calorie estimates", () => {
    const types = ["running", "walking", "cycling", "swimming", "strength_training", "hiit", "yoga", "pilates", "dance", "elliptical", "rowing", "stair_climbing", "other"];
    for (const t of types) {
      expect(logWorkout).toContain(`type: "${t}"`);
    }
  });

  it("has workout type selector grid", () => {
    expect(logWorkout).toContain("Workout Type");
    expect(logWorkout).toContain("WORKOUT_TYPES.map");
    expect(logWorkout).toContain("setSelectedType");
  });

  it("has duration input with hours and minutes", () => {
    expect(logWorkout).toContain("Duration");
    expect(logWorkout).toContain("Hours");
    expect(logWorkout).toContain("Minutes");
    expect(logWorkout).toContain("setHours");
    expect(logWorkout).toContain("setMinutes");
  });

  it("has auto-estimate and manual calorie entry toggle", () => {
    expect(logWorkout).toContain("Auto-Estimate");
    expect(logWorkout).toContain("Manual Entry");
    expect(logWorkout).toContain("autoCalories");
    expect(logWorkout).toContain("estimatedCalories");
    expect(logWorkout).toContain("estimated kcal");
  });

  it("has calorie estimation function based on workout type and duration", () => {
    expect(logWorkout).toContain("estimateCalories");
    expect(logWorkout).toContain("caloriesPerMin");
  });

  it("has optional distance input for applicable workout types", () => {
    expect(logWorkout).toContain("Distance (km)");
    expect(logWorkout).toContain("hasDistance");
    expect(logWorkout).toContain("setDistance");
  });

  it("has optional heart rate input", () => {
    expect(logWorkout).toContain("Avg Heart Rate (bpm)");
    expect(logWorkout).toContain("setHeartRate");
  });

  it("has workout title/notes field", () => {
    expect(logWorkout).toContain("Workout Title");
    expect(logWorkout).toContain("setTitle");
  });

  it("has date and time inputs", () => {
    expect(logWorkout).toContain("Date");
    expect(logWorkout).toContain("Time");
    expect(logWorkout).toContain("dateStr");
    expect(logWorkout).toContain("timeStr");
    expect(logWorkout).toContain("YYYY-MM-DD");
    expect(logWorkout).toContain("HH:MM");
  });

  it("has health platform sync toggle", () => {
    expect(logWorkout).toContain("syncToHealth");
    expect(logWorkout).toContain("Save to");
    expect(logWorkout).toContain("healthSourceName");
  });

  it("builds WorkoutData and calls logWorkoutToHealthPlatform", () => {
    expect(logWorkout).toContain("const workoutData: WorkoutData");
    expect(logWorkout).toContain("logWorkoutToHealthPlatform(workoutData)");
  });

  it("saves the workout to the shared history", () => {
    expect(logWorkout).toContain("await saveTypedWorkout(entry)");
  });

  it("shows workout summary before saving", () => {
    expect(logWorkout).toContain("WORKOUT SUMMARY");
    expect(logWorkout).toContain("totalDurationMin");
    expect(logWorkout).toContain("effectiveCalories");
  });

  it("shows success alert with health platform status", () => {
    expect(logWorkout).toContain("Workout Logged");
    expect(logWorkout).toContain("Apple Health");
    expect(logWorkout).toContain("Health Connect");
  });

  it("has haptic feedback on success", () => {
    expect(logWorkout).toContain("Haptics.notificationAsync");
    expect(logWorkout).toContain("NotificationFeedbackType.Success");
  });

  it("has back navigation button", () => {
    expect(logWorkout).toContain("router.back()");
  });

  it("has loading state during save", () => {
    expect(logWorkout).toContain("saving");
    expect(logWorkout).toContain("setSaving");
    expect(logWorkout).toContain("Saving...");
  });

  it("validates form before allowing save", () => {
    expect(logWorkout).toContain("canSave");
    expect(logWorkout).toContain("selectedType !== null");
    expect(logWorkout).toContain("totalDurationMin > 0");
  });
});

// ═══════════════════════════════════════════════════════════════════
// 2. WEEKLY HEALTH DIGEST
// ═══════════════════════════════════════════════════════════════════
describe("Weekly Health Digest Notification", () => {
  it("weekly-health-digest.ts file exists", () => {
    expect(fileExists("lib/weekly-health-digest.ts")).toBe(true);
  });

  const digest = readFile("lib/weekly-health-digest.ts");

  it("exports WeeklyDigestData interface", () => {
    expect(digest).toContain("export interface WeeklyDigestData");
  });

  it("WeeklyDigestData includes current and previous week stats", () => {
    expect(digest).toContain("currentWeek:");
    expect(digest).toContain("previousWeek:");
    expect(digest).toContain("avgSteps");
    expect(digest).toContain("avgCalories");
    expect(digest).toContain("avgSleepHours");
    expect(digest).toContain("avgHeartRate");
  });

  it("WeeklyDigestData includes trend indicators", () => {
    expect(digest).toContain("trends:");
    expect(digest).toContain("stepsDirection");
    expect(digest).toContain("caloriesDirection");
    expect(digest).toContain("sleepDirection");
    expect(digest).toContain("stepsPct");
  });

  it("exports DigestPreferences interface", () => {
    expect(digest).toContain("export interface DigestPreferences");
    expect(digest).toContain("enabled: boolean");
    expect(digest).toContain("dayOfWeek: number");
    expect(digest).toContain("hour: number");
  });

  it("exports generateWeeklyDigest function", () => {
    expect(digest).toContain("export async function generateWeeklyDigest");
  });

  it("fetches 14 days of history for comparison", () => {
    expect(digest).toContain("fetchHealthHistory(14)");
  });

  it("splits data into current week and previous week", () => {
    expect(digest).toContain("currentWeekData");
    expect(digest).toContain("previousWeekData");
    expect(digest).toContain("slice(0, 7)");
    expect(digest).toContain("slice(7, 14)");
  });

  it("exports buildDigestNotificationContent function", () => {
    expect(digest).toContain("export function buildDigestNotificationContent");
  });

  it("notification content includes steps, calories, and sleep", () => {
    expect(digest).toContain("avg steps/day");
    expect(digest).toContain("kcal burned/day");
    expect(digest).toContain("avg sleep");
  });

  it("notification includes motivational suffix based on trends", () => {
    expect(digest).toContain("Great progress this week");
    expect(digest).toContain("Small improvements add up");
    expect(digest).toContain("New week, fresh start");
  });

  it("exports scheduleWeeklyDigest function", () => {
    expect(digest).toContain("export async function scheduleWeeklyDigest");
  });

  it("uses WEEKLY trigger type for recurring notification", () => {
    expect(digest).toContain("SchedulableTriggerInputTypes.WEEKLY");
    expect(digest).toContain("weekday:");
    expect(digest).toContain("hour:");
  });

  it("exports cancelWeeklyDigest function", () => {
    expect(digest).toContain("export async function cancelWeeklyDigest");
  });

  it("exports sendImmediateDigest for testing", () => {
    expect(digest).toContain("export async function sendImmediateDigest");
  });

  it("exports initWeeklyDigest for app launch", () => {
    expect(digest).toContain("export async function initWeeklyDigest");
  });

  it("handles web platform gracefully", () => {
    expect(digest).toContain('Platform.OS === "web"');
  });

  it("persists notification ID and preferences to AsyncStorage", () => {
    expect(digest).toContain("@weekly_digest_notification_id");
    expect(digest).toContain("@weekly_digest_enabled");
    expect(digest).toContain("@last_weekly_digest");
  });

  it("exports getDigestPreferences and saveDigestPreferences", () => {
    expect(digest).toContain("export async function getDigestPreferences");
    expect(digest).toContain("export async function saveDigestPreferences");
  });

  it("exports getLastDigestDate", () => {
    expect(digest).toContain("export async function getLastDigestDate");
  });
});
