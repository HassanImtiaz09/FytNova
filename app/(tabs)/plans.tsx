/** Train: this week's plan, one day at a time, and the person's own workouts. */
import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Button, ButtonRow, Divider, IconButton, ListRow, Notice, Screen, SectionHeader, Surface, Text } from "@/components/ds";
import { ErrorBoundary } from "@/components/error-boundary";
import { LinkList, type LinkRow } from "@/components/navigation/link-list";
import { TabHeader } from "@/components/navigation/tab-header";
import { ExerciseRow } from "@/components/training/exercise-row";
import { MuscleMap } from "@/components/training/muscle-map";
import { SwapSheet } from "@/components/training/swap-sheet";
import { WeekProgress } from "@/components/training/week-progress";
import { WeekStrip } from "@/components/training/week-strip";
import { UI } from "@/constants/ui-colors";
import { space } from "@/design/tokens";
import { useAuth } from "@/hooks/use-auth";
import { musclesFor } from "@/lib/training/muscles";
import { describeTarget, estimateMinutes, normalizeSession, type PlannedSession } from "@/lib/training/plan-parser";
import { replaceExercise, type CustomWorkout, type WeekDay } from "@/lib/training/plan-store";
import { planStore } from "@/lib/training/runtime";
import { usePlan, useTraining } from "@/lib/training/training-provider";
import { useStartWorkout } from "@/lib/training/use-start-workout";
import { exportWorkoutPlanPdf } from "@/lib/workout-pdf";

const MORE: LinkRow[] = [
  { icon: "menu-book", title: "Exercise library", route: "/exercise-library" },
  { icon: "accessibility-new", title: "Exercises by muscle", route: "/browse-by-muscle" },
  { icon: "history", title: "Workout history", route: "/workout-history" },
  { icon: "edit-note", title: "Log a workout you did elsewhere", route: "/log-workout" },
  { icon: "chat-bubble-outline", title: "Ask the AI coach", route: "/ai-coach" },
];

interface Undo {
  title: string;
  run: () => Promise<void>;
}

const describe = (session: PlannedSession) => {
  const count = `${session.exercises.length} ${session.exercises.length === 1 ? "exercise" : "exercises"}`;
  return `About ${estimateMinutes(session.exercises)} min · ${count}`;
};

function TrainScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { ready, session: open } = useTraining();
  const { ready: planReady, building, plan, custom, view, week, todaySession, energyToday } = usePlan();
  const start = useStartWorkout();
  const [selected, setSelected] = useState<number | null>(null);
  const [swapping, setSwapping] = useState<number | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [failed, setFailed] = useState(false);

  if (!ready || !planReady) return <Screen><TabHeader title="Train." /></Screen>;

  const day = view.days[selected ?? view.today.weekday];
  const session = day.isToday && todaySession ? todaySession : day.session;
  const canStart = session !== null && !session.isRest && session.exercises.length > 0;

  const change = async (work: () => Promise<void>, offer: Undo | null) => {
    setFailed(false);
    try {
      await work();
      setUndo(offer);
    } catch {
      setFailed(true);
    }
  };
  const swap = (name: string) => {
    if (swapping === null || !session) return;
    const before = plan?.schedule.find((raw) => raw.day === day.name);
    const old = session.exercises[swapping].name;
    setSwapping(null);
    change(() => planStore.updateDay(day.name, (raw) => replaceExercise(raw, swapping, name)), before ? { title: `${name} replaces ${old}`, run: () => planStore.updateDay(day.name, () => before) } : null);
  };
  const removeOwn = (workout: CustomWorkout) =>
    change(() => planStore.removeCustom(workout.id), { title: `${normalizeSession(workout.day)?.title ?? "Workout"} removed`, run: () => planStore.addCustom(workout.day) });

  return (
    <Screen
      footer={
        <>
          {failed ? <Notice tone="warning" title="That change was not saved. Please try again." /> : null}
          {undo ? <Notice tone="success" title={undo.title} action={{ label: "Undo", onPress: () => change(undo.run, null) }} /> : null}
          {canStart && !open && plan ? <Button label={day.done ? "Do it again" : "Start workout"} variant={day.done ? "secondary" : "primary"} trailingIcon="chevron-right" onPress={() => start(session)} fullWidth /> : null}
        </>
      }
    >
      <TabHeader title="Train." />

      {plan ? (
        <>
          <WeekStrip days={view.days} selected={day.weekday} onSelect={(weekday) => { setSelected(weekday); setUndo(null); }} />
          <DaySession
            day={day}
            session={session}
            marked={week.marked[day.name] === true}
            adjusted={day.isToday && energyToday !== undefined && energyToday !== "normal"}
            onSwap={setSwapping}
            onMark={(done) => change(() => planStore.markDay(day.name, done), null)}
          />
          <WeekProgress week={view} />
          <ButtonRow>
            <Button label="Change plan" icon="tune" variant="secondary" onPress={() => router.push("/plan-setup" as never)} fullWidth />
            <Button
              label="Save as PDF"
              icon="picture-as-pdf"
              variant="secondary"
              onPress={() => exportWorkoutPlanPdf({ schedule: plan.schedule as never, insight: plan.insight ?? undefined }, user?.name ?? undefined)}
              fullWidth
            />
          </ButtonRow>
        </>
      ) : (
        <NoPlan building={building} />
      )}

      <SectionHeader title="Your own workouts" />
      <OwnWorkouts workouts={custom} onStart={(own) => start(own, { kind: "custom" })} onRemove={removeOwn} />

      <SectionHeader title="More" />
      <LinkList rows={MORE} />

      <SwapSheet exercise={swapping === null ? null : (session?.exercises[swapping] ?? null)} sessionTitle={session?.title ?? ""} onClose={() => setSwapping(null)} onSwap={swap} />
    </Screen>
  );
}

interface DaySessionProps {
  day: WeekDay;
  session: PlannedSession | null;
  /** Ticked off by hand, so it can be unticked. */
  marked: boolean;
  adjusted: boolean;
  onSwap: (index: number) => void;
  onMark: (done: boolean) => void;
}

function DaySession({ day, session, marked, adjusted, onSwap, onMark }: DaySessionProps) {
  const router = useRouter();
  const label = day.isToday ? "Today" : day.name;
  if (!session || session.isRest) {
    return (
      <Surface>
        <Text variant="eyebrow" tone="selected">{label}</Text>
        <Text variant="section">Rest day</Text>
        <Text tone="muted">Recovery is part of the plan. There is nothing to catch up on.</Text>
      </Surface>
    );
  }
  return (
    <>
      <View style={{ gap: space.xxs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Text variant="eyebrow" tone="selected">{label}</Text>
          {day.done ? <Done /> : null}
        </View>
        <Text variant="title" accessibilityRole="header">{session.title}</Text>
        <Text tone="muted">{describe(session)}</Text>
      </View>
      <MuscleMap muscles={musclesFor(session.exercises.map((ex) => ex.name))} />
      <Surface padding="md">
        {session.exercises.map((ex, i) => (
          <React.Fragment key={`${ex.exerciseId}-${i}`}>
            {i > 0 ? <Divider /> : null}
            <ExerciseRow
              name={ex.name}
              target={describeTarget(ex.setCount, ex.target)}
              detail={ex.notes}
              hint="Shows how to do it"
              onPress={() => router.push({ pathname: "/exercise-detail", params: { name: ex.name } } as never)}
              action={<IconButton icon="swap-horiz" label={`Swap ${ex.name}`} onPress={() => onSwap(i)} />}
            />
          </React.Fragment>
        ))}
      </Surface>
      <ButtonRow>
        {day.isToday && !day.done ? <Button label={adjusted ? "Adjusted to your energy" : "Adjust session"} icon="mood" variant="ghost" onPress={() => router.push("/energy-checkin" as never)} fullWidth /> : null}
        {marked ? (
          <Button label="Not done after all" icon="undo" variant="ghost" onPress={() => onMark(false)} fullWidth />
        ) : !day.done && (day.isToday || day.isPast) ? (
          <Button label="Mark as done" icon="check" variant="ghost" onPress={() => onMark(true)} fullWidth />
        ) : null}
      </ButtonRow>
    </>
  );
}

function Done() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
      <MaterialIcons name="check-circle" size={18} color={UI.success} />
      <Text variant="label" tone="success">Done</Text>
    </View>
  );
}

function NoPlan({ building }: { building: boolean }) {
  const router = useRouter();
  if (building) return <Notice title="Your plan is being written" body="It shows up here when it is ready. You can carry on using the app." />;
  return (
    <Surface>
      <Text variant="section">Build your week</Text>
      <Text tone="muted">Pick your days and where you train. It takes a few seconds and works without a connection.</Text>
      <View style={{ height: space.md }} />
      <Button label="Create my plan" trailingIcon="chevron-right" onPress={() => router.push("/plan-setup" as never)} fullWidth />
      <Button label="Do one exercise" icon="bolt" variant="ghost" onPress={() => router.push("/quick-exercise" as never)} fullWidth />
    </Surface>
  );
}

function OwnWorkouts({ workouts, onStart, onRemove }: { workouts: CustomWorkout[]; onStart: (session: PlannedSession) => void; onRemove: (workout: CustomWorkout) => void }) {
  const router = useRouter();
  const create = () => router.push("/create-workout" as never);
  const own = workouts.flatMap((workout) => {
    const session = normalizeSession(workout.day);
    return session && session.exercises.length > 0 ? [{ workout, session }] : [];
  });
  return (
    <>
      {own.length === 0 ? (
        <Text tone="muted">Put together a workout from any exercises you like.</Text>
      ) : (
        <Surface padding="md">
          {own.map(({ workout, session }, i) => (
            <React.Fragment key={workout.id}>
              {i > 0 ? <Divider /> : null}
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <ListRow icon="play-arrow" title={session.dayName} subtitle={describe(session)} onPress={() => onStart(session)} trailing={<View />} />
                </View>
                <IconButton icon="delete-outline" label={`Remove ${session.dayName}`} onPress={() => onRemove(workout)} />
              </View>
            </React.Fragment>
          ))}
        </Surface>
      )}
      <Button label="Create a workout" icon="add" variant="secondary" onPress={create} fullWidth />
    </>
  );
}

export default function Train() {
  return (
    <ErrorBoundary fallbackScreen="Train">
      <TrainScreen />
    </ErrorBoundary>
  );
}
