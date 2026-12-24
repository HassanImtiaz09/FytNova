/** Builds the weekly plan: ready-made on the phone, or written by AI. */
import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAiLimit } from "@/components/ai-limit-modal";
import { Button, Chip, Header, Notice, Screen, Text } from "@/components/ds";
import { DayPicker } from "@/components/training/day-picker";
import { space } from "@/design/tokens";
import { WEEKDAYS, splitSchedule } from "@/lib/training/plan-store";
import { isRestDay } from "@/lib/training/plan-parser";
import { planStore } from "@/lib/training/runtime";
import { DEFAULT_DAYS, GOALS, MAX_DAYS, PLACES, STYLE_FOR, buildStarterPlan, placeOnDays, type Goal, type Place } from "@/lib/training/starter-plans";
import { usePlan } from "@/lib/training/training-provider";
import { placeFrom, usePreferences } from "@/lib/training/use-preferences";
import { trpc } from "@/lib/trpc";

const DAYS_FOR: Record<number, number[]> = { 3: DEFAULT_DAYS, 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };

export default function PlanSetupScreen() {
  const router = useRouter();
  const { showLimitModal } = useAiLimit();
  const { plan, ready } = usePlan();
  const preferences = usePreferences();
  const generate = trpc.workoutPlan.generate.useMutation();
  const [choice, setChoice] = useState<{ goal?: Goal; place?: Place; weekdays?: number[] }>({});
  const [busy, setBusy] = useState<"ready" | "ai" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const current = (plan?.schedule ?? []).filter((day) => !isRestDay(day)).map((day) => WEEKDAYS.indexOf(day.day as (typeof WEEKDAYS)[number]));
  const goal = choice.goal ?? GOALS.find((g) => g.key === preferences?.goal)?.key ?? "build_muscle";
  const place = choice.place ?? placeFrom(preferences);
  const weekdays = choice.weekdays ?? (current.length > 0 ? current.slice(0, MAX_DAYS) : DAYS_FOR[preferences?.daysPerWeek ?? 3] ?? DEFAULT_DAYS);

  const run = async (how: "ready" | "ai", make: () => Promise<void>) => {
    setBusy(how);
    setProblem(null);
    try {
      await make();
      router.dismissTo("/(tabs)/plans" as never);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("AI_LIMIT_EXCEEDED") || message.includes("rate limit")) showLimitModal(message);
      setProblem(
        how === "ai"
          ? "The AI plan could not be made just now. Your current plan has not changed. A ready-made plan works without a connection."
          : "The plan could not be saved on this phone. Please try again.",
      );
    } finally {
      setBusy(null);
    }
  };

  const saveReadyMade = () => run("ready", () => planStore.savePlan({ schedule: buildStarterPlan({ goal, place, weekdays }) }));
  const askAi = () =>
    run("ai", () =>
      planStore.build(async () => {
        const written = await generate.mutateAsync({ goal, workoutStyle: STYLE_FOR[place], daysPerWeek: weekdays.length });
        const sessions = splitSchedule(written.schedule).days.filter((day) => !isRestDay(day));
        if (sessions.length === 0) throw new Error("The plan came back empty.");
        return { ...written, schedule: placeOnDays(sessions, weekdays) };
      }),
    );

  return (
    <Screen
      header={<Header back backIcon="close" backLabel="Close" />}
      title="Build your week."
      subtitle="You can change any of this later."
      footer={
        <>
          <Button label={plan ? "Replace my plan" : "Create my plan"} onPress={saveReadyMade} loading={busy === "ready"} disabled={!ready || busy === "ai"} fullWidth />
          <Button
            label={busy === "ai" ? "Writing your plan" : "Write one with AI"}
            icon="auto-awesome"
            variant="secondary"
            onPress={askAi}
            loading={busy === "ai"}
            disabled={!ready || busy === "ready"}
            fullWidth
          />
        </>
      }
    >
      {problem ? <Notice tone="warning" title="No plan yet" body={problem} /> : null}
      <Group title="What are you after?" role="radiogroup">
        {GOALS.map((g) => (
          <Chip key={g.key} role="radio" label={g.label} selected={goal === g.key} onPress={() => setChoice({ ...choice, goal: g.key })} />
        ))}
      </Group>
      <Group title="Where do you train?" detail={PLACES.find((p) => p.key === place)?.detail} role="radiogroup">
        {PLACES.map((p) => (
          <Chip key={p.key} role="radio" label={p.label} selected={place === p.key} onPress={() => setChoice({ ...choice, place: p.key })} />
        ))}
      </Group>
      <Group title="Which days suit you?" detail="At least one day stays free for rest.">
        <DayPicker value={weekdays} onChange={(next) => setChoice({ ...choice, weekdays: next })} />
      </Group>
      {plan ? <Text variant="label" tone="muted">This replaces your current plan. Your own workouts and your history stay.</Text> : null}
      <Text variant="label" tone="muted">
        Plans are general guidance, not medical advice. If you have an injury or a health condition, check with a professional first. The AI option sends only your goal, where you train and how many days.
      </Text>
    </Screen>
  );
}

function Group({ title, detail, role, children }: { title: string; detail?: string; role?: "radiogroup"; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }} accessibilityRole={role}>
      <Text variant="section">{title}</Text>
      {detail ? <Text variant="label" tone="muted">{detail}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>{children}</View>
    </View>
  );
}
