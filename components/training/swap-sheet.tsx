import React, { useState } from "react";
import { View } from "react-native";
import { Button, Divider, Notice, Sheet, Text } from "@/components/ds";
import { useAiLimit } from "@/components/ai-limit-modal";
import { alternativesFor } from "@/lib/training/alternatives";
import { findCatalogueExercise } from "@/lib/training/exercise-identity";
import { trpc } from "@/lib/trpc";
import { ExerciseRow } from "./exercise-row";

export interface SwapSheetProps {
  /** The exercise to replace. Null keeps the sheet closed. */
  exercise: { name: string; muscleGroup: string | null } | null;
  sessionTitle: string;
  onClose: () => void;
  onSwap: (name: string) => void;
}

/** Other exercises for the same muscles. Works offline; AI can add ideas on request. */
export function SwapSheet({ exercise, sessionTitle, onClose, onSwap }: SwapSheetProps) {
  return (
    <Sheet visible={exercise !== null} onClose={onClose} title={`Swap ${exercise?.name ?? ""}`}>
      {exercise ? <Alternatives key={exercise.name} exercise={exercise} sessionTitle={sessionTitle} onSwap={onSwap} /> : null}
    </Sheet>
  );
}

function Alternatives({ exercise, sessionTitle, onSwap }: { exercise: NonNullable<SwapSheetProps["exercise"]>; sessionTitle: string; onSwap: (name: string) => void }) {
  const { showLimitModal } = useAiLimit();
  const ask = trpc.exerciseSwap.generate.useMutation();
  const [failed, setFailed] = useState(false);
  const known = findCatalogueExercise(exercise.name);
  const local = known ? alternativesFor(known, 8).map((ex) => ({ name: ex.name, detail: ex.equipment })) : [];
  const ideas = ((ask.data?.alternatives ?? []) as { name?: unknown; equipment?: unknown }[])
    .filter((idea): idea is { name: string; equipment?: unknown } => typeof idea.name === "string" && idea.name.trim() !== "")
    .map((idea) => ({ name: idea.name.trim(), detail: typeof idea.equipment === "string" ? idea.equipment : "" }))
    .filter((idea) => !local.some((own) => own.name.toLowerCase() === idea.name.toLowerCase()));

  const askAi = async () => {
    setFailed(false);
    try {
      await ask.mutateAsync({ exerciseName: exercise.name, muscleGroup: exercise.muscleGroup ?? known?.primaryMuscles[0] ?? sessionTitle, dayFocus: sessionTitle });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.includes("AI_LIMIT_EXCEEDED")) showLimitModal(message);
      else setFailed(true);
    }
  };

  return (
    <>
      <Text variant="label" tone="muted">
        {local.length > 0 ? "These work the same muscles. Your sets, reps and rest stay the same." : "We don't have a match for this one. AI can suggest something."}
      </Text>
      <View>
        {[...local, ...ideas].map((option, i) => (
          <React.Fragment key={option.name}>
            {i > 0 ? <Divider /> : null}
            <ExerciseRow name={option.name} target={option.detail} onPress={() => onSwap(option.name)} hint={`Replaces ${exercise.name}`} />
          </React.Fragment>
        ))}
      </View>
      {failed ? <Notice tone="warning" title="No AI ideas right now" body="Please try again later." /> : null}
      {ask.isSuccess && !failed ? null : <Button label="Ask AI for ideas" icon="auto-awesome" variant="ghost" loading={ask.isPending} onPress={askAi} fullWidth />}
    </>
  );
}
