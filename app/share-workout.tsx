/** A picture of one workout to share. What the person sees on the card is all that leaves the phone. */
import React, { useRef, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as Sharing from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { CharacterStage } from "@/components/character/character-stage";
import { Button, Chip, Empty, Header, Heading, Notice, Screen, Text, Wordmark } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { radius, space } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import type { PastWorkout } from "@/lib/training/history";
import { useTraining } from "@/lib/training/training-provider";

const SHOWN_EXERCISES = 6;

export default function ShareWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { past } = useTraining();
  const card = useRef<View>(null);
  const [withExercises, setWithExercises] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const workout = id ? past?.find((w) => w.id === id) : past?.[0];

  const share = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const picture = await captureRef(card, { format: "png", quality: 1, result: "tmpfile" });
      await Sharing.shareAsync(picture, { mimeType: "image/png", UTI: "public.png", dialogTitle: "Share your workout" });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  if (!workout) {
    return (
      <Screen header={<Header back />} title="Share a workout.">
        {past ? <Empty icon="ios-share" title="Nothing to share yet" body="Finish a workout and you can make a card of it here." /> : null}
      </Screen>
    );
  }
  return (
    <Screen
      header={<Header back />}
      title="Share a workout."
      subtitle="Only what is on this card is shared."
      footer={<Button label="Share" icon="ios-share" onPress={share} loading={busy} fullWidth />}
    >
      {failed ? <Notice tone="warning" title="The card could not be shared" body="Sharing may not be available on this device." /> : null}
      <View ref={card} collapsable={false}>
        <Card workout={workout} withExercises={withExercises} />
      </View>
      {workout.exercises.length > 0 ? (
        <Chip role="checkbox" label="Show the exercises" selected={withExercises} onPress={() => setWithExercises(!withExercises)} />
      ) : null}
    </Screen>
  );
}

const plural = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;

function Card({ workout, withExercises }: { workout: PastWorkout; withExercises: boolean }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const sets = workout.exercises.reduce((total, ex) => total + (ex.sets?.length ?? 0), 0);
  const facts = [
    workout.durationMinutes > 0 && plural(workout.durationMinutes, "minute"),
    workout.exercises.length > 0 && plural(workout.exercises.length, "exercise"),
    sets > 0 && plural(sets, "set"),
  ].filter(Boolean);
  const names = workout.exercises.map((ex) => ex.name);
  return (
    <View style={{ backgroundColor: UI.canvas, borderRadius: radius.lg, borderWidth: 1, borderColor: UI.borderDecorative, overflow: "hidden", padding: space.xl, gap: space.md }}>
      <Wordmark />
      <CharacterStage moment="training" height={220} bleed={space.xl} />
      <Heading level="hero">Workout complete.</Heading>
      <Text variant="section">{workout.title}</Text>
      {facts.length > 0 ? <Text>{facts.join(" · ")}</Text> : null}
      {withExercises ? (
        <Text tone="muted">{names.slice(0, SHOWN_EXERCISES).join(", ") + (names.length > SHOWN_EXERCISES ? ` and ${names.length - SHOWN_EXERCISES} more` : "")}</Text>
      ) : null}
    </View>
  );
}
