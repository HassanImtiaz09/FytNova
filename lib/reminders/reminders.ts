/**
 * What the app may remind someone about, and when. Everything starts switched
 * off. The wording offers something; it never says the person is behind.
 */
export interface Clock {
  hour: number;
  minute: number;
}

export interface ReminderSettings {
  /** On the plan's training days. */
  training: { on: boolean; at: Clock };
  meals: { on: boolean; breakfast: Clock; lunch: Clock; dinner: Clock };
  /** Four times, during the day only. */
  water: { on: boolean };
  /** Sunday, to look back at the week. */
  week: { on: boolean; at: Clock };
  /** On the day something in the pantry should be used. */
  pantry: { on: boolean };
}

export const DEFAULT_REMINDERS: ReminderSettings = {
  training: { on: false, at: { hour: 17, minute: 0 } },
  meals: { on: false, breakfast: { hour: 8, minute: 0 }, lunch: { hour: 12, minute: 30 }, dinner: { hour: 18, minute: 30 } },
  water: { on: false },
  week: { on: false, at: { hour: 18, minute: 0 } },
  pantry: { on: false },
};

export interface Reminder {
  title: string;
  body: string;
  route: string;
  at: Clock;
  /** One weekday (0 is Monday), one date (YYYY-MM-DD), or every day. */
  on: { weekday: number } | { date: string } | "every day";
}

export interface ReminderContext {
  /** YYYY-MM-DD. */
  today: string;
  trainingDays: { weekday: number; title: string; minutes: number }[];
  /** What is in the pantry, with the local date to use it by. */
  useBy: { name: string; date: string }[];
}

const WATER_HOURS = [10, 13, 16, 19];
const PANTRY_AT: Clock = { hour: 10, minute: 0 };
/** Phones cap how many reminders an app can have waiting. */
const PANTRY_DAYS = 14;

const list = (names: string[]) => (names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : names.join(", "));

export function remindersFor(settings: ReminderSettings, { today, trainingDays, useBy }: ReminderContext): Reminder[] {
  const reminders: Reminder[] = [];
  if (settings.training.on) {
    for (const { weekday, title, minutes } of trainingDays)
      reminders.push({ title: `${title} today`, body: `About ${minutes} minutes, whenever you are ready.`, route: "/(tabs)", at: settings.training.at, on: { weekday } });
  }
  if (settings.meals.on) {
    for (const [title, at] of [["Breakfast", settings.meals.breakfast], ["Lunch", settings.meals.lunch], ["Dinner", settings.meals.dinner]] as const)
      reminders.push({ title, body: "Want to log it? It takes a few taps.", route: "/(tabs)/meals", at, on: "every day" });
  }
  if (settings.water.on) {
    for (const hour of WATER_HOURS) reminders.push({ title: "A glass of water?", body: "You asked for a reminder.", route: "/(tabs)/meals", at: { hour, minute: 0 }, on: "every day" });
  }
  if (settings.week.on) {
    reminders.push({ title: "Your week", body: "See what you did, and what is planned next.", route: "/(tabs)/progress", at: settings.week.at, on: { weekday: 6 } });
  }
  if (settings.pantry.on) {
    const byDate = new Map<string, string[]>();
    for (const { name, date } of useBy) if (date > today) byDate.set(date, [...(byDate.get(date) ?? []), name]);
    for (const [date, names] of [...byDate].sort(([a], [b]) => a.localeCompare(b)).slice(0, PANTRY_DAYS))
      reminders.push({ title: "Use up today", body: list(names), route: "/pantry", at: PANTRY_AT, on: { date } });
  }
  return reminders;
}

/** Fills in anything a saved copy is missing. */
export function readReminderSettings(raw: string | null): ReminderSettings {
  let saved: Partial<ReminderSettings> = {};
  try {
    saved = JSON.parse(raw ?? "{}") ?? {};
  } catch {} // Unreadable: start from the defaults, which are all off.
  const { training, meals, water, week, pantry } = DEFAULT_REMINDERS;
  return {
    training: { ...training, ...saved.training },
    meals: { ...meals, ...saved.meals },
    water: { ...water, ...saved.water },
    week: { ...week, ...saved.week },
    pantry: { ...pantry, ...saved.pantry },
  };
}

/** Moves a time by some minutes, around the clock. */
export function shiftClock({ hour, minute }: Clock, minutes: number): Clock {
  const total = (((hour * 60 + minute + minutes) % 1440) + 1440) % 1440;
  return { hour: Math.floor(total / 60), minute: total % 60 };
}
