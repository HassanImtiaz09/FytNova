/** Put together a workout: pick the exercises, then the sets, reps and rest. */
import React, { useEffect, useMemo, useState } from "react";
import { BackHandler, View } from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Button, Chip, Divider, Empty, Header, IconButton, Notice, PressableScale, Screen, Stepper, Surface, Text, TextField } from "@/components/ds";
import { MuscleMap } from "@/components/training/muscle-map";
import { UI } from "@/constants/ui-colors";
import { size, space } from "@/design/tokens";
import { getAllExercises, getCategories, searchExercises, type ExerciseInfo } from "@/lib/exercise-data";
import { useThemeScheme } from "@/lib/theme-provider";
import { addExercise, toWorkoutDay, type BuiltExercise } from "@/lib/training/build-workout";
import { listMuscles, musclesFor } from "@/lib/training/muscles";
import { estimateMinutes, normalizeSession } from "@/lib/training/plan-parser";
import { planStore } from "@/lib/training/runtime";
import { useStartWorkout } from "@/lib/training/use-start-workout";

type Step = "pick" | "sets" | "saved";

const count = (n: number) => `${n} ${n === 1 ? "exercise" : "exercises"}`;

export default function CreateWorkoutScreen() {
  const router = useRouter();
  const start = useStartWorkout();
  const [step, setStep] = useState<Step>("pick");
  const [picked, setPicked] = useState<BuiltExercise[]>([]);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (step !== "sets") return;
    const { remove } = BackHandler.addEventListener("hardwareBackPress", () => {
      setStep("pick");
      return true;
    });
    return remove;
  }, [step]);

  const toggle = (name: string) => setPicked((now) => (now.some((ex) => ex.name === name) ? now.filter((ex) => ex.name !== name) : [...now, addExercise(name)]));
  const change = (name: string, patch: Partial<BuiltExercise>) => setPicked((now) => now.map((ex) => (ex.name === name ? { ...ex, ...patch } : ex)));

  const day = toWorkoutDay(title, picked);
  const session = normalizeSession(day);
  const save = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await planStore.addCustom(day);
      setStep("saved");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  if (step === "saved" && session) {
    return (
      <Screen
        header={<Header back backIcon="close" backLabel="Close" />}
        title="Saved."
        footer={
          <>
            <Button label="Start it now" trailingIcon="chevron-right" onPress={() => start(session, { kind: "custom", replace: true })} fullWidth />
            <Button label="Go to Train" variant="secondary" onPress={() => router.replace("/(tabs)/plans" as never)} fullWidth />
          </>
        }
      >
        <Notice tone="success" title={session.title} body="You will find it in Train, under Your own workouts." />
        <MuscleMap muscles={musclesFor(picked.map((ex) => ex.name))} />
      </Screen>
    );
  }

  if (step === "sets") {
    return (
      <Screen
        key="sets"
        header={<Header back onBack={() => setStep("pick")} />}
        title="Sets and rest."
        subtitle={`${count(picked.length)}, about ${estimateMinutes(session?.exercises ?? [])} minutes`}
        footer={<Button label="Save workout" onPress={save} loading={busy} disabled={picked.length === 0} fullWidth />}
      >
        {failed ? <Notice tone="warning" title="Not saved" body="Your phone could not save this. Please try again." /> : null}
        <TextField label="Name" value={title} onChange={setTitle} placeholder="My workout" maxLength={60} returnKeyType="done" />
        {picked.map((ex) => (
          <Surface key={ex.name}>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text variant="section" style={{ flex: 1 }}>{ex.name}</Text>
              <IconButton icon="delete-outline" label={`Remove ${ex.name}`} onPress={() => toggle(ex.name)} />
            </View>
            {ex.notes ? <Text variant="label" tone="muted">{ex.notes}</Text> : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
              <Field><Stepper label="Sets" value={ex.sets} min={1} max={10} required onChange={(sets) => sets && change(ex.name, { sets })} /></Field>
              <Field>
                {ex.timed ? (
                  <Stepper label="Seconds" value={ex.amount} min={5} max={3600} step={5} required onChange={(amount) => amount && change(ex.name, { amount })} />
                ) : (
                  <Stepper label="Reps" value={ex.amount} min={1} max={100} required onChange={(amount) => amount && change(ex.name, { amount })} />
                )}
              </Field>
              <Field><Stepper label="Rest in seconds" value={ex.restSeconds} min={15} max={600} step={15} required onChange={(restSeconds) => restSeconds && change(ex.name, { restSeconds })} /></Field>
            </View>
          </Surface>
        ))}
        {picked.length === 0 ? <Empty icon="fitness-center" title="Nothing chosen" body="Go back and pick at least one exercise." /> : null}
      </Screen>
    );
  }

  return (
    <Screen
      key="pick"
      header={<Header back />}
      title="Create a workout."
      subtitle="Pick the exercises you want, in the order you will do them."
      footer={<Button label={picked.length > 0 ? `Continue with ${picked.length}` : "Pick an exercise"} trailingIcon="chevron-right" onPress={() => setStep("sets")} disabled={picked.length === 0} fullWidth />}
    >
      <Picker chosen={picked.map((ex) => ex.name)} onToggle={toggle} />
    </Screen>
  );
}

const Field = ({ children }: { children: React.ReactNode }) => <View style={{ flexGrow: 1, flexBasis: 150 }}>{children}</View>;

type Category = ExerciseInfo["category"];
const CATEGORIES = getCategories();
const categoryName = (category: Category) => `${category[0].toUpperCase()}${category.slice(1)}`;

function Picker({ chosen, onToggle }: { chosen: string[]; onToggle: (name: string) => void }) {
  const [text, setText] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const found = useMemo(() => {
    const all = text.trim() ? searchExercises(text) : getAllExercises();
    return category ? all.filter((ex) => ex.category === category) : all;
  }, [text, category]);
  return (
    <>
      <TextField label="Search exercises" hideLabel icon="search" placeholder="Name, muscle or equipment" value={text} onChange={setText} autoCorrect={false} returnKeyType="done" />
      <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Chip role="radio" label="All" selected={category === null} onPress={() => setCategory(null)} />
        {CATEGORIES.map((key) => (
          <Chip key={key} role="radio" label={categoryName(key)} selected={category === key} onPress={() => setCategory(key)} />
        ))}
      </View>
      {found.length > 0 ? (
        <Surface padding="md">
          {found.map((ex, i) => (
            <React.Fragment key={ex.key}>
              {i > 0 ? <Divider /> : null}
              <PickRow exercise={ex} place={chosen.indexOf(ex.name) + 1} onPress={() => onToggle(ex.name)} />
            </React.Fragment>
          ))}
        </Surface>
      ) : (
        <Empty icon="search" title="Nothing by that name" body="Try a muscle, such as chest, or what you have, such as dumbbells." />
      )}
    </>
  );
}

/** `place` is where it comes in the workout, or 0 when it is not in it. */
function PickRow({ exercise, place, onPress }: { exercise: ExerciseInfo; place: number; onPress: () => void }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const detail = `${listMuscles(exercise.primaryMuscles)} · ${exercise.equipment}`;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: place > 0 }}
      accessibilityLabel={`${exercise.name}. ${detail}${place > 0 ? `. Number ${place}` : ""}`}
      style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: size.primaryButton, paddingVertical: space.sm }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" tone={place > 0 ? "selected" : undefined}>{exercise.name}</Text>
        <Text variant="label" tone="muted">{detail}</Text>
      </View>
      {place > 0 ? <Text variant="bodyStrong" tone="selected">{place}</Text> : null}
      <MaterialIcons name={place > 0 ? "check-box" : "check-box-outline-blank"} size={26} color={place > 0 ? UI.selected : UI.textSecondary} />
    </PressableScale>
  );
}
