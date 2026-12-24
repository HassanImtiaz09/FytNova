/** What the coach is told: today's plan and the last few workouts. Nothing about food, body or health. */
import type { PastWorkout } from "@/lib/training/history";
import { describeTarget, type PlannedSession } from "@/lib/training/plan-parser";

const WORKOUTS_SHARED = 5;

export interface TrainingNow {
  today: Date;
  hasPlan: boolean;
  /** Null on a rest day or with no plan. */
  session: PlannedSession | null;
  /** How far through the week's plan they are. */
  week: { finished: number; planned: number };
  past: PastWorkout[];
}

const dayText = (date: Date) => date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

const localDay = (localDate: string) => {
  const [year, month, day] = localDate.split("-").map(Number);
  return new Date(year, month - 1, day);
};

function setText({ weight, reps, seconds }: { weight: number | null; reps: number | null; seconds: number | null }, unit: string) {
  const work = seconds !== null ? `${seconds} sec` : reps !== null ? `${reps} reps` : "done";
  return weight ? `${weight} ${unit} for ${work}` : work;
}

function workoutText({ localDate, title, durationMinutes, exercises, unit }: PastWorkout) {
  const done = exercises.map(({ name, sets }) => (sets?.length ? `${name} (${sets.map((set) => setText(set, unit)).join(", ")})` : name));
  return `- ${dayText(localDay(localDate))}: ${title}, ${durationMinutes} min${done.length ? `. ${done.join("; ")}` : ""}`;
}

export function trainingSummary({ today, hasPlan, session, week, past }: TrainingNow): string {
  const plan = session
    ? `${session.title}: ${session.exercises.map(({ name, setCount, target }) => `${name} ${describeTarget(setCount, target)}`).join(", ")}`
    : hasPlan
      ? "rest day"
      : "no plan yet";
  const recent = past.slice(0, WORKOUTS_SHARED).map(workoutText);
  return [
    `Today is ${dayText(today)}. Today's plan: ${plan}.`,
    ...(hasPlan ? [`This week: ${week.finished} workouts done, ${week.planned} planned.`] : []),
    recent.length ? `Last workouts:\n${recent.join("\n")}` : "No workouts logged yet.",
  ].join("\n");
}
