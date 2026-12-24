import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

describe("Round 27 — Water Intake Tracker", () => {
  const mealsCode = fs.readFileSync(path.join(ROOT, "app/(tabs)/meals.tsx"), "utf-8");

  it("has quick-add buttons for water", () => {
    expect(mealsCode).toContain("250");
    expect(mealsCode).toContain("500");
  });

  it("shows water progress percentage", () => {
    expect(mealsCode).toContain("waterGoal");
    expect(mealsCode).toContain("waterIntake");
  });

});

describe("Round 27 — Push Notification Reminders", () => {
  const notifCode = fs.readFileSync(path.join(ROOT, "lib/notifications.ts"), "utf-8");
  const prefsCode = fs.readFileSync(path.join(ROOT, "app/notification-preferences.tsx"), "utf-8");
  const onboardingCode = fs.readFileSync(path.join(ROOT, "app/onboarding.tsx"), "utf-8");

  it("has meal-time-specific reminders (breakfast, lunch, dinner)", () => {
    expect(notifCode).toContain("scheduleMealTimeReminders");
    expect(notifCode).toContain("Breakfast Time");
    expect(notifCode).toContain("Lunch Time");
    expect(notifCode).toContain("Dinner Time");
  });

  it("has water intake reminder with configurable interval", () => {
    expect(notifCode).toContain("scheduleWaterReminder");
    expect(notifCode).toContain("intervalHours");
    expect(notifCode).toContain("TIME_INTERVAL");
  });

  it("includes centralized NotificationManager and supplementary reminders in scheduleAllDefaultReminders", () => {
    // Core daily reminders now go through NotificationManager.rescheduleAll()
    expect(notifCode).toContain("NotificationManager.rescheduleAll()");
    // Water reminder is still scheduled individually (unique cadence)
    expect(notifCode).toContain("scheduleWaterReminder(2)");
  });

  it("has cancel functions for new reminder types", () => {
    expect(notifCode).toContain("cancelMealTimeReminders");
    expect(notifCode).toContain("cancelWaterReminder");
  });

  it("notification preferences screen has meal-time toggles", () => {
    expect(prefsCode).toContain("mealTimesEnabled");
    expect(prefsCode).toContain("Meal-Time Reminders");
    expect(prefsCode).toContain("breakfastHour");
    expect(prefsCode).toContain("lunchHour");
    expect(prefsCode).toContain("dinnerHour");
  });

  it("notification preferences screen has water reminder toggle", () => {
    expect(prefsCode).toContain("waterEnabled");
    expect(prefsCode).toContain("Water Reminder");
    expect(prefsCode).toContain("waterIntervalHours");
  });

  it("notification preferences screen has water interval selector (1h, 2h, 3h, 4h)", () => {
    expect(prefsCode).toContain("Remind every");
    expect(prefsCode).toContain("[1, 2, 3, 4]");
  });

});
