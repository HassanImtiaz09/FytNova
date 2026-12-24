/**
 * DEV-01, the component atlas: every shared part in its states, to check by
 * eye at several widths and text sizes. All numbers and names are samples.
 */
import React, { useState } from "react";
import { View } from "react-native";
import {
  Button, ButtonRow, Chip, ChoiceRow, Divider, DotTimer, Empty, Header, Heading, IconButton, ListRow, Notice, ProgressBar, Screen, SectionHeader,
  SegmentBar, Sheet, Star, Stepper, Surface, SwitchRow, Text, TextField, Wordmark,
} from "@/components/ds";
import { CharacterStage } from "@/components/character/character-stage";
import type { Moment } from "@/components/character/scene";
import { TrendChart } from "@/components/progress/trend-chart";
import { WeeksChart } from "@/components/training/weeks-chart";
import { UI } from "@/constants/ui-colors";
import { contrast } from "@/design/contrast";
import { radius, space, type, type TypeVariant } from "@/design/tokens";
import { useThemeContext } from "@/lib/theme-provider";

const LONG = "A longer label, as it could be in German or with large text";
const DAY = 86_400_000;
const MOMENTS: Moment[] = ["morning", "training", "fuel", "recovery"];
const nothing = () => {};

/** Text colour, what it stands on, and what it is for. */
const pairs = () => [
  [UI.text, UI.canvas, "Text"],
  [UI.textSecondary, UI.canvas, "Quiet text"],
  [UI.textSecondary, UI.surface, "Quiet text on a card"],
  [UI.onAction, UI.action, "Main button"],
  [UI.onSecondaryAction, UI.secondaryAction, "Second button"],
  [UI.selected, UI.surface, "Selected"],
  [UI.onSelected, UI.selected, "On selected"],
  [UI.achievement, UI.surface, "Earned"],
  [UI.success, UI.surface, "Done"],
  [UI.warning, UI.surface, "Warning"],
  [UI.danger, UI.surface, "Removes something"],
];

function Colours() {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  const { themePreference, setThemePreference } = useThemeContext();
  return (
    <>
      <SectionHeader title="Colours" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {(["system", "light", "dark"] as const).map((theme) => (
          <Chip key={theme} role="radio" label={theme} selected={themePreference === theme} onPress={() => setThemePreference(theme)} />
        ))}
      </View>
      <View style={{ gap: space.xs }}>
        {pairs().map(([ink, ground, name]) => {
          const ratio = contrast(ink, ground);
          return (
            <View key={name} style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md, padding: space.md, borderRadius: radius.sm, borderWidth: 1, borderColor: UI.borderDecorative, backgroundColor: ground }}>
              <Text variant="bodyStrong" style={{ color: ink, flex: 1 }}>{name}</Text>
              <Text variant="bodyStrong" style={{ color: ink }}>{`${ratio.toFixed(1)}${ratio < 4.5 ? " too low" : ""}`}</Text>
            </View>
          );
        })}
      </View>
    </>
  );
}

function Words() {
  return (
    <>
      <SectionHeader title="Text" />
      {(Object.keys(type) as TypeVariant[]).map((variant) => (
        <View key={variant}>
          <Text variant="caption" tone="muted">{`${variant} ${type[variant].fontSize}`}</Text>
          <Text variant={variant}>{/etric/.test(variant) ? "12,450" : "Ready when you are"}</Text>
        </View>
      ))}
      <Heading level="hero">Hero heading.</Heading>
      <Heading level="title">Title heading.</Heading>
      <Heading level="group">Group heading</Heading>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
        <Wordmark />
        <Star />
      </View>
    </>
  );
}

function Buttons() {
  return (
    <>
      <SectionHeader title="Buttons" />
      {(["primary", "cobalt", "secondary", "ghost"] as const).map((variant) => (
        <View key={variant} style={{ gap: space.sm }}>
          <Text variant="caption" tone="muted">{variant}</Text>
          <Button label="Start workout" variant={variant} icon="play-arrow" onPress={nothing} fullWidth />
          <ButtonRow>
            <Button label="Busy" variant={variant} loading fullWidth />
            <Button label="Off" variant={variant} disabled fullWidth />
          </ButtonRow>
        </View>
      ))}
      <Button label="Saved" confirmed onPress={nothing} fullWidth />
      <Button label={LONG} onPress={nothing} fullWidth />
      <Button label="Delete" variant="secondary" destructive onPress={nothing} fullWidth />
      <Button label="Delete" variant="ghost" destructive onPress={nothing} />
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <IconButton icon="search" label="Search" onPress={nothing} />
        <IconButton icon="star" label="Selected icon" tone="selected" onPress={nothing} />
        <IconButton icon="search" label="Icon that is off" disabled />
      </View>
    </>
  );
}

function Inputs() {
  const [goal, setGoal] = useState("Get stronger");
  const [weight, setWeight] = useState<number | null>(60);
  const [reps, setReps] = useState<number | null>(null);
  const [on, setOn] = useState(true);
  const [text, setText] = useState("");
  return (
    <>
      <SectionHeader title="Choices and fields" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {["Get stronger", "Move more", LONG].map((label) => (
          <Chip key={label} role="radio" label={label} selected={goal === label} onPress={() => setGoal(label)} />
        ))}
        <Chip label="Off" disabled />
      </View>
      <ChoiceRow label="At home" detail="With what you have" icon="home" selected={goal !== "Move more"} onPress={() => setGoal("Get stronger")} />
      <ChoiceRow label="At a gym" detail={LONG} icon="fitness-center" selected={goal === "Move more"} onPress={() => setGoal("Move more")} />
      <Stepper label="Weight" value={weight} onChange={setWeight} step={2.5} decimals={1} />
      <Stepper label="Reps, still empty" value={reps} onChange={setReps} startAt={8} />
      <Stepper label="Off" value={10} onChange={nothing} disabled />
      <TextField label="Name" value={text} onChange={setText} placeholder="Nova" />
      <TextField label="Search" icon="search" value={text} onChange={setText} />
      <TextField label="Note" value={text} onChange={setText} multiline />
      <Surface padding="md">
        <SwitchRow title="Training days" subtitle={LONG} value={on} onChange={setOn} />
      </Surface>
    </>
  );
}

function Messages() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SectionHeader title="Messages" />
      <Notice title="Something to know" body={LONG} />
      <Notice tone="success" title="Saved" />
      <Notice tone="warning" title="No connection" body="Everything is kept on this phone." action={{ label: "Try again", onPress: nothing }} />
      <Notice tone="danger" title="Not saved" body="Please try again." />
      <Notice tone="earned" title="First week done" body="Only for something that was really earned." />
      <Surface>
        <Empty icon="fitness-center" title="Nothing here yet" body="Says what will appear, and how to start." action={{ label: "Start", onPress: nothing }} />
      </Surface>
      <Button label="Open a sheet" variant="secondary" onPress={() => setOpen(true)} fullWidth />
      <Sheet visible={open} onClose={() => setOpen(false)} title="A question?">
        <Text tone="muted">{LONG}</Text>
        <Button label="Yes" onPress={() => setOpen(false)} fullWidth />
        <Button label="No" variant="ghost" onPress={() => setOpen(false)} fullWidth />
      </Sheet>
    </>
  );
}

function Lists() {
  return (
    <>
      <SectionHeader title="Cards and lists" />
      {(["raised", "inset", "accent", "earned"] as const).map((tone) => (
        <Surface key={tone} tone={tone}>
          <Text variant="bodyStrong">{tone}</Text>
        </Surface>
      ))}
      <Surface padding="md">
        <ListRow icon="fitness-center" title="Bench press" subtitle="Last time 60 kg" value="3 × 10" onPress={nothing} />
        <Divider />
        <ListRow title={LONG} subtitle={LONG} value="Off" disabled onPress={nothing} />
        <Divider />
        <ListRow icon="info" title="Only to read" value="42 min" />
      </Surface>
    </>
  );
}

function Progress() {
  const [now] = useState(() => Date.now());
  const readings = [80.4, 80.1, 79.6, 79.9, 79.2].map((value, i) => ({ at: now - (4 - i) * 9 * DAY, value }));
  const weeks = [2, 3, 0, 4, 3, 3, 1, 2].map((workouts, i) => ({ start: new Date(now - (7 - i) * 7 * DAY).toISOString().slice(0, 10), workouts, minutes: workouts * 40 }));
  return (
    <>
      <SectionHeader title="Progress and time" />
      <ProgressBar progress={0} accessibilityLabel="Nothing done" />
      <ProgressBar progress={0.45} accessibilityLabel="45 percent done" />
      <ProgressBar progress={1} accessibilityLabel="All done" />
      <SegmentBar segments={["done", "done", "skipped", "open", "open"]} current={3} accessibilityLabel="Exercise 4 of 5" />
      <DotTimer ms={84_000} label="Rest remaining" />
      <DotTimer ms={3_725_000} label="Paused at" size={40} dimmed />
      <Surface>
        <WeeksChart weeks={weeks} />
      </Surface>
      <Surface>
        <TrendChart title="Sample" unit="kg" readings={readings} />
      </Surface>
    </>
  );
}

export default function AtlasScreen() {
  return (
    <Screen header={<Header back />} title="Component atlas." subtitle="Samples only. The released app can't open this page.">
      <Colours />
      <Words />
      <Buttons />
      <Inputs />
      <Messages />
      <Lists />
      <Progress />
      <SectionHeader title="Character scenes" />
      {MOMENTS.map((moment) => (
        <View key={moment} style={{ gap: space.xs }}>
          <Text variant="caption" tone="muted">{moment}</Text>
          <CharacterStage moment={moment} height={220} />
        </View>
      ))}
    </Screen>
  );
}
