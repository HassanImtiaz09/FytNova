import React from "react";
import { TextInput, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { UI } from "@/constants/ui-colors";
import { cut, font, size, space } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { CutBox } from "./cut-box";
import { within } from "./format";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";
import { NO_BROWSER_OUTLINE, useFieldFocus } from "./use-field-focus";
import { useTypedNumber, type TypedNumberProps } from "./use-typed-number";

export interface StepperProps extends TypedNumberProps {
  label: string;
  step?: number;
  /** Where the + button starts from when the box is empty. */
  startAt?: number;
  disabled?: boolean;
}

/** A number with − and + buttons that can also be typed. */
export function Stepper({ label, value, onChange, required, step = 1, min = 0, max = 9999, startAt, decimals = 0, disabled }: StepperProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const focus = useFieldFocus();
  const entry = useTypedNumber({ value, onChange, required, min, max, decimals });
  const nudge = (direction: 1 | -1) => {
    entry.finish();
    onChange(within(value === null ? (startAt ?? min) : value + direction * step, { min, max, decimals }));
  };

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
          value={entry.text}
          onChangeText={entry.type}
          onFocus={focus.onFocus}
          onBlur={() => {
            focus.onBlur();
            entry.finish();
          }}
          onSubmitEditing={entry.finish}
          editable={!disabled}
          keyboardType={decimals > 0 ? "decimal-pad" : "number-pad"}
          returnKeyType="done"
          selectTextOnFocus
          placeholder="Enter"
          placeholderTextColor={UI.textSecondary}
          accessibilityLabel={label}
          maxFontSizeMultiplier={1.5}
          style={{ ...NO_BROWSER_OUTLINE, flex: 1, minWidth: 0, minHeight: size.primaryButton, textAlign: "center", color: UI.text, fontFamily: font.bold, fontSize: entry.text ? 24 : 16, fontVariant: ["tabular-nums"], padding: 0 }}
        />
        {nudgeButton(1)}
      </CutBox>
    </View>
  );
}
