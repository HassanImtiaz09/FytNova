/** Turning a body log into the lines of a chart, and into words. */
import type { BodyEntry } from "./body-log";

export interface Reading {
  /** Milliseconds, so it can be placed on a time line. */
  at: number;
  value: number;
}

/** Oldest first. What an AI once guessed from a photo is not a measurement, so it is left out. */
export function readingsOf(log: BodyEntry[], field: "weightKg" | "bodyFatPercent", since = 0): Reading[] {
  return log
    .filter((entry) => entry[field] !== undefined && !(field === "bodyFatPercent" && entry.guessed))
    .map((entry) => ({ at: new Date(entry.at).getTime(), value: entry[field]! }))
    .filter(({ at }) => at >= since)
    .sort((a, b) => a.at - b.at);
}

const STEPS = [1, 2, 5, 10, 20, 50, 100];
/** Weight and body fat move by about this much from day to day, so a smaller change must not look steep. */
const SMALLEST_SPAN = 2;

/** Round numbers around the readings, for the lines behind the chart. */
export function ticksFor(values: number[]): number[] {
  const middle = (Math.min(...values) + Math.max(...values)) / 2;
  const low = Math.min(...values, middle - SMALLEST_SPAN / 2);
  const high = Math.max(...values, middle + SMALLEST_SPAN / 2);
  const step = STEPS.find((s) => Math.ceil(high / s) - Math.floor(low / s) <= 3) ?? 200;
  const first = Math.floor(low / step);
  return Array.from({ length: Math.ceil(high / step) - first + 1 }, (_, i) => (first + i) * step);
}

export const amountText = (value: number, unit: string) => `${Number(value.toFixed(1))}${unit === "%" ? "" : " "}${unit}`;

/** How a reading compares with the first one shown. States it, never judges it. */
export function describeChange(readings: Reading[], index: number, unit: string, dateText: (at: number) => string): string {
  const first = readings[0];
  const difference = Number((readings[index].value - first.value).toFixed(1));
  if (index === 0) return "The first one shown";
  if (difference === 0) return `The same as on ${dateText(first.at)}`;
  return `${amountText(Math.abs(difference), unit)} ${difference > 0 ? "more" : "less"} than on ${dateText(first.at)}`;
}

/** What someone typed as a number, with a comma or a point. Undefined when empty, null when it can't be right. */
export function typedAmount(text: string, lowest: number, highest: number): number | undefined | null {
  if (!text.trim()) return undefined;
  const value = Number(text.trim().replace(",", "."));
  return value >= lowest && value <= highest ? value : null;
}
