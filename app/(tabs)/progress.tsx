/** Progress: what was really done, and where to look closer. */
import React from "react";
import { useRouter } from "expo-router";
import { Empty, Screen, SectionHeader, Surface } from "@/components/ds";
import { LinkList, type LinkRow } from "@/components/navigation/link-list";
import { TabHeader } from "@/components/navigation/tab-header";
import { WeekProgress } from "@/components/training/week-progress";
import { WeeksChart } from "@/components/training/weeks-chart";
import { useToday } from "@/hooks/use-today";
import type { PastWorkout } from "@/lib/training/history";
import { weeklyTotals } from "@/lib/training/progress";
import { usePlan, useTraining } from "@/lib/training/training-provider";

const TRAINING: LinkRow[] = [
  { icon: "history", title: "Workout history", route: "/workout-history" },
  { icon: "insights", title: "Volume and personal bests", route: "/workout-analytics" },
  { icon: "calendar-month", title: "Calendar", route: "/workout-calendar" },
  { icon: "emoji-events", title: "Achievements", route: "/achievements" },
];
const BODY: LinkRow[] = [
  { icon: "monitor-weight", title: "Body trends", subtitle: "Weight and check-ins you add yourself", route: "/progress-dashboard" },
  { icon: "photo-library", title: "Progress photos", route: "/progress-photos" },
];

const describe = ({ completedAt, durationMinutes, exercises }: PastWorkout) =>
  [
    new Date(completedAt).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }),
    durationMinutes > 0 && `${durationMinutes} min`,
    exercises.length > 0 && `${exercises.length} ${exercises.length === 1 ? "exercise" : "exercises"}`,
  ]
    .filter(Boolean)
    .join(" · ");

export default function ProgressScreen() {
  const router = useRouter();
  const today = useToday();
  const { past } = useTraining();
  const { view } = usePlan();
  if (!past) return <Screen><TabHeader title="Progress." /></Screen>;
  return (
    <Screen>
      <TabHeader title="Progress." />
      <WeekProgress week={view} />
      {past.length === 0 ? (
        <Empty icon="bar-chart" title="Nothing here yet" body="Finish or log a workout and your weeks start to fill in." action={{ label: "Go to Train", onPress: () => router.push("/(tabs)/plans" as never) }} />
      ) : (
        <>
          <Surface>
            <WeeksChart weeks={weeklyTotals(past, today)} />
          </Surface>
          <SectionHeader title="Latest" />
          <LinkList rows={past.slice(0, 3).map((workout) => ({ icon: "check-circle-outline", title: workout.title, subtitle: describe(workout), route: "/workout-history" }))} />
        </>
      )}
      <SectionHeader title="Training" />
      <LinkList rows={TRAINING} />
      <SectionHeader title="Body" />
      <LinkList rows={BODY} />
      <SectionHeader title="Reports" />
      <LinkList rows={[{ icon: "summarize", title: "Weekly report", route: "/weekly-report" }]} />
    </Screen>
  );
}
