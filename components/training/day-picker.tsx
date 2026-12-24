import React from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { CutBox, PressableScale, Text } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { cut, space, withAlpha } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { WEEKDAYS } from "@/lib/training/plan-store";
import { toggleDay } from "@/lib/training/starter-plans";

/** Which days of the week to train. 0 is Monday. */
export function DayPicker({ value, onChange }: { value: number[]; onChange: (weekdays: number[]) => void }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  return (
    <View style={{ width: "100%", flexDirection: "row", gap: space.xs }}>
      {WEEKDAYS.map((name, day) => {
        const chosen = value.includes(day);
        return (
          <PressableScale
            key={name}
            onPress={() => onChange(toggleDay(value, day))}
            accessibilityRole="checkbox"
            accessibilityLabel={name}
            accessibilityState={{ checked: chosen }}
            style={{ flex: 1 }}
          >
            <CutBox
              cut={cut.chip}
              corners={["br"]}
              fill={chosen ? withAlpha(UI.selected, 0.12) : UI.surface}
              stroke={chosen ? UI.selected : UI.borderControl}
              strokeWidth={chosen ? 2 : 1}
              style={{ alignItems: "center", justifyContent: "center", gap: space.xs, minHeight: 64, paddingVertical: space.sm }}
            >
              <Text variant="caption" maxFontSizeMultiplier={1.3} style={{ color: chosen ? UI.selected : UI.text }}>{name.slice(0, 3)}</Text>
              <MaterialIcons name={chosen ? "check" : "add"} size={20} color={chosen ? UI.selected : UI.textSecondary} />
            </CutBox>
          </PressableScale>
        );
      })}
    </View>
  );
}
