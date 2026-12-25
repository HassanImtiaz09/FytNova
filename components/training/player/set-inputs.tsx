import React, { useState } from "react";
import { View } from "react-native";
import { Button, Stepper } from "@/components/ds";
import { space } from "@/design/tokens";
import { findCatalogueExercise } from "@/lib/training/exercise-identity";
import type { SessionExercise, SetRecord, SetValues, WeightUnit } from "@/lib/training/session";
import { isTimed } from "./describe";

const isBodyweight = (name: string) => /^bodyweight$/i.test(findCatalogueExercise(name)?.equipment ?? "");

/** Weight and reps, or weight and seconds. Every change is saved as it is made. Needs a `key` for each set. */
export function SetInputs({ exercise, set, unit, onChange }: { exercise: SessionExercise; set: SetRecord; unit: WeightUnit; onChange: (values: SetValues) => void }) {
  const [added, setAdded] = useState(false);
  // Stays once it is there: the box is empty for a moment while someone types a new weight.
  if (set.weight !== null && !added) setAdded(true);
  const showWeight = added || !isBodyweight(exercise.name);
  const timed = isTimed(exercise);
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
        {showWeight ? (
          <Stepper label={`Weight (${unit})`} value={set.weight} onChange={(weight) => onChange({ weight })} step={2.5} startAt={10} max={1000} decimals={2} />
        ) : null}
        {timed ? (
          <Stepper label="Seconds" value={set.seconds} onChange={(seconds) => onChange({ seconds })} step={5} startAt={30} max={21600} />
        ) : (
          <Stepper label="Reps" value={set.reps} onChange={(reps) => onChange({ reps })} startAt={8} max={999} />
        )}
      </View>
      {showWeight ? null : <Button label="Add weight" icon="add" variant="ghost" onPress={() => setAdded(true)} />}
    </View>
  );
}
