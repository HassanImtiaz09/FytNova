import React, { useEffect, useState } from "react";
import { useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { CharacterStage } from "@/components/character/character-stage";
import { Button, ButtonRow, Header, Heading, Notice, Screen, Surface, Text } from "@/components/ds";
import { gutterFor } from "@/design/tokens";
import type { WorkoutOutcome } from "@/lib/training/after-workout";
import type { CompletedWorkout } from "@/lib/training/session";
import { useTraining } from "@/lib/training/training-provider";

export interface FinishedWorkout {
  workout: CompletedWorkout;
  outcome: Promise<WorkoutOutcome>;
}

const plural = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;

/** What was done, and where it is saved. Only sets that were really logged count. */
export function WorkoutSummary({ workout, outcome }: FinishedWorkout) {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { backup } = useTraining();
  const [after, setAfter] = useState<WorkoutOutcome | null>(null);
  useEffect(() => {
    let current = true;
    outcome.then((result) => current && setAfter(result), () => {});
    return () => {
      current = false;
    };
  }, [outcome]);

  const sets = workout.exercises.reduce((total, ex) => total + ex.sets.length, 0);
  const goHome = () => router.dismissTo("/(tabs)" as never);
  const share = () => router.push({ pathname: "/share-workout", params: { id: workout.id } } as never);

  return (
    <Screen
      header={<Header back backIcon="close" backLabel="Close" onBack={goHome} />}
      footer={<Button label="Back to Home" trailingIcon="chevron-right" onPress={goHome} fullWidth />}
    >
      <Heading level="hero">Workout complete.</Heading>
      <CharacterStage moment="training" height={Math.min(220, height * 0.26)} bleed={gutterFor(width)} />
      <Surface>
        <Text variant="section">{workout.title}</Text>
        <Text>{[plural(workout.durationMinutes, "minute"), plural(workout.exercises.length, "exercise"), plural(sets, "set")].join(" · ")}</Text>
        <Text variant="label" tone="muted">
          {!backup.available
            ? "Saved on this phone."
            : backup.refused > 0
              ? "Saved on this phone. Your account did not accept a copy."
              : backup.waiting > 0
                ? "Saved on this phone. It will be backed up to your account when it can."
                : "Saved on this phone and backed up to your account."}
        </Text>
      </Surface>
      {after?.records.map((record) => (
        <Notice key={record.exercise} tone="earned" title={`New best: ${record.exercise}`} body={`${record.weightKg} kg × ${record.reps}`} />
      ))}
      {after?.suggestions.map((next) => (
        <Notice
          key={next.exerciseName}
          icon="trending-up"
          title={`Next time, if it feels right: ${next.exerciseName}`}
          body={next.suggestedWeight > 0 ? `${next.suggestedWeight} kg × ${next.suggestedReps}` : `${next.suggestedReps} reps`}
        />
      ))}
      <ButtonRow>
        <Button label="Review" icon="history" variant="secondary" onPress={() => router.replace("/workout-history" as never)} fullWidth />
        <Button label="Share" icon="ios-share" variant="secondary" onPress={share} fullWidth />
      </ButtonRow>
    </Screen>
  );
}
