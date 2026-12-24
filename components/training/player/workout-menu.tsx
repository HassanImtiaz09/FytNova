import React, { useState } from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Button, Divider, ListRow, Sheet, Text } from "@/components/ds";
import { SwapSheet } from "@/components/training/swap-sheet";
import { UI } from "@/constants/ui-colors";
import { getRestTimeForExercise, loadRestTimerSettings } from "@/lib/rest-timer-settings";
import { fixedTarget, targetAfterSwap } from "@/lib/training/exercise-targets";
import { normalizeExercise } from "@/lib/training/plan-parser";
import { countAllSets, countLoggedSets, nextPlannedSet, type SessionExercise, type WorkoutSession } from "@/lib/training/session";
import type { SessionAction } from "@/lib/training/training-provider";
import { loggedCount } from "./describe";

export interface WorkoutMenuProps {
  visible: boolean;
  onClose: () => void;
  session: WorkoutSession;
  exercise: SessionExercise;
  act: (action: SessionAction) => void;
  onFinish: () => void;
  onDiscard: () => void;
}

/** Everything that is not the next set: other exercises, swap, skip, pause and ending the workout. */
export function WorkoutMenu({ visible, onClose, session, exercise, act, onFinish, onDiscard }: WorkoutMenuProps) {
  const [swapping, setSwapping] = useState(false);
  const canSwap = loggedCount(exercise) === 0;
  const andClose = (action: SessionAction) => () => {
    act(action);
    onClose();
  };
  const swap = async (name: string) => {
    const planned = normalizeExercise({ name });
    if (planned) {
      const settings = await loadRestTimerSettings();
      const replacement = { ...planned, target: targetAfterSwap(exercise.target, name), notes: fixedTarget(name)?.notes ?? null };
      act({ type: "swapExercise", exercise: exercise.id, replacement, restSeconds: exercise.restSeconds || getRestTimeForExercise(name, settings) });
    }
    setSwapping(false);
  };
  return (
    <>
      <Sheet visible={visible} onClose={onClose} title={session.title}>
        <View>
          {session.exercises.map((ex, i) => (
            <React.Fragment key={ex.id}>
              {i > 0 ? <Divider /> : null}
              <ListRow
                title={ex.name}
                subtitle={ex.skipped ? "Skipped. Tap to bring it back" : `${loggedCount(ex)} of ${ex.sets.length} sets${ex === exercise ? " · open now" : ""}`}
                onPress={ex.skipped ? andClose({ type: "restoreExercise", exercise: ex.id }) : andClose({ type: "goTo", exercise: ex.id })}
                trailing={<ExerciseMark exercise={ex} />}
              />
            </React.Fragment>
          ))}
        </View>
        <Text variant="label" tone="muted">{exercise.name}</Text>
        {canSwap ? (
          <Button
            label="Swap this exercise"
            icon="swap-horiz"
            variant="secondary"
            onPress={() => {
              onClose();
              setSwapping(true);
            }}
            fullWidth
          />
        ) : null}
        {exercise.skipped ? null : <Button label="Skip this exercise" icon="skip-next" variant="secondary" onPress={andClose({ type: "skipExercise", exercise: exercise.id })} fullWidth />}
        <Text variant="label" tone="muted">{`Workout · ${countLoggedSets(session)} of ${countAllSets(session)} sets logged`}</Text>
        <Button label="Pause workout" icon="pause" variant="secondary" onPress={andClose({ type: "pause" })} fullWidth />
        <Button label="Finish workout" icon="flag" variant="secondary" onPress={onFinish} fullWidth />
        <Button label="Discard workout" icon="delete-outline" variant="ghost" destructive onPress={onDiscard} fullWidth />
      </Sheet>
      <SwapSheet exercise={swapping ? exercise : null} sessionTitle={session.title} onClose={() => setSwapping(false)} onSwap={swap} />
    </>
  );
}

function ExerciseMark({ exercise }: { exercise: SessionExercise }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  if (exercise.skipped) return <MaterialIcons name="undo" size={24} color={UI.textSecondary} />;
  if (nextPlannedSet(exercise)) return <MaterialIcons name="chevron-right" size={24} color={UI.textSecondary} />;
  return <MaterialIcons name="check-circle" size={24} color={UI.success} />;
}
