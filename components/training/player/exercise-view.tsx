import React, { useState } from "react";
import { View } from "react-native";
import { Button, ButtonRow, DotTimer, SegmentBar, Surface, Text } from "@/components/ds";
import { MuscleMap } from "@/components/training/muscle-map";
import { space } from "@/design/tokens";
import { musclesFor } from "@/lib/training/muscles";
import { describeTarget } from "@/lib/training/plan-parser";
import { elapsedMs, nextPlannedSet, timedMs, type SessionExercise, type SetRecord, type WorkoutSession } from "@/lib/training/session";
import { useNow, type SessionAction } from "@/lib/training/training-provider";
import { describeSet, isTimed, loggedCount, setNumber } from "./describe";
import { HowToSheet } from "./how-to";
import { SetInputs } from "./set-inputs";
import { SetSheet } from "./set-sheet";
import { SetTable } from "./set-table";

export interface ExerciseViewProps {
  session: WorkoutSession;
  exercise: SessionExercise;
  act: (action: SessionAction) => void;
}

/** "Exercise 2 of 5", with a segment for each. */
export function ExerciseProgress({ session, exercise }: Pick<ExerciseViewProps, "session" | "exercise">) {
  const position = session.exercises.indexOf(exercise);
  const label = `Exercise ${position + 1} of ${session.exercises.length}`;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label" tone="muted">{label}</Text>
      <SegmentBar segments={session.exercises.map((ex) => (ex.skipped ? "skipped" : nextPlannedSet(ex) ? "open" : "done"))} current={position} accessibilityLabel={label} />
    </View>
  );
}

const restText = (seconds: number) => (seconds >= 60 && seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} sec`);

function lastTime(exercise: SessionExercise, index: number, unit: WorkoutSession["unit"]): string | null {
  const before = exercise.previous[Math.min(index, exercise.previous.length - 1)];
  return before ? describeSet(before, unit) : null;
}

/** Before the first set: what it is, what it works and what to aim for. */
export function ExercisePreview({ session, exercise, onHowTo }: Omit<ExerciseViewProps, "act"> & { onHowTo: () => void }) {
  const best = lastTime(exercise, 0, session.unit);
  return (
    <>
      <ExerciseProgress session={session} exercise={exercise} />
      <Text variant="title" accessibilityRole="header">{exercise.name}</Text>
      <MuscleMap muscles={musclesFor([exercise.name])} height={220} />
      <Surface tone="accent">
        <Text variant="section">{describeTarget(exercise.sets.length, exercise.target)}</Text>
        {exercise.restSeconds > 0 ? <Text tone="muted">{`Rest ${restText(exercise.restSeconds)} between sets`}</Text> : null}
        {best ? <Text tone="muted">{`Last time: ${best}`}</Text> : null}
        {exercise.notes ? <Text>{exercise.notes}</Text> : null}
      </Surface>
      <Button label="How to do it" icon="play-circle-outline" variant="secondary" onPress={onHowTo} fullWidth />
    </>
  );
}

/** Logging: the next set up front, every set below. */
export function ExerciseLogger({ session, exercise, act, onHowTo }: ExerciseViewProps & { onHowTo: () => void }) {
  const [opened, setOpened] = useState<string | null>(null);
  const next = nextPlannedSet(exercise);
  const undo = session.undo[session.undo.length - 1];
  return (
    <>
      <ExerciseProgress session={session} exercise={exercise} />
      <View style={{ gap: space.xxs }}>
        <Text variant="title" accessibilityRole="header">{exercise.name}</Text>
        <Text tone="muted">
          {next ? `Set ${setNumber(exercise, next)} of ${exercise.sets.length} · aim for ${describeTarget(1, exercise.target).replace(/^1 × /, "")}` : `${loggedCount(exercise)} of ${exercise.sets.length} sets done`}
        </Text>
      </View>
      {next && isTimed(exercise) ? <SetClock session={session} exercise={exercise} set={next} act={act} /> : <WorkoutClock session={session} />}
      {next ? <NextSet session={session} exercise={exercise} set={next} act={act} /> : null}
      <SetTable exercise={exercise} unit={session.unit} current={next?.id ?? null} onOpen={(set) => setOpened(set.id)} />
      <ButtonRow>
        <Button label="Add a set" icon="add" variant="ghost" onPress={() => act({ type: "addSet", exercise: exercise.id })} fullWidth />
        <Button label="How to do it" icon="play-circle-outline" variant="ghost" onPress={onHowTo} fullWidth />
      </ButtonRow>
      {undo ? <Button label={`Undo: ${undo.label.toLowerCase()}`} icon="undo" variant="ghost" onPress={() => act({ type: "undo" })} fullWidth /> : null}
      <SetSheet exercise={opened ? exercise : null} set={exercise.sets.find((set) => set.id === opened) ?? null} unit={session.unit} act={act} onClose={() => setOpened(null)} />
    </>
  );
}

function NextSet({ session, exercise, set, act }: ExerciseViewProps & { set: SetRecord }) {
  const before = lastTime(exercise, setNumber(exercise, set) - 1, session.unit);
  return (
    <View style={{ gap: space.sm }}>
      {before ? <Text variant="label" tone="muted" align="center">{`Last time: ${before}`}</Text> : null}
      <SetInputs key={`${exercise.exerciseId} ${set.id}`} exercise={exercise} set={set} unit={session.unit} onChange={(values) => act({ type: "editSet", exercise: exercise.id, set: set.id, values })} />
    </View>
  );
}

function WorkoutClock({ session }: { session: WorkoutSession }) {
  const now = useNow(session.status === "active", 1000);
  return (
    <View>
      <Text variant="label" tone="muted" align="center">Workout time</Text>
      <DotTimer ms={elapsedMs(session, now)} size={52} label="Workout time" />
    </View>
  );
}

/** Counts a held or timed set. Stopping it fills in the seconds; the person still logs the set. */
function SetClock({ session, exercise, set, act }: ExerciseViewProps & { set: SetRecord }) {
  const running = session.timing?.set === set.id;
  const now = useNow(running, 250);
  const ms = running ? (timedMs(session, now) ?? 0) : 0;
  return (
    <View style={{ gap: space.sm }}>
      {running ? <DotTimer ms={ms} size={72} label="Set time" /> : null}
      <Button
        label={running ? "Stop the clock" : "Time this set"}
        icon={running ? "stop" : "timer"}
        variant={running ? "cobalt" : "secondary"}
        onPress={() => act(running ? { type: "stopTiming" } : { type: "startTiming", exercise: exercise.id, set: set.id })}
        fullWidth
      />
    </View>
  );
}

export { HowToSheet };
