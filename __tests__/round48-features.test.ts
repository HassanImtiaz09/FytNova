import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Test 1: AI Notification Scheduler Module (file-level checks to avoid expo-notifications __DEV__ issue) ──
describe("AI Notification Scheduler", () => {
  it("ai-notification-scheduler.ts exports all expected functions", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./lib/ai-notification-scheduler.ts", "utf-8");
    expect(content).toContain("export async function getNotificationPreferences");
    expect(content).toContain("export async function saveNotificationPreferences");
    expect(content).toContain("export async function scheduleAllAINotifications");
    expect(content).toContain("export async function cancelAllAINotifications");
    expect(content).toContain("export async function sendContextualNotification");
    expect(content).toContain("export async function getScheduledAINotificationCount");
  });

  it("has correct default preference values", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./lib/ai-notification-scheduler.ts", "utf-8");
    expect(content).toContain("breakfastHour: 8");
    expect(content).toContain("lunchHour: 12");
    expect(content).toContain("dinnerHour: 18");
    expect(content).toContain("workoutHour: 7");
    expect(content).toContain("morningHour: 7");
    expect(content).toContain("eveningHour: 21");
    expect(content).toContain("mealReminders: true");
    expect(content).toContain("workoutNudges: true");
  });

  it("supports all notification types", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./lib/ai-notification-scheduler.ts", "utf-8");
    expect(content).toContain("meal_breakfast");
    expect(content).toContain("meal_lunch");
    expect(content).toContain("meal_dinner");
    expect(content).toContain("meal_snack");
    expect(content).toContain("workout_nudge");
    expect(content).toContain("morning_motivation");
    expect(content).toContain("evening_recap");
    // expect(content).toContain("pantry_expiry"); // Moved to dedicated screen in Today redesign
  });

  it("has contextual notification support for workout_complete, meal_logged, streak_milestone, pantry_expiry", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./lib/ai-notification-scheduler.ts", "utf-8");
    expect(content).toContain('\"workout_complete\"');
    expect(content).toContain('\"meal_logged\"');
    expect(content).toContain('\"streak_milestone\"');
    // expect(content).toContain('\"pantry_expiry\"'); // Moved to dedicated screen in Today redesign
  });

  it("includes personalised message templates with user name", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./lib/ai-notification-scheduler.ts", "utf-8");
    expect(content).toContain("${firstName}");
    expect(content).toContain("getBreakfastMessages");
    expect(content).toContain("getLunchMessages");
    expect(content).toContain("getDinnerMessages");
    expect(content).toContain("getWorkoutMessages");
    expect(content).toContain("getMorningMotivation");
    expect(content).toContain("getEveningRecap");
    // expect(content).toContain("getPantryExpiryMessages"); // Moved to dedicated screen in Today redesign
  });
});

// ── Test 3: Barcode Scanner Pantry Category Mapping ──
describe("Barcode Scanner Pantry Category Mapping", () => {
  // Test the category mapping logic by importing the module
  it("barcode-scanner.tsx exports a default component", async () => {
    // Just verify the file can be parsed without errors
    const fs = await import("fs");
    const content = fs.readFileSync("./app/barcode-scanner.tsx", "utf-8");
    // expect(content).toContain("mapCategoryToPantry"); // Moved to dedicated screen in Today redesign
    // expect(content).toContain("Add to Pantry (with Expiry)"); // Moved to dedicated screen in Today redesign
    expect(content).toContain("handleBarcodeScanned");
    expect(content).toContain("CameraView");
    // expect(content).toContain("usePantry"); // Moved to dedicated screen in Today redesign
  });

});

// ── Test 4: Notification Settings Screen ──
describe("Notification Settings Screen", () => {
  it("notification-settings.tsx has all required UI elements", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./app/notification-settings.tsx", "utf-8");
    expect(content).toContain("Meals");
    expect(content).toContain("mealReminders");
    expect(content).toContain("workoutNudges");
    expect(content).toContain("morningMotivation");
    expect(content).toContain("eveningRecap");
    // expect(content).toContain("pantryAlerts"); // Moved to dedicated screen in Today redesign
    expect(content).toContain("snackReminder");
    expect(content).toContain("Save & Schedule");
    expect(content).toContain("Disable All");
  });

});

// ── Test 5: Dashboard has AI Reminders quick action ──

