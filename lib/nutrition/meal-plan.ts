/** The weekly meal plan as the AI wrote it. */

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export interface PlannedMeal {
  name?: string;
  /** What to look for when choosing a picture. */
  photoQuery?: string;
  /** Null when no picture could be made, so that it is not asked for again. */
  photoUrl?: string | null;
  [key: string]: unknown;
}

export interface PlannedMealDay {
  day?: string;
  meals?: PlannedMeal[];
  [key: string]: unknown;
}

/** Reads "Monday", "mon", "Day 1" and "1" alike. Anything else goes by its place in the list. */
function weekdayOf(written: unknown, index: number): string {
  const text = String(written ?? "").trim().toLowerCase();
  const byName = WEEKDAYS.find((name) => text.startsWith(name.slice(0, 3).toLowerCase()));
  const number = /^(?:day\s*)?([1-7])\b/.exec(text)?.[1];
  return byName ?? WEEKDAYS[number ? Number(number) - 1 : index % 7];
}

/**
 * Puts a written plan in order: Monday to Sunday, with no day missing.
 * The meals stay exactly as written, because they follow the person's diet.
 */
export function inWeekOrder<T extends { days?: unknown }>(plan: T): T {
  if (!Array.isArray(plan?.days)) return plan;
  const written = (plan.days as PlannedMealDay[]).map((day, index) => ({
    ...day,
    day: weekdayOf(day.day, index),
    meals: (day.meals ?? []).map((meal) => ({ ...meal, photoQuery: meal.photoQuery || meal.name?.toLowerCase() })),
  }));
  const missing = WEEKDAYS.filter((name) => !written.some(({ day }) => day === name)).map((day) => ({ day, meals: [] }));
  const days = [...written, ...missing].sort((a, b) => WEEKDAYS.indexOf(a.day) - WEEKDAYS.indexOf(b.day));
  return { ...plan, days };
}
