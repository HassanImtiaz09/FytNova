/**
 * The workout player. What it shows follows from the saved session, so closing
 * the app and coming back lands on the same set.
 */
import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Button, DotTimer, Empty, Header, Heading, IconButton, Notice, Screen, Sheet, Text } from "@/components/ds";
import { ScreenErrorBoundary } from "@/components/error-boundary";
import { loggedCount } from "@/components/training/player/describe";
import { ExerciseLogger, ExercisePreview, HowToSheet } from "@/components/training/player/exercise-view";
import { RestView } from "@/components/training/player/rest-view";
import { WorkoutSummary, type FinishedWorkout } from "@/components/training/player/summary";
import { speakExerciseCue, useScreenStaysOn } from "@/components/training/player/use-workout-cues";
import { WorkoutMenu } from "@/components/training/player/workout-menu";
import { findCatalogueExercise } from "@/lib/training/exercise-identity";
import {
  countAllSets,
  countLoggedSets,
  elapsedMs,
  isEverythingLogged,
  isForgotten,
  nextPlannedSet,
  nextUp,
  type SessionExercise,
  type WorkoutSession,
} from "@/lib/training/session";
import { useNow, useTraining } from "@/lib/training/training-provider";

type Ending = "finish" | "discard";

const minutes = (ms: number) => `${Math.round(ms / 60_000)} min`;

function WorkoutScreen() {
  const router = useRouter();
  const { ready, session, act, finish, discard, restoreDiscarded, saveFailed, awayMs, waiting, keepOpenWorkout, replaceOpenWorkout } = useTraining();
  const now = useNow(session !== null, 30_000);
  const [finished, setFinished] = useState<FinishedWorkout | null>(null);
  const [discarded, setDiscarded] = useState(false);
  const [ending, setEnding] = useState<Ending | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);
  useScreenStaysOn(session?.status === "active");

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/plans" as never));

  const end = async (how: Ending) => {
    setBusy(true);
    setProblem(false);
    try {
      if (how === "finish") setFinished(await finish());
      else {
        await discard();
        setDiscarded(true);
      }
      setEnding(null);
    } catch {
      setProblem(true);
    } finally {
      setBusy(false);
    }
  };
  const replace = async (how: Ending) => {
    setBusy(true);
    setProblem(false);
    try {
      await replaceOpenWorkout(how);
    } catch {
      setProblem(true);
    } finally {
      setBusy(false);
    }
  };

  if (finished) return <WorkoutSummary {...finished} />;
  if (!ready || busy) return <Screen header={<Header back onBack={leave} />}><Text tone="muted" align="center">{busy ? "Saving" : ""}</Text></Screen>;
  if (!session) {
    return (
      <Screen header={<Header back onBack={leave} />}>
        {discarded ? (
          <Empty icon="delete-outline" title="Workout discarded" body="Nothing was added to your history." action={{ label: "Bring it back", onPress: async () => setDiscarded(!(await restoreDiscarded())) }} />
        ) : (
          <Empty icon="fitness-center" title="No workout open" body="Pick today's session, or any other, in Train." action={{ label: "Go to Train", onPress: () => router.replace("/(tabs)/plans" as never) }} />
        )}
      </Screen>
    );
  }

  const couldNotSave = problem || saveFailed ? <Notice tone="warning" title="Your phone could not save this yet" body="Your workout is still here. Free up some space and try again." /> : null;
  const logged = countLoggedSets(session);
  const askToEnd = (how: Ending) => setEnding(how === "finish" && logged === 0 ? "discard" : how);

  return (
    <>
      {waiting ? (
        <Decision
          title="A workout is still open"
          body={`${session.title}: ${logged} of ${countAllSets(session)} sets logged. What should happen to it before you start ${waiting.title}?`}
          notice={couldNotSave}
          options={[
            { label: "Carry on with it", onPress: keepOpenWorkout },
            ...(logged > 0 ? [{ label: `Finish it, then start ${waiting.title}`, onPress: () => replace("finish") }] : []),
            { label: `Discard it, then start ${waiting.title}`, onPress: () => replace("discard"), destructive: true },
          ]}
          onBack={() => {
            keepOpenWorkout();
            leave();
          }}
        />
      ) : isForgotten(session, now) ? (
        <Decision
          title="Welcome back"
          body={`${session.title} was left open. ${logged} of ${countAllSets(session)} sets are logged. The time away won't count.`}
          notice={couldNotSave}
          options={[
            { label: "Carry on", onPress: () => act({ type: "resume" }) },
            ...(logged > 0 ? [{ label: "Finish it as it is", onPress: () => end("finish") }] : []),
            { label: "Discard it", onPress: () => askToEnd("discard"), destructive: true },
          ]}
          onBack={leave}
        />
      ) : session.status === "paused" ? (
        <Paused session={session} now={now} onResume={(countAway) => act({ type: "resume", countAway })} onFinish={() => askToEnd("finish")} onBack={leave} />
      ) : (
        <Running
          session={session}
          notice={
            couldNotSave ??
            (awayMs === null ? null : (
              <Notice
                title={`You were away for ${minutes(awayMs)}`}
                body="It counts as workout time."
                action={{ label: "Leave it out", onPress: () => act({ type: "leaveOut", ms: awayMs }) }}
              />
            ))
          }
          onEnd={askToEnd}
          onBack={leave}
        />
      )}
      <EndSheet session={session} ending={ending} notice={couldNotSave} onClose={() => setEnding(null)} onConfirm={end} />
    </>
  );
}

function Running({ session, notice, onEnd, onBack }: { session: WorkoutSession; notice: React.ReactNode; onEnd: (how: Ending) => void; onBack: () => void }) {
  const { act } = useTraining();
  /** Exercises whose first set was started in this visit. The rest are previewed first. */
  const [begun, setBegun] = useState<string[]>([]);
  const [menu, setMenu] = useState(false);
  const [howTo, setHowTo] = useState(false);
  const exercise = session.exercises[session.currentExercise];
  const next = nextPlannedSet(exercise);
  const previewing = next !== null && loggedCount(exercise) === 0 && !begun.includes(exercise.id) && session.timing?.exercise !== exercise.id;
  const allDone = isEverythingLogged(session);

  const beginExercise = (which: SessionExercise) => {
    setBegun((ids) => [...ids, which.id]);
    const known = findCatalogueExercise(which.name);
    speakExerciseCue(known?.cue).catch(() => {});
  };
  const goToNext = () => {
    const up = nextUp(session);
    if (up) act({ type: "goTo", exercise: up.exercise.id });
  };

  const main = session.rest
    ? { label: "Start next set", onPress: () => act({ type: "endRest" }) }
    : allDone
      ? { label: "Finish workout", onPress: () => onEnd("finish") }
      : previewing
        ? { label: "Start set", onPress: () => beginExercise(exercise) }
        : next
          ? { label: "Log set", onPress: () => act({ type: "logSet", exercise: exercise.id, set: next.id }) }
          : { label: "Next exercise", onPress: goToNext };

  return (
    <Screen
      header={
        <Header
          back
          backLabel="Leave the workout open and go back"
          onBack={onBack}
          title={session.title}
          right={<IconButton icon="more-vert" label="Workout options" onPress={() => setMenu(true)} />}
        />
      }
      footer={<Button label={main.label} trailingIcon="chevron-right" onPress={main.onPress} fullWidth />}
    >
      {notice}
      {session.rest ? (
        <RestView session={session} act={act} />
      ) : previewing ? (
        <ExercisePreview session={session} exercise={exercise} onHowTo={() => setHowTo(true)} />
      ) : (
        <>
          {allDone ? <Heading level="hero">{"That's everything."}</Heading> : null}
          <ExerciseLogger session={session} exercise={exercise} act={act} onHowTo={() => setHowTo(true)} />
        </>
      )}
      <HowToSheet exercise={exercise} visible={howTo} onClose={() => setHowTo(false)} />
      <WorkoutMenu
        visible={menu}
        onClose={() => setMenu(false)}
        session={session}
        exercise={exercise}
        act={act}
        onFinish={() => {
          setMenu(false);
          onEnd("finish");
        }}
        onDiscard={() => {
          setMenu(false);
          onEnd("discard");
        }}
      />
    </Screen>
  );
}

interface PausedProps {
  session: WorkoutSession;
  now: number;
  onResume: (countAway: boolean) => void;
  onFinish: () => void;
  onBack: () => void;
}

function Paused({ session, now, onResume, onFinish, onBack }: PausedProps) {
  const away = now - (session.pausedAt ?? now);
  return (
    <Screen
      header={<Header back onBack={onBack} title={session.title} />}
      footer={
        <>
          <Button label="Resume workout" trailingIcon="chevron-right" onPress={() => onResume(false)} fullWidth />
          {session.closed && away >= 60_000 ? <Button label={`Resume and count the ${minutes(away)} away`} variant="secondary" onPress={() => onResume(true)} fullWidth /> : null}
          <Button label="Finish workout" variant={session.closed ? "ghost" : "secondary"} onPress={onFinish} fullWidth />
        </>
      }
    >
      <Heading level="hero">Paused.</Heading>
      <Text tone="muted">{session.closed ? "The clock stopped when the app was closed." : "Take the time you need. The clock has stopped."}</Text>
      <DotTimer ms={elapsedMs(session, session.pausedAt ?? session.updatedAt)} size={88} label="Workout time" dimmed />
      <Text align="center">{`${countLoggedSets(session)} of ${countAllSets(session)} sets logged`}</Text>
    </Screen>
  );
}

interface Option {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

/** A question that has to be answered before the workout goes on. */
function Decision({ title, body, notice, options, onBack }: { title: string; body: string; notice: React.ReactNode; options: Option[]; onBack: () => void }) {
  return (
    <Screen header={<Header back onBack={onBack} />} title={title} subtitle={body}>
      {notice}
      <View style={{ gap: 12 }}>
        {options.map((option, i) => (
          <Button key={option.label} label={option.label} variant={i === 0 ? "primary" : option.destructive ? "ghost" : "secondary"} destructive={option.destructive} onPress={option.onPress} fullWidth />
        ))}
      </View>
    </Screen>
  );
}

function EndSheet({ session, ending, notice, onClose, onConfirm }: { session: WorkoutSession; ending: Ending | null; notice: React.ReactNode; onClose: () => void; onConfirm: (how: Ending) => void }) {
  if (!ending) return null;
  const logged = countLoggedSets(session);
  const open = countAllSets(session) - logged;
  const sets = (count: number) => `${count} ${count === 1 ? "set" : "sets"}`;
  const text =
    ending === "discard"
      ? { title: "Discard this workout?", body: logged === 0 ? "Nothing is logged yet, so there is nothing to save." : `The ${logged === 1 ? "set" : sets(logged)} you logged won't go into your history.`, confirm: "Discard workout" }
      : { title: "Finish this workout?", body: open === 0 ? `${sets(logged)} logged. Well done.` : `${sets(logged)} logged. ${sets(open)} not done will be left out.`, confirm: "Finish workout" };
  return (
    <Sheet visible onClose={onClose} title={text.title}>
      {notice}
      <Text>{text.body}</Text>
      <Button label={text.confirm} variant={ending === "discard" ? "secondary" : "primary"} destructive={ending === "discard"} onPress={() => onConfirm(ending)} fullWidth />
      <Button label="Keep going" variant="ghost" onPress={onClose} fullWidth />
    </Sheet>
  );
}

export default function ActiveWorkoutScreen() {
  return (
    <ScreenErrorBoundary screenName="active-workout">
      <WorkoutScreen />
    </ScreenErrorBoundary>
  );
}
