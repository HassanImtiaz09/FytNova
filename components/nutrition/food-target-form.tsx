import React from "react";
import { View } from "react-native";
import { Chip, Notice, Stepper, Surface, Text } from "@/components/ds";
import { space } from "@/design/tokens";
import { ACTIVITIES, ADULT_AGE, LOWEST_TARGET, type BodyDetails, type FoodTarget, type Sex } from "@/lib/nutrition/food-target";

const SEXES: { key: Sex; label: string }[] = [
  { key: "female", label: "Female" },
  { key: "male", label: "Male" },
];

/** Asks for the few details the estimate needs. */
export function BodyDetailsForm({ value, onChange }: { value: BodyDetails; onChange: (details: BodyDetails) => void }) {
  const set = (change: Partial<BodyDetails>) => onChange({ ...value, ...change });
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
        <Stepper label="Weight (kg)" value={value.weightKg} onChange={(weightKg) => set({ weightKg })} min={35} max={300} step={1} decimals={1} startAt={70} />
        <Stepper label="Height (cm)" value={value.heightCm} onChange={(heightCm) => set({ heightCm })} min={120} max={230} startAt={170} />
        <Stepper label="Age" value={value.age} onChange={(age) => set({ age })} min={1} max={100} startAt={30} />
      </View>
      {value.age !== null && value.age >= 10 && value.age < ADULT_AGE ? <Notice tone="warning" title="This estimate is for adults only" body="You can still log what you eat without a target." /> : null}
      <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
        <Text variant="section">Sex</Text>
        <Text variant="label" tone="muted">The formula has two versions.</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {SEXES.map(({ key, label }) => (
            <Chip key={key} role="radio" label={label} selected={value.sex === key} onPress={() => set({ sex: key })} />
          ))}
        </View>
      </View>
      <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
        <Text variant="section">How active are you?</Text>
        <Text variant="label" tone="muted">{ACTIVITIES.find((a) => a.key === value.activity)?.detail}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {ACTIVITIES.map(({ key, label }) => (
            <Chip key={key} role="radio" label={label} selected={value.activity === key} onPress={() => set({ activity: key })} />
          ))}
        </View>
      </View>
    </View>
  );
}

const percent = (change: number) => `${Math.round(Math.abs(change) * 100)}% ${change < 0 ? "less" : "more"}`;

/** The estimate, how it was reached, and a way to change it. */
export function TargetSummary({ target, onChangeCalories }: { target: FoodTarget; onChangeCalories: (calories: number) => void }) {
  const steps = [
    `At rest you use about ${target.atRest.toLocaleString("en-GB")} kcal.`,
    `With your activity, about ${target.withActivity.toLocaleString("en-GB")}.`,
    target.change !== 0 ? `Your goal makes it ${percent(target.change)}.` : null,
  ].filter(Boolean);
  return (
    <Surface tone="accent">
      <View style={{ gap: space.md }}>
        <Stepper
          label="Calories a day"
          value={target.calories}
          onChange={(calories) => calories && onChangeCalories(calories)}
          required
          step={50}
          min={LOWEST_TARGET[target.details.sex ?? "female"]}
          max={6000}
        />
        <Text align="center">{`Protein ${target.protein} g · Carbs ${target.carbs} g · Fat ${target.fat} g`}</Text>
        {target.heldSteady ? (
          <Notice title="This keeps your weight steady" body="At your current weight we don't suggest eating less." />
        ) : null}
        <Text variant="label" tone="muted">{steps.join(" ")} It is an estimate, so change it if it does not suit you.</Text>
      </View>
    </Surface>
  );
}
