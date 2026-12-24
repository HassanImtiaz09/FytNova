import { useEffect, useState } from "react";
import { getHistoricalMeals, useCalories } from "@/lib/calorie-context";
import { estimateMinutes, type PlannedSession } from "@/lib/training/plan-parser";
import { countAllSets, countLoggedSets } from "@/lib/training/session";
import { useNow, usePlan, useTraining, type PlanView } from "@/lib/training/training-provider";
import { localDateOf } from "@/lib/local-date";
import { resolveHome, type HomeView, type SessionSummary } from "./home-view";

const summary = (session: PlannedSession): SessionSummary => ({
  title: session.title,
  minutes: estimateMinutes(session.exercises),
  exercises: session.exercises.length,
});

/** The next planned session after today, looking into next week if this one is done. */
function nextSession({ view }: PlanView): (SessionSummary & { day: string }) | null {
  const from = view.today.weekday + 1;
  const ahead = [...view.days.slice(from).filter((day) => !day.done), ...view.days.slice(0, from)];
  const next = ahead.find((day) => day.session && !day.session.isRest);
  return next?.session ? { ...summary(next.session), day: next.name } : null;
}

/** Someone uses the food diary if they logged anything in the last two weeks. */
function useUsesFuel(mealsToday: number): boolean {
  const [recent, setRecent] = useState(false);
  useEffect(() => {
    let current = true;
    getHistoricalMeals(14).then(
      (days) => current && setRecent(Object.values(days).some((meals) => meals.length > 0)),
      () => {},
    );
    return () => {
      current = false;
    };
  }, []);
  return recent || mealsToday > 0;
}

/** What Home shows now. Null until this person's workouts and plan have been read. */
export function useHomeView(): { view: HomeView; plan: PlanView } | null {
  const { ready, session, past } = useTraining();
  const plan = usePlan();
  const { meals } = useCalories();
  const usesFuel = useUsesFuel(meals.length);
  const now = new Date(useNow(true, 60_000));
  if (!ready || !plan.ready || !past) return null;

  const today = localDateOf(now);
  const last = meals[meals.length - 1];
  const view = resolveHome({
    now,
    openWorkout: session && { title: session.title, logged: countLoggedSets(session), total: countAllSets(session) },
    building: plan.building,
    hasPlan: plan.plan !== null,
    today: plan.todaySession && summary(plan.todaySession),
    trained: plan.view.today.done || past.some((workout) => workout.localDate === today),
    energy: plan.energyToday,
    next: nextSession(plan),
    usesFuel,
    lastMealAt: last ? new Date(last.loggedAt) : null,
  });
  return { view, plan };
}
