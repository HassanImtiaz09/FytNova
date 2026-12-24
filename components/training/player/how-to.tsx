import React from "react";
import { Button, Sheet, Text } from "@/components/ds";
import { ExerciseClip } from "@/components/training/exercise-clip";
import { ExerciseSteps } from "@/components/training/exercise-steps";
import { findCatalogueExercise } from "@/lib/training/exercise-identity";

/** Clip and steps for exercises we know, without leaving the workout. */
export function HowToSheet({ exercise, visible, onClose }: { exercise: { name: string; notes: string | null }; visible: boolean; onClose: () => void }) {
  if (!visible) return null;
  const known = findCatalogueExercise(exercise.name);
  return (
    <Sheet visible onClose={onClose} title={exercise.name}>
      {known ? <ExerciseClip exercise={known} /> : null}
      <ExerciseSteps name={known?.name ?? exercise.name} />
      {exercise.notes ? <Text>{exercise.notes}</Text> : null}
      <Button label="Back to workout" variant="secondary" onPress={onClose} fullWidth />
    </Sheet>
  );
}
