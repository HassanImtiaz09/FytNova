import React from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { UI } from "@/constants/ui-colors";
import { cut, size, space, type } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { CutBox } from "./cut-box";
import { Text } from "./text";
import { NO_BROWSER_OUTLINE, useFieldFocus } from "./use-field-focus";

export interface TextFieldProps extends Omit<TextInputProps, "style" | "onChange" | "onChangeText" | "value"> {
  label: string;
  value: string;
  onChange: (text: string) => void;
  icon?: keyof typeof MaterialIcons.glyphMap;
  /** Leaves the label to screen readers, where the icon and placeholder already say it. */
  hideLabel?: boolean;
}

export function TextField({ label, value, onChange, icon, hideLabel, multiline, onFocus, onBlur, ...input }: TextFieldProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const focus = useFieldFocus();
  return (
    <View style={{ gap: space.xs }}>
      {hideLabel ? null : <Text variant="label" tone="muted">{label}</Text>}
      <CutBox cut={cut.chip} fill={UI.canvas} {...focus.frame()} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md }}>
        {icon ? <MaterialIcons name={icon} size={22} color={UI.textSecondary} /> : null}
        <TextInput
          {...input}
          multiline={multiline}
          value={value}
          onChangeText={onChange}
          placeholderTextColor={UI.textSecondary}
          accessibilityLabel={label}
          onFocus={(event) => {
            focus.onFocus();
            onFocus?.(event);
          }}
          onBlur={(event) => {
            focus.onBlur();
            onBlur?.(event);
          }}
          style={{ ...type.body, ...NO_BROWSER_OUTLINE, flex: 1, minHeight: multiline ? 120 : size.target, paddingVertical: space.sm, textAlignVertical: multiline ? "top" : "center", color: UI.text }}
        />
      </CutBox>
    </View>
  );
}
