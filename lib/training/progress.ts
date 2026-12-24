/** Totals for the Progress tab, counted from workouts that were really done. */
import { localDateOf, shiftDate } from "@/lib/local-date";
import type { PastWorkout } from "./history";
import { weekStartOf } from "./plan-store";

export interface WeekTotal {
  /** The Monday it starts on, as YYYY-MM-DD. */
  start: string;
  workouts: number;
  minutes: number;
}

const mondayOf = (localDate: string) => {
  const [year, month, day] = localDate.split("-").map(Number);
  return weekStartOf(new Date(year, month - 1, day));
};

/** The last few weeks, oldest first, ending with this one. Weeks without a workout are there too. */
export function weeklyTotals(past: PastWorkout[], today: Date, count = 6): WeekTotal[] {
  const thisWeek = mondayOf(localDateOf(today));
  const weeks = Array.from({ length: count }, (_, i): WeekTotal => ({ start: shiftDate(thisWeek, -7 * (count - 1 - i)), workouts: 0, minutes: 0 }));
  const byStart = new Map(weeks.map((week) => [week.start, week]));
  for (const { localDate, durationMinutes } of past) {
    const week = byStart.get(mondayOf(localDate));
    if (!week) continue;
    week.workouts += 1;
    week.minutes += durationMinutes;
  }
  return weeks;
}
