/**
 * Decides what Home puts in front of someone: one next step that fits their
 * day. It only looks at what is really known. A workout under way always comes
 * first, then today's session, then food, then rest.
 */
import { mealWindow } from "@/lib/nutrition/meal-window";

export type Moment = "morning" | "training" | "fuel" | "recovery";

export type HomeAction =
  | "resume"
  | "startWorkout"
  | "checkIn"
  | "createPlan"
  | "viewPlan"
  | "quickExercise"
  | "logMeal"
  | "scanBarcode"
  | "viewProgress";

export interface SessionSummary {
  title: string;
  minutes: number;
  exercises: number;
}

export interface HomeFacts {
  now: Date;
  openWorkout: { title: string; logged: number; total: number } | null;
  /** A plan is being written right now. */
  building: boolean;
  hasPlan: boolean;
  /** Null on a rest day. */
  today: SessionSummary | null;
  /** They trained today, planned or not. */
  trained: boolean;
  energy: "low" | "normal" | "high" | undefined;
  /** The next planned session after today. */
  next: (SessionSummary & { day: string }) | null;
  /** Food is only suggested to people who log it. */
  usesFuel: boolean;
  lastMealAt: Date | null;
}

export interface HomeView {
  moment: Moment;
  headline: string;
  line: string | null;
  card: { label: string; icon: "workout" | "meal" | "rest" | "plan"; title: string; detail: string | null; action: HomeAction };
  primary: { label: string; action: HomeAction };
  secondary: [{ label: string; action: HomeAction }, { label: string; action: HomeAction }];
}

const HOUR = 3_600_000;

export function describeSession(session: SessionSummary): string {
  const count = `${session.exercises} ${session.exercises === 1 ? "exercise" : "exercises"}`;
  return session.minutes > 0 ? `About ${session.minutes} min · ${count}` : count;
}

export function resolveHome(facts: HomeFacts): HomeView {
  const { openWorkout, today, next } = facts;
  const hour = facts.now.getHours();
  const isMorning = hour >= 5 && hour < 12;
  const isLate = hour >= 22 || hour < 5;

  if (openWorkout) {
    return {
      moment: "training",
      headline: "Let's move.",
      line: "Pick up where you left off.",
      card: {
        label: "Workout open",
        icon: "workout",
        title: openWorkout.title,
        detail: `${openWorkout.logged} of ${openWorkout.total} sets logged`,
        action: "resume",
      },
      primary: { label: "Continue workout", action: "resume" },
      secondary: [{ label: "View plan", action: "viewPlan" }, { label: "Log meal", action: "logMeal" }],
    };
  }

  if (facts.building || !facts.hasPlan) {
    return {
      moment: "training",
      headline: facts.building ? "Almost ready." : "Ready when you are.",
      line: facts.building ? "Your plan is being put together." : "Start with a plan, or with one exercise.",
      card: {
        label: "Your plan",
        icon: "plan",
        title: facts.building ? "Building your week" : "Build your week",
        detail: facts.building ? "This takes about a minute" : "Around your goal and your days",
        action: facts.building ? "viewPlan" : "createPlan",
      },
      primary: facts.building ? { label: "Do one exercise", action: "quickExercise" } : { label: "Create my plan", action: "createPlan" },
      secondary: [
        facts.building ? { label: "View plan", action: "viewPlan" } : { label: "One exercise", action: "quickExercise" },
        { label: "Log meal", action: "logMeal" },
      ],
    };
  }

  if (today && !facts.trained) {
    const card = { icon: "workout" as const, title: today.title, detail: describeSession(today), action: "viewPlan" as const };
    if (isLate) {
      return {
        moment: "recovery",
        headline: "Time to reset.",
        line: "Your plan will wait for you.",
        card: { ...card, label: "Still here if you want it" },
        primary: { label: "Plan tomorrow", action: "viewPlan" },
        secondary: [{ label: "Start workout", action: "startWorkout" }, { label: "View progress", action: "viewProgress" }],
      };
    }
    if (isMorning && !facts.energy) {
      return {
        moment: "morning",
        headline: "Good morning.",
        line: "How are you feeling?",
        card: { ...card, label: "Today" },
        primary: { label: "Check in", action: "checkIn" },
        secondary: [{ label: "Start workout", action: "startWorkout" }, { label: "Log meal", action: "logMeal" }],
      };
    }
    return {
      moment: "training",
      headline: "Let's move.",
      line: facts.energy === "low" ? "A lighter session today." : facts.energy === "high" ? "An extra set today." : null,
      card: { ...card, label: "Today's session" },
      primary: { label: "Start workout", action: "startWorkout" },
      secondary: [{ label: "View exercises", action: "viewPlan" }, { label: "Log meal", action: "logMeal" }],
    };
  }

  const nextCard = {
    label: next ? "Next session" : "Your plan",
    icon: "rest" as const,
    title: next ? `${next.day} · ${next.title}` : "Nothing planned",
    detail: next ? describeSession(next) : null,
    action: "viewPlan" as const,
  };

  if (isMorning && !facts.trained) {
    return {
      moment: "morning",
      headline: "Good morning.",
      line: "It's a rest day. Nothing to catch up on.",
      card: nextCard,
      primary: facts.usesFuel ? { label: "Log meal", action: "logMeal" } : { label: "View plan", action: "viewPlan" },
      secondary: [{ label: "One exercise", action: "quickExercise" }, { label: "View progress", action: "viewProgress" }],
    };
  }

  const meal = mealWindow(facts.now);
  const ateRecently = facts.lastMealAt !== null && facts.now.getTime() - facts.lastMealAt.getTime() < 3 * HOUR;
  if (facts.usesFuel && meal && !ateRecently) {
    return {
      moment: "fuel",
      headline: "Time to refuel.",
      line: null,
      card: { label: "Today's fuel", icon: "meal", title: `Log your ${meal}`, detail: null, action: "logMeal" },
      primary: { label: "Log meal", action: "logMeal" },
      secondary: [{ label: "Scan barcode", action: "scanBarcode" }, { label: "View plan", action: "viewPlan" }],
    };
  }

  return {
    moment: "recovery",
    headline: "Time to reset.",
    line: "Recovery is part of progress.",
    card: nextCard,
    primary: { label: "View progress", action: "viewProgress" },
    secondary: [{ label: "Log meal", action: "logMeal" }, { label: "Plan ahead", action: "viewPlan" }],
  };
}
