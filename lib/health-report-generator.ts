/**
 * A printable summary of what the phone's health app recorded. It adds the
 * numbers up and does not judge them: no targets, no advice, no conclusions
 * about anyone's health. A day without a reading is shown as empty and is not
 * counted in the averages.
 */

import * as Print from "expo-print";
import { shareAsync } from "expo-sharing";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fetchHealthHistory, type DailyHealthSummary } from "./health-service";
import { escapeHtml, PRINT } from "./print-page";

// ── Types ──

export type ReportMetricKey = "steps" | "heartRate" | "calories" | "sleep" | "distance" | "hrv";

interface ReportMetric {
  key: ReportMetricKey;
  label: string;
  icon: string;
  unit: string;
  decimals: number;
  read: (day: DailyHealthSummary) => number | null;
  /** The sum says more than the average. */
  summed?: boolean;
}

export const ALL_REPORT_METRICS: ReportMetric[] = [
  { key: "steps", label: "Steps", icon: "directions-walk", unit: "", decimals: 0, read: (day) => day.steps },
  { key: "heartRate", label: "Heart rate", icon: "favorite", unit: "bpm", decimals: 0, read: (day) => day.heartRate },
  { key: "calories", label: "Active calories", icon: "local-fire-department", unit: "kcal", decimals: 0, read: (day) => day.activeCalories },
  { key: "sleep", label: "Sleep", icon: "bedtime", unit: "h", decimals: 1, read: (day) => day.sleepHours },
  { key: "distance", label: "Distance", icon: "straighten", unit: "km", decimals: 1, read: (day) => day.distance, summed: true },
  { key: "hrv", label: "Heart rate variability", icon: "monitor-heart", unit: "ms", decimals: 0, read: (day) => day.hrv },
];

export const DEFAULT_SELECTED_METRICS: ReportMetricKey[] = [
  "steps", "heartRate", "calories", "sleep", "distance", "hrv",
];

export interface ReportConfig {
  period: 7 | 30;
  userName?: string;
  userAge?: number;
  userGoal?: string;
  /** Which metrics to include in the report. Defaults to all. */
  selectedMetrics?: ReportMetricKey[];
  /** Printed near the top. */
  personalNotes?: string;
}

export interface ReportResult {
  success: boolean;
  uri?: string;
  error?: string;
}

// ── Persistence Keys ──
const REPORT_METRICS_KEY = "@report_selected_metrics";
const REPORT_NOTES_KEY = "@report_personal_notes";

export async function getReportPreferences(): Promise<{
  selectedMetrics: ReportMetricKey[];
  personalNotes: string;
}> {
  try {
    const [metricsRaw, notesRaw] = await Promise.all([
      AsyncStorage.getItem(REPORT_METRICS_KEY),
      AsyncStorage.getItem(REPORT_NOTES_KEY),
    ]);
    return {
      selectedMetrics: metricsRaw ? JSON.parse(metricsRaw) : [...DEFAULT_SELECTED_METRICS],
      personalNotes: notesRaw ?? "",
    };
  } catch {
    return { selectedMetrics: [...DEFAULT_SELECTED_METRICS], personalNotes: "" };
  }
}

export async function saveReportPreferences(
  selectedMetrics: ReportMetricKey[],
  personalNotes: string,
): Promise<void> {
  await Promise.all([
    AsyncStorage.setItem(REPORT_METRICS_KEY, JSON.stringify(selectedMetrics)),
    AsyncStorage.setItem(REPORT_NOTES_KEY, personalNotes),
  ]);
}

async function getUserName(): Promise<string | undefined> {
  try {
    const profile = JSON.parse((await AsyncStorage.getItem("@user_profile")) ?? "{}");
    return profile.name || profile.displayName || undefined;
  } catch {
    return undefined;
  }
}

const dayText = (date: string, year = false) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short", ...(year && { year: "numeric" }) });
};

const amount = (metric: ReportMetric, value: number) => {
  const digits = { minimumFractionDigits: metric.decimals, maximumFractionDigits: metric.decimals };
  return `${value.toLocaleString(undefined, digits)}${metric.unit && ` ${metric.unit}`}`;
};

/** A phone reports zero when it has no reading, so zero counts as "nothing recorded". */
const reading = (metric: ReportMetric, day: DailyHealthSummary) => metric.read(day) || null;

function summaryCard(metric: ReportMetric, data: DailyHealthSummary[]): string {
  const values = data.map((day) => reading(metric, day)).filter((value) => value !== null);
  if (values.length === 0) return `<div class="card"><div class="label">${metric.label}</div><div class="value">—</div><div class="label">Nothing recorded</div></div>`;
  const sum = values.reduce((a, b) => a + b, 0);
  const days = `${values.length} ${values.length === 1 ? "day" : "days"}`;
  const [low, high] = [amount(metric, Math.min(...values)), amount(metric, Math.max(...values))];
  return `<div class="card">
      <div class="label">${metric.label}${metric.summed ? ", total" : ", average"}</div>
      <div class="value">${amount(metric, metric.summed ? sum : sum / values.length)}</div>
      <div class="label">${low === high ? days : `${low} to ${high} a day, ${days}`}</div>
    </div>`;
}

export function generateReportHTML(data: DailyHealthSummary[], config: ReportConfig, userName?: string): string {
  const chosen = config.selectedMetrics ?? DEFAULT_SELECTED_METRICS;
  const metrics = ALL_REPORT_METRICS.filter((metric) => chosen.includes(metric.key));
  const notes = config.personalNotes?.trim();
  const range = data.length > 0 ? `${dayText(data[0].date)} to ${dayText(data[data.length - 1].date, true)}` : "";
  const rows = data
    .map((day) => {
      const cells = metrics.map((metric) => {
        const value = reading(metric, day);
        return `<td>${value === null ? "—" : amount(metric, value)}</td>`;
      });
      return `<tr><td>${dayText(day.date)}</td>${cells.join("")}</tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    @page { margin: 20mm 15mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: ${PRINT.ink}; background: #FFFFFF; font-size: 11px; line-height: 1.5; }
    .band { background: ${PRINT.band}; color: ${PRINT.onBand}; padding: 24px; border-radius: 12px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .brand { color: ${PRINT.accentOnBand}; font-size: 11px; font-weight: 700; letter-spacing: 2px; }
    .band h1 { font-size: 24px; margin: 4px 0; }
    .band p { color: ${PRINT.quietOnBand}; font-size: 12px; }
    h2 { font-size: 14px; margin: 20px 0 8px; }
    .notes { white-space: pre-wrap; }
    .cards { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .card { background: ${PRINT.pale}; border: 1px solid ${PRINT.line}; border-radius: 10px; padding: 12px; }
    .label { color: ${PRINT.quiet}; font-size: 10px; }
    .value { font-size: 20px; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; font-size: 10px; }
    th, td { padding: 6px; text-align: right; border-bottom: 1px solid ${PRINT.line}; }
    th:first-child, td:first-child { text-align: left; }
    tr { page-break-inside: avoid; }
    footer { margin-top: 20px; color: ${PRINT.quiet}; font-size: 10px; }
  </style>
</head>
<body>
  <div class="band">
    <div class="brand">FYTNOVA</div>
    <h1>Health summary</h1>
    <p>${range}${userName ? ` · ${escapeHtml(userName)}` : ""}</p>
  </div>
  ${notes ? `<h2>Notes</h2><div class="notes">${escapeHtml(notes)}</div>` : ""}
  <h2>In short</h2>
  <div class="cards">${metrics.map((metric) => summaryCard(metric, data)).join("")}</div>
  <h2>Day by day</h2>
  <table>
    <thead><tr><th>Date</th>${metrics.map((metric) => `<th>${metric.label}</th>`).join("")}</tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <footer>These numbers come from the health app on your phone. FytNova only adds them up. This is not medical advice. A dash means nothing was recorded.</footer>
</body>
</html>`;
}

// ── PDF Generation & Sharing ──

export async function generateHealthReport(config: ReportConfig): Promise<ReportResult> {
  try {
    // Fetch health data
    const data = await fetchHealthHistory(config.period);

    if (data.length === 0) {
      return { success: false, error: "No health data available for the selected period." };
    }

    // Get user name
    const userName = config.userName || (await getUserName());

    // Generate HTML
    const html = generateReportHTML(data, config, userName);

    // Generate PDF
    const { uri } = await Print.printToFileAsync({
      html,
      margins: Platform.OS === "ios" ? { left: 15, top: 20, right: 15, bottom: 20 } : undefined,
    });

    return { success: true, uri };
  } catch (e: any) {
    console.error("[HealthReport] Generation failed:", e);
    return { success: false, error: e?.message ?? "Failed to generate report" };
  }
}

export async function generateAndShareHealthReport(config: ReportConfig): Promise<ReportResult> {
  const result = await generateHealthReport(config);

  if (!result.success || !result.uri) {
    return result;
  }

  try {
    await shareAsync(result.uri, {
      mimeType: "application/pdf",
      dialogTitle: "FytNova health summary",
      UTI: "com.adobe.pdf",
    });
    return result;
  } catch (e: any) {
    // User may have cancelled sharing — not an error
    if (e?.message?.includes("cancel") || e?.message?.includes("dismiss")) {
      return result; // Still successful, just not shared
    }
    return { success: false, error: e?.message ?? "Failed to share report" };
  }
}

export async function printHealthReport(config: ReportConfig): Promise<ReportResult> {
  try {
    const data = await fetchHealthHistory(config.period);
    if (data.length === 0) {
      return { success: false, error: "No health data available for the selected period." };
    }

    const userName = config.userName || (await getUserName());
    const html = generateReportHTML(data, config, userName);

    await Print.printAsync({ html });
    return { success: true };
  } catch (e: any) {
    if (/did not complete/i.test(e?.message)) return { success: true }; // iPhone's answer when someone closes the print page
    return { success: false, error: e?.message ?? "Failed to print report" };
  }
}
