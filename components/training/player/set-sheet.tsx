import React from "react";
import { View } from "react-native";
import { Button, Chip, Sheet, Text } from "@/components/ds";
import { space } from "@/design/tokens";
import type { SessionAction } from "@/lib/training/training-provider";
import type { Effort, SessionExercise, SetRecord, WeightUnit } from "@/lib/training/session";
import { SetInputs } from "./set-inputs";

const EFFORTS: { key: Effort; label: string }[] = [
  { key: "easy", label: "Easy" },
  { key: "right", label: "About right" },
  { key: "hard", label: "Hard" },
];

/** How a set felt. Tapping the chosen one again clears it. */
export function EffortPicker({ value, onChange }: { value: Effort | null; onChange: (effort: Effort | null) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
      {EFFORTS.map(({ key, label }) => (
        <Chip key={key} role="radio" label={label} selected={value === key} onPress={() => onChange(value === key ? null : key)} />
      ))}
    </View>
  );
}

/** One set, opened from the table to correct or remove it. */
export function SetSheet({ exercise, set, unit, act, onClose }: { exercise: SessionExercise | null; set: SetRecord | null; unit: WeightUnit; act: (action: SessionAction) => void; onClose: () => void }) {
  if (!exercise || !set) return null;
  const logged = set.status === "logged";
  const at = { exercise: exercise.id, set: set.id };
  const andClose = (action: SessionAction) => () => {
    act(action);
    onClose();
  };
  return (
    <Sheet visible onClose={onClose} title={`Set ${exercise.sets.indexOf(set) + 1} · ${exercise.name}`}>
      <SetInputs key={set.id} exercise={exercise} set={set} unit={unit} onChange={(values) => act({ type: "editSet", ...at, values })} />
      {logged ? (
        <>
          <Text variant="label" tone="muted">How did it feel? Optional.</Text>
          <EffortPicker value={set.effort} onChange={(effort) => act({ type: "editSet", ...at, values: { effort } })} />
        </>
      ) : null}
      <View style={{ height: space.sm }} />
      <Button label={logged ? "Done" : "Log this set"} onPress={logged ? onClose : andClose({ type: "logSet", ...at })} fullWidth />
      {logged ? <Button label="Not done yet" icon="undo" variant="secondary" onPress={andClose({ type: "unlogSet", ...at })} fullWidth /> : null}
      {exercise.sets.length > 1 ? <Button label="Remove set" icon="delete-outline" variant="ghost" destructive onPress={andClose({ type: "removeSet", ...at })} fullWidth /> : null}
    </Sheet>
  );
}
