/** Builds the weekly plan: ready-made on the phone, or written by AI. */
import React, { useRef, useState } from "react";
import { View } from "react-native";
import { useNavigation, useRouter } from "expo-router";
import { Button, Chip, Header, Notice, Screen, Text } from "@/components/ds";
import { DayPicker } from "@/components/training/day-picker";
import { space } from "@/design/tokens";
import { AI_TROUBLE, aiTrouble } from "@/lib/ai-trouble";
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
  const navigation = useNavigation();
  const { plan, ready } = usePlan();
  const preferences = usePreferences();
  const generate = trpc.workoutPlan.generate.useMutation();
  const [choice, setChoice] = useState<{ goal?: Goal; place?: Place; weekdays?: number[] }>({});
  const [writing, setWriting] = useState(false);
  const saving = useRef(false);
  const [problem, setProblem] = useState<{ title: string; body: string } | null>(null);

  const current = (plan?.schedule ?? []).filter((day) => !isRestDay(day)).map((day) => WEEKDAYS.indexOf(day.day as (typeof WEEKDAYS)[number]));
  const goal = choice.goal ?? GOALS.find((g) => g.key === preferences?.goal)?.key ?? "build_muscle";
  const place = choice.place ?? placeFrom(preferences);
  const weekdays = choice.weekdays ?? (current.length > 0 ? current.slice(0, MAX_DAYS) : DAYS_FOR[preferences?.daysPerWeek ?? 3] ?? DEFAULT_DAYS);

  /** Back to Home or Train, wherever the person came from. Both show the new plan. */
  const leave = () => {
    if (!navigation.isFocused()) return; // They went on to something else while the plan was being written.
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/plans" as never);
  };

  /** Saving on the phone takes a moment too short to show, so the page stays as it is until it closes. */
  const saveReadyMade = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      await planStore.savePlan({ schedule: buildStarterPlan({ goal, place, weekdays }) });
      leave();
    } catch {
      setProblem({ title: "The plan was not saved", body: "Please try again." });
    } finally {
      saving.current = false;
    }
  };
  const askAi = async () => {
    setWriting(true);
    setProblem(null);
    try {
      await planStore.build(async () => {
        const written = await generate.mutateAsync({ goal, workoutStyle: STYLE_FOR[place], daysPerWeek: weekdays.length });
        const sessions = splitSchedule(written.schedule).days.filter((day) => !isRestDay(day));
        if (sessions.length === 0) throw new Error("The plan came back empty.");
        return { ...written, schedule: placeOnDays(sessions, weekdays) };
      });
      leave();
    } catch (error) {
      setProblem({ title: AI_TROUBLE[aiTrouble(error)].title, body: "Your plan has not changed. A ready-made plan works at any time, also without a connection." });
    } finally {
      setWriting(false);
    }
  };

  return (
    <Screen
      header={<Header back backIcon="close" backLabel="Close" />}
      title="Build your week."
      subtitle="You can change any of this later."
      footer={
        <>
          <Button label={plan ? "Replace my plan" : "Create my plan"} onPress={saveReadyMade} disabled={!ready || writing} fullWidth />
          <Button
            label={writing ? "Writing your plan" : "Write one with AI"}
            icon="auto-awesome"
            variant="secondary"
            onPress={askAi}
            loading={writing}
            disabled={!ready}
            fullWidth
          />
        </>
      }
    >
      {problem ? <Notice tone="warning" title={problem.title} body={problem.body} /> : null}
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
