import React from "react";
import { View } from "react-native";
import { Text } from "@/components/ds";
import { space } from "@/design/tokens";
import { getExerciseInstructions } from "@/lib/exercise-instructions";

/** Written steps for an exercise. Says so when we have none, and never borrows another exercise's. */
export function ExerciseSteps({ name }: { name: string }) {
  const guide = getExerciseInstructions(name);
  if (!guide) return <Text tone="muted">{"We don't have steps for this one yet. If you are not sure how to do it, ask someone qualified or swap it."}</Text>;
  return (
    <View style={{ gap: space.md }}>
      {guide.steps.map((step, i) => (
        <View key={step} style={{ flexDirection: "row", gap: space.md }}>
          <Text variant="bodyStrong" tone="selected">{i + 1}</Text>
          <Text style={{ flex: 1 }}>{step}</Text>
        </View>
      ))}
      {guide.avoid.length > 0 ? <Text tone="muted">{`Watch out for: ${guide.avoid.join(". ")}`}</Text> : null}
      <Text tone="muted">{guide.breathing}</Text>
    </View>
  );
}
