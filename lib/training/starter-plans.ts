/**
 * Ready-made weekly plans. They need no signal and no AI, so everyone can start
 * training straight away.
 *
 * Every exercise comes from the app's own catalogue and suits the equipment
 * chosen. A qualified fitness reviewer still has to approve the content before
 * public release (V5 gate A5).
 */
import { fixedTarget } from "./exercise-targets";
import { WEEKDAYS, type RawDay } from "./plan-store";

export type Place = "gym" | "dumbbells" | "none";
export type Goal = "build_muscle" | "lose_fat" | "maintain" | "athletic";

export const PLACES: { key: Place; label: string; detail: string }[] = [
  { key: "gym", label: "Gym", detail: "Machines, bars and dumbbells" },
  { key: "dumbbells", label: "Dumbbells at home", detail: "One or two pairs" },
  { key: "none", label: "No equipment", detail: "Body weight only" },
];

export const GOALS: { key: Goal; label: string }[] = [
  { key: "build_muscle", label: "Build muscle" },
  { key: "lose_fat", label: "Lose fat" },
  { key: "maintain", label: "Stay fit" },
  { key: "athletic", label: "Get stronger" },
];

/** What the server calls each place. */
export const STYLE_FOR: Record<Place, string> = { gym: "gym", dumbbells: "home", none: "calisthenics" };

export const MIN_DAYS = 1;
export const MAX_DAYS = 6;
export const DEFAULT_DAYS = [0, 2, 4];

/** Adds or removes a training day. One day a week always stays free, and one always stays chosen. */
export function toggleDay(weekdays: number[], day: number): number[] {
  const next = weekdays.includes(day) ? weekdays.filter((d) => d !== day) : [...weekdays, day];
  return next.length >= MIN_DAYS && next.length <= MAX_DAYS ? next : weekdays;
}

type SessionName = "fullA" | "fullB" | "fullC" | "upperA" | "upperB" | "lowerA" | "lowerB" | "push" | "pull" | "legs";

const TITLES: Record<SessionName, string> = {
  fullA: "Full body",
  fullB: "Full body",
  fullC: "Full body",
  upperA: "Upper body",
  upperB: "Upper body",
  lowerA: "Lower body",
  lowerB: "Lower body",
  push: "Push",
  pull: "Pull",
  legs: "Legs",
};

/** First two exercises of each session are the main lifts. */
const SESSIONS: Record<Place, Partial<Record<SessionName, string[]>>> = {
  gym: {
    fullA: ["Goblet Squat", "Bench Press", "Seated Cable Row", "Lateral Raise", "Plank"],
    fullB: ["Romanian Deadlift", "Lat Pulldown", "Dumbbell Shoulder Press", "Leg Extension", "Dead Bug"],
    fullC: ["Leg Press", "Incline Dumbbell Press", "Dumbbell Row", "Leg Curl", "Face Pull"],
    upperA: ["Bench Press", "Lat Pulldown", "Dumbbell Shoulder Press", "Bicep Curl", "Tricep Pushdown"],
    upperB: ["Incline Dumbbell Press", "Seated Cable Row", "Lateral Raise", "Hammer Curl", "Overhead Tricep Extension"],
    lowerA: ["Squat", "Romanian Deadlift", "Leg Curl", "Calf Raise", "Plank"],
    lowerB: ["Leg Press", "Hip Thrust", "Leg Extension", "Calf Raise", "Dead Bug"],
    push: ["Bench Press", "Dumbbell Shoulder Press", "Incline Dumbbell Press", "Lateral Raise", "Tricep Pushdown"],
    pull: ["Lat Pulldown", "Seated Cable Row", "Dumbbell Row", "Face Pull", "Bicep Curl"],
    legs: ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raise"],
  },
  dumbbells: {
    fullA: ["Goblet Squat", "Push Up", "Dumbbell Row", "Lateral Raise", "Plank"],
    fullB: ["Romanian Deadlift", "Dumbbell Shoulder Press", "Reverse Lunge", "Bicep Curl", "Dead Bug"],
    fullC: ["Lunge", "Push Up", "Rear Delt Fly", "Glute Bridge", "Side Plank"],
    upperA: ["Push Up", "Dumbbell Row", "Dumbbell Shoulder Press", "Bicep Curl", "Overhead Tricep Extension"],
    upperB: ["Arnold Press", "Dumbbell Row", "Push Up", "Rear Delt Fly", "Hammer Curl"],
    lowerA: ["Goblet Squat", "Romanian Deadlift", "Reverse Lunge", "Calf Raise", "Plank"],
    lowerB: ["Lunge", "Glute Bridge", "Goblet Squat", "Calf Raise", "Dead Bug"],
    push: ["Push Up", "Dumbbell Shoulder Press", "Lateral Raise", "Front Raise", "Overhead Tricep Extension"],
    pull: ["Dumbbell Row", "Rear Delt Fly", "Shrug", "Bicep Curl", "Hammer Curl"],
    legs: ["Goblet Squat", "Romanian Deadlift", "Reverse Lunge", "Glute Bridge", "Calf Raise"],
  },
  none: {
    fullA: ["Push Up", "Reverse Lunge", "Glute Bridge", "Mountain Climber", "Plank"],
    fullB: ["Lunge", "Push Up", "Calf Raise", "Bicycle Crunch", "Side Plank"],
    fullC: ["Glute Bridge", "Push Up", "Reverse Lunge", "Jumping Jack", "Dead Bug"],
  },
};

/** Which sessions fill a week with this many training days. */
const SPLITS: Record<number, SessionName[]> = {
  1: ["fullA"],
  2: ["fullA", "fullB"],
  3: ["fullA", "fullB", "fullC"],
  4: ["upperA", "lowerA", "upperB", "lowerB"],
  5: ["push", "pull", "legs", "upperB", "lowerB"],
  6: ["push", "pull", "legs", "push", "pull", "legs"],
};
const BODYWEIGHT_ROTATION: SessionName[] = ["fullA", "fullB", "fullC"];

const REPS: Record<Goal, { main: string; other: string }> = {
  build_muscle: { main: "8-10", other: "10-12" },
  lose_fat: { main: "10-12", other: "12-15" },
  maintain: { main: "8-12", other: "10-15" },
  athletic: { main: "5-8", other: "8-12" },
};

const NOTES: Record<string, string> = {
  Lunge: "Each leg",
  "Reverse Lunge": "Each leg",
  "Dumbbell Row": "Each arm. Lean on a bench or a sturdy chair.",
  "Push Up": "On your knees is fine",
};

export interface PlanChoices {
  goal: Goal;
  place: Place;
  /** Days to train on. 0 is Monday. */
  weekdays: number[];
}

type DaySession = Pick<RawDay, "focus" | "isRest" | "exercises">;

export function buildStarterPlan({ goal, place, weekdays }: PlanChoices): RawDay[] {
  const days = [...new Set(weekdays)].sort((a, b) => a - b).slice(0, MAX_DAYS);
  const names = place === "none" ? BODYWEIGHT_ROTATION : SPLITS[days.length] ?? [];
  const sessions = names.map((name): DaySession => ({
    focus: TITLES[name],
    isRest: false,
    exercises: (SESSIONS[place][name] ?? []).map((exercise, i) => {
      const main = i < 2;
      const fixed = fixedTarget(exercise);
      return {
        name: exercise,
        sets: 3,
        reps: fixed?.reps ?? (main ? REPS[goal].main : REPS[goal].other),
        rest: fixed ? "45s" : main ? "90s" : "60s",
        notes: fixed?.notes ?? NOTES[exercise] ?? "",
      };
    }),
  }));
  return placeOnDays(sessions, days);
}

/** Puts sessions, in order, on the chosen weekdays. The other days are rest days. */
export function placeOnDays(sessions: DaySession[], weekdays: number[]): RawDay[] {
  const chosen = [...weekdays].sort((a, b) => a - b);
  return WEEKDAYS.map((day, i) => {
    const turn = chosen.indexOf(i);
    const session = turn >= 0 && sessions.length > 0 ? sessions[turn % sessions.length] : null;
    return session ? { ...session, day } : { day, focus: "Rest", isRest: true, exercises: [] };
  });
}
