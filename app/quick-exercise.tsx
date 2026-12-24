/** One exercise, picked to suit how the person feels and what they have. */
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Button, Chip, Empty, Header, Screen, Surface, Text } from "@/components/ds";
import { ENERGY_LABELS } from "@/components/training/energy-picker";
import { MuscleMap } from "@/components/training/muscle-map";
import { space } from "@/design/tokens";
import type { QuickPickExercise } from "@/lib/quick-pick-exercise";
import { musclesFor } from "@/lib/training/muscles";
import { describeTarget } from "@/lib/training/plan-parser";
import type { Energy } from "@/lib/training/plan-store";
import { pickExercise, quickSession } from "@/lib/training/quick-exercise";
import { PLACES, type Place } from "@/lib/training/starter-plans";
import { usePlan, useTraining } from "@/lib/training/training-provider";
import { placeFrom, usePreferences } from "@/lib/training/use-preferences";
import { useStartWorkout } from "@/lib/training/use-start-workout";

const ENERGIES = Object.entries(ENERGY_LABELS) as [Energy, string][];

export default function QuickExerciseScreen() {
  const router = useRouter();
  const start = useStartWorkout();
  const { past, session: open } = useTraining();
  const { energyToday } = usePlan();
  const preferences = usePreferences();
  const [choice, setChoice] = useState<{ energy?: Energy; place?: Place }>({});
  const [seen, setSeen] = useState<string[]>([]);
  const [pick, setPick] = useState<QuickPickExercise | null>(null);
  const energy = choice.energy ?? energyToday ?? "normal";
  const place = choice.place ?? placeFrom(preferences);

  useEffect(() => {
    if (past) setPick(pickExercise(past, place, energy, seen));
  }, [past, place, energy, seen]);

  const choose = (next: typeof choice) => {
    setChoice({ ...choice, ...next });
    setSeen([]);
  };
  const session = pick && quickSession(pick);
  const exercise = session?.exercises[0];

  return (
    <Screen
      header={<Header back />}
      title="One exercise."
      subtitle="Short sessions count too."
      footer={
        open ? (
          <Button label="Continue workout" trailingIcon="chevron-right" onPress={() => router.push("/active-workout" as never)} fullWidth />
        ) : session ? (
          <Button label="Start" trailingIcon="chevron-right" onPress={() => start(session, { kind: "quick", replace: true })} fullWidth />
        ) : null
      }
    >
      {pick && exercise ? (
        <Surface>
          <Text variant="title" accessibilityRole="header">{pick.name}</Text>
          <Text variant="bodyStrong" tone="selected">{describeTarget(exercise.setCount, exercise.target)}</Text>
          <Text tone="muted">{pick.reason}</Text>
          <MuscleMap muscles={musclesFor([pick.name])} height={220} />
          <Button label="Show me another" icon="shuffle" variant="secondary" onPress={() => setSeen([...seen, pick.name])} fullWidth />
          <Button label="How to do it" icon="play-circle-outline" variant="ghost" onPress={() => router.push({ pathname: "/exercise-detail", params: { name: pick.name } } as never)} fullWidth />
        </Surface>
      ) : past ? (
        <Empty icon="fitness-center" title="That was all of them" body="Change where you are, or start the list again." action={{ label: "Start again", onPress: () => setSeen([]) }} />
      ) : null}
      <Group title="Where are you?">
        {PLACES.map(({ key, label }) => (
          <Chip key={key} role="radio" label={label} selected={place === key} onPress={() => choose({ place: key })} />
        ))}
      </Group>
      <Group title="How do you feel?">
        {ENERGIES.map(([key, label]) => (
          <Chip key={key} role="radio" label={label} selected={energy === key} onPress={() => choose({ energy: key })} />
        ))}
      </Group>
    </Screen>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
      <Text variant="section">{title}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>{children}</View>
    </View>
  );
}
