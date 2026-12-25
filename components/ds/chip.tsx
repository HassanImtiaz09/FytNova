import React from "react";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { UI } from "@/constants/ui-colors";
import { cut, size, space, withAlpha } from "@/design/tokens";
import { noted } from "@/lib/last-steps/last-steps";
import { useThemeScheme } from "@/lib/theme-provider";
import { CutBox } from "./cut-box";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  icon?: keyof typeof MaterialIcons.glyphMap;
  /** `radio` when only one of a group can be chosen. Otherwise it is read as a button that is selected or not. */
  role?: "radio" | "button";
}

/** A choice. Selection shows as an outline and a tick, never colour alone. */
export function Chip({ label, selected, onPress, disabled, icon, role = "button" }: ChipProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const ink = disabled ? UI.textSecondary : selected ? UI.selected : UI.text;
  return (
    <PressableScale
      onPress={noted("a choice", onPress)} // Which one can be private, such as an injury.
      disabled={disabled}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ [role === "radio" ? "checked" : "selected"]: !!selected, ...(disabled ? { disabled } : null) }}
      style={{ alignSelf: "flex-start", flexShrink: 1 }}
    >
      <CutBox
        cut={cut.chip}
        fill={selected ? withAlpha(UI.selected, 0.1) : UI.surface}
        stroke={selected ? UI.selected : UI.borderControl}
        strokeWidth={selected ? 1.75 : 1}
        style={{ minHeight: size.target, paddingHorizontal: space.lg, paddingVertical: space.xs, flexDirection: "row", alignItems: "center", gap: space.sm }}
      >
        {icon ? <MaterialIcons name={icon} size={18} color={ink} /> : null}
        <Text variant="button" style={{ color: ink, flexShrink: 1 }}>{label}</Text>
        {selected ? <MaterialIcons name="check" size={18} color={ink} /> : null}
      </CutBox>
    </PressableScale>
  );
}
