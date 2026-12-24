import React from "react";
import { View } from "react-native";
import { ChoiceRow, type ChoiceRowProps } from "@/components/ds";
import { space } from "@/design/tokens";
import type { Energy } from "@/lib/training/plan-store";

export const ENERGY_LABELS: Record<Energy, string> = { low: "Low on energy", normal: "About normal", high: "Full of energy" };

const CHOICES: { key: Energy; effect: string; icon: ChoiceRowProps["icon"] }[] = [
  { key: "low", effect: "Three exercises, with a set less of each", icon: "battery-2-bar" },
  { key: "normal", effect: "Your session as planned", icon: "battery-4-bar" },
  { key: "high", effect: "One extra set of each exercise", icon: "battery-full" },
];

/** How the person feels today. `showEffect` adds what each answer does to the session. */
export function EnergyPicker({ value, onChange, showEffect }: { value: Energy | undefined; onChange: (energy: Energy) => void; showEffect?: boolean }) {
  return (
    <View accessibilityRole="radiogroup" style={{ gap: space.md }}>
      {CHOICES.map(({ key, effect, icon }) => (
        <ChoiceRow key={key} label={ENERGY_LABELS[key]} detail={showEffect ? effect : undefined} icon={icon} selected={value === key} onPress={() => onChange(key)} />
      ))}
    </View>
  );
}
