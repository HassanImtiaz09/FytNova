import { readFileSync } from "fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));
vi.mock("expo-print", () => ({}));
vi.mock("expo-sharing", () => ({ shareAsync: vi.fn() }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: { getItem: vi.fn(), setItem: vi.fn() } }));
vi.mock("../lib/health-service", () => ({ fetchHealthHistory: vi.fn() }));

import { generateReportHTML, type ReportConfig } from "../lib/health-report-generator";
import { generateMilestoneCardHTML } from "../lib/social-card-generator";

const day = (date: string, some: object = {}) => ({ date, steps: 0, heartRate: 0, activeCalories: 0, sleepHours: 0, distance: 0, hrv: null, ...some });
const week = [day("2026-12-21", { steps: 4000, distance: 3 }), day("2026-12-22", { heartRate: 62 }), day("2026-12-23", { steps: 8000, distance: 5.5 })];
const report = (config: Partial<ReportConfig> = {}, name?: string) => generateReportHTML(week, { period: 7, ...config }, name);

describe("health printout", () => {
  it("leaves days without a reading out of the averages and marks them", () => {
    const html = report({ selectedMetrics: ["steps"] });
    expect(html).toMatch(/6[.,]?000/); // 4000 and 8000 over two days, not three
    expect(html).toContain("2 days");
    expect(html).toContain("<td>—</td>");
    expect(html).not.toContain("<td>0</td>");
  });

  it("adds distance up instead of averaging it", () => {
    expect(report({ selectedMetrics: ["distance"] })).toMatch(/8[.,]5 km/);
  });

  it("says so when nothing was recorded", () => {
    expect(report({ selectedMetrics: ["sleep"] })).toContain("Nothing recorded");
  });

  it("reports numbers without judging anyone's health", () => {
    expect(report()).not.toMatch(/recommended|excellent|below|optimal|healthy|normal range|cardiovascular|autonomic|target/i);
    expect(report()).toContain("not medical advice");
  });

  it("prints only what was chosen, and typed text as text", () => {
    const html = report({ selectedMetrics: ["steps"], personalNotes: "Knee <b>sore</b>" }, "Sam & Co");
    expect(html).not.toContain("Sleep");
    expect(html).toContain("Knee &lt;b&gt;sore&lt;/b&gt;");
    expect(html).toContain("Sam &amp; Co");
  });
});

it("prints a typed name on a share picture as text", () => {
  const html = generateMilestoneCardHTML({ milestoneName: "First <week>", milestoneDescription: "", milestoneBadge: "", userName: "<img src=x>" } as Parameters<typeof generateMilestoneCardHTML>[0]);
  expect(html).toContain("First &lt;week&gt;");
  expect(html).not.toContain("<img src=x>");
});

it("uses none of the colours from before the redesign in printouts and share pictures", () => {
  for (const name of ["workout-pdf", "meal-pdf", "shopping-pdf", "grocery-list", "health-report-generator", "social-card-generator"])
    expect(readFileSync(`lib/${name}.ts`, "utf8"), name).not.toMatch(/#(F59E0B|FBBF24|FDE68A|FFFBEB|FEF3C7|B45309|92400E|78350F|1C0A00)/i);
});
