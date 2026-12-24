import { describe, it, expect } from "vitest";

/**
 * Round 49 Tests — Custom Time Pickers, Weekly Nutrition Summary,
 * UI Contrast Fixes, and Text Verbosity Reduction
 */

describe("Round 49 — Custom Time Pickers & Weekly Summary", () => {
  it("notification-settings.tsx contains time picker modal and weekly summary toggle", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./app/notification-settings.tsx", "utf-8");
    // Time picker modal
    expect(content).toContain("TimePickerModal");
    expect(content).toContain("openTimePicker");
    // Weekly summary toggle
    expect(content).toContain("weeklySummary");
    expect(content).toContain("Weekly Summary");
  });

  it("ai-notification-scheduler.ts includes weeklySummary preference and custom time fields", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./lib/ai-notification-scheduler.ts", "utf-8");
    expect(content).toContain("weeklySummary: boolean");
    expect(content).toContain("weeklySummary: true");
    expect(content).toContain("breakfastHour: number");
    expect(content).toContain("lunchHour: number");
    expect(content).toContain("dinnerHour: number");
    expect(content).toContain("workoutHour: number");
    expect(content).toContain("morningHour: number");
    expect(content).toContain("eveningHour: number");
    expect(content).toContain("WEEKLY_SUMMARY_KEY");
    expect(content).toContain("getWeeklyNutritionContext");
    expect(content).toContain("getWeeklySummaryMessages");
  });

  it("weekly summary schedules on Sunday at 7pm", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./lib/ai-notification-scheduler.ts", "utf-8");
    expect(content).toContain("WEEKLY");
    expect(content).toContain("weekday: 1"); // Sunday
    expect(content).toContain("hour: 19");
  });
});

