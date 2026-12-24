import React from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { CutBox, PressableScale, Text } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { cut, space, withAlpha } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import type { WeekDay } from "@/lib/training/plan-store";

function describe(day: WeekDay): string {
  const when = day.isToday ? `Today, ${day.name}` : day.name;
  if (!day.session || day.session.isRest) return `${when}. Rest day`;
  return `${when}. ${day.session.title}${day.done ? ". Done" : ""}`;
}

/** The week at a glance. Tap a day to see its session. */
export function WeekStrip({ days, selected, onSelect }: { days: WeekDay[]; selected: number; onSelect: (weekday: number) => void }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: "row", gap: space.xs }}>
      {days.map((day) => {
        const chosen = day.weekday === selected;
        const training = day.session !== null && !day.session.isRest;
        const ink = chosen ? UI.selected : UI.text;
        return (
          <PressableScale
            key={day.weekday}
            onPress={() => onSelect(day.weekday)}
            accessibilityRole="radio"
            accessibilityState={{ checked: chosen }}
            accessibilityLabel={describe(day)}
            style={{ flex: 1 }}
          >
            <CutBox
              cut={cut.chip}
              corners={["br"]}
              fill={chosen ? withAlpha(UI.selected, 0.12) : UI.surface}
              stroke={chosen ? UI.selected : day.isToday ? UI.borderControl : UI.borderDecorative}
              strokeWidth={chosen ? 2 : 1}
              style={{ alignItems: "center", justifyContent: "space-between", minHeight: 72, paddingVertical: space.sm }}
            >
              <Text variant="caption" maxFontSizeMultiplier={1.3} style={{ color: ink }}>{day.name.slice(0, 3)}</Text>
              <MaterialIcons
                name={day.done ? "check-circle" : training ? "fitness-center" : "remove"}
                size={20}
                color={day.done ? UI.success : training ? ink : UI.textSecondary}
              />
              <View style={{ width: 16, height: 3, backgroundColor: day.isToday ? UI.action : "transparent" }} />
            </CutBox>
          </PressableScale>
        );
      })}
    </View>
  );
}
