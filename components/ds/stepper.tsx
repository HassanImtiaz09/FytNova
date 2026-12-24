import React, { useState } from "react";
import { TextInput, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { UI } from "@/constants/ui-colors";
import { cut, font, size, space } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { CutBox } from "./cut-box";
import { parseEntry } from "./format";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";
import { NO_BROWSER_OUTLINE, useFieldFocus } from "./use-field-focus";

export interface StepperProps {
  label: string;
  /** Null shows an empty box: nothing has been entered yet. */
  value: number | null;
  onChange: (value: number | null) => void;
  step?: number;
  min?: number;
  max?: number;
  /** Where the + button starts from when the box is empty. */
  startAt?: number;
  decimals?: number;
  disabled?: boolean;
}

/** A number with − and + buttons that can also be typed. */
export function Stepper({ label, value, onChange, step = 1, min = 0, max = 9999, startAt, decimals = 0, disabled }: StepperProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const focus = useFieldFocus();
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const factor = 10 ** decimals;

  const nudge = (direction: 1 | -1) => {
    const from = draft !== null ? parseEntry(draft, decimals) : value;
    const next = from === null ? (startAt ?? min) : from + direction * step;
    setDraft(null);
    onChange(clamp(Math.round(next * factor) / factor));
  };
  const commit = () => {
    if (draft === null) return;
    const typed = parseEntry(draft, decimals);
    setDraft(null);
    if (draft.trim() === "") onChange(null);
    else if (typed !== null) onChange(clamp(typed));
  };
  const shown = draft ?? (value === null ? "" : String(value));

  const nudgeButton = (direction: 1 | -1) => {
    const blocked = disabled || (value !== null && (direction === 1 ? value >= max : value <= min));
    return (
      <PressableScale
        onPress={() => nudge(direction)}
        disabled={blocked}
        accessibilityRole="button"
        accessibilityLabel={`${direction === 1 ? "Increase" : "Decrease"} ${label.toLowerCase()}`}
        style={{ width: size.target, height: size.primaryButton, alignItems: "center", justifyContent: "center", opacity: blocked ? 0.4 : 1 }}
      >
        <MaterialIcons name={direction === 1 ? "add" : "remove"} size={24} color={UI.text} />
      </PressableScale>
    );
  };

  return (
    <View style={{ flex: 1, minWidth: 144, gap: space.xs }}>
      <Text variant="label" tone="muted" align="center">{label}</Text>
      <CutBox cut={cut.chip} fill={UI.surface} {...focus.frame()} style={{ flexDirection: "row", alignItems: "center" }}>
        {nudgeButton(-1)}
        <TextInput
          value={shown}
          onChangeText={setDraft}
          onFocus={focus.onFocus}
          onBlur={() => {
            focus.onBlur();
            commit();
          }}
          onSubmitEditing={commit}
          editable={!disabled}
          keyboardType={decimals > 0 ? "decimal-pad" : "number-pad"}
          returnKeyType="done"
          selectTextOnFocus
          placeholder="Enter"
          placeholderTextColor={UI.textSecondary}
          accessibilityLabel={label}
          maxFontSizeMultiplier={1.5}
          style={{ ...NO_BROWSER_OUTLINE, flex: 1, minWidth: 0, minHeight: size.primaryButton, textAlign: "center", color: UI.text, fontFamily: font.bold, fontSize: shown ? 24 : 16, fontVariant: ["tabular-nums"], padding: 0 }}
        />
        {nudgeButton(1)}
      </CutBox>
    </View>
  );
}
