import React, { useState } from "react";
import { View } from "react-native";
import { Button, ButtonRow, DotTimer, Heading, Surface, Text } from "@/components/ds";
import { space } from "@/design/tokens";
import { nextUp, restPhase, restRemainingMs, type WorkoutSession } from "@/lib/training/session";
import { useNow, type SessionAction } from "@/lib/training/training-provider";
import { describeSet, lastLogged, setNumber } from "./describe";
import { EffortPicker, SetSheet } from "./set-sheet";
import { useRestOverCue } from "./use-workout-cues";

/** Between sets. When the time is up it says so and waits: it never starts or logs a set by itself. */
export function RestView({ session, act }: { session: WorkoutSession; act: (action: SessionAction) => void }) {
  const [changing, setChanging] = useState(false);
  const now = useNow(session.rest?.pausedRemainingMs === null, 250);
  const phase = restPhase(session, now);
  useRestOverCue(phase);
  const next = nextUp(session);
  const last = lastLogged(session.exercises);
  const ready = phase === "ready";
  const paused = phase === "paused";
  return (
    <>
      {last ? (
        <View style={{ gap: space.xxs }}>
          <Text variant="section">{`${last.exercise.name} · set ${setNumber(last.exercise, last.set)} done`}</Text>
          <Text tone="muted">{describeSet(last.set, session.unit) ?? "Nothing entered"}</Text>
        </View>
      ) : null}
      <Heading level="hero">{ready ? "Ready." : "Recover."}</Heading>
      <Surface tone="inset">
        <Text variant="label" tone="muted" align="center">{ready ? "Start when you like" : paused ? "Rest paused" : "Rest remaining"}</Text>
        <DotTimer ms={Math.ceil(restRemainingMs(session, now) / 1000) * 1000} size={88} label="Rest remaining" dimmed={ready || paused} />
      </Surface>
      <ButtonRow>
        <Button label="+15 sec" accessibilityLabel="Add 15 seconds" variant="secondary" onPress={() => act({ type: "adjustRest", deltaSeconds: 15 })} fullWidth />
        {ready ? null : (
          <Button label={paused ? "Resume" : "Pause"} icon={paused ? "play-arrow" : "pause"} variant="secondary" onPress={() => act({ type: paused ? "resumeRest" : "pauseRest" })} fullWidth />
        )}
      </ButtonRow>
      {last ? (
        <View style={{ gap: space.sm }}>
          <Text variant="label" tone="muted">How did that set feel? Optional.</Text>
          <EffortPicker value={last.set.effort} onChange={(effort) => act({ type: "editSet", exercise: last.exercise.id, set: last.set.id, values: { effort } })} />
          <Button label="Change that set" icon="edit" variant="ghost" onPress={() => setChanging(true)} />
        </View>
      ) : null}
      {next ? (
        <Text variant="bodyStrong" align="center">{`Next: ${next.exercise.name} · set ${setNumber(next.exercise, next.set)} of ${next.exercise.sets.length}`}</Text>
      ) : null}
      <SetSheet exercise={changing ? (last?.exercise ?? null) : null} set={last?.set ?? null} unit={session.unit} act={act} onClose={() => setChanging(false)} />
    </>
  );
}
