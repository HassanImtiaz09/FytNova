import React from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { ProgressBar, Text } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { space } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import type { WeekView } from "@/lib/training/plan-store";

/** "This week, 2 of 3 sessions". Nothing at all until there is something to count. */
export function WeekProgress({ week }: { week: WeekView }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  if (week.planned === 0 && week.finished === 0) return null;
  const count = week.planned > 0 ? `${week.finished} of ${week.planned} sessions` : `${week.finished} ${week.finished === 1 ? "session" : "sessions"}`;
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm }}>
        <MaterialIcons name="calendar-today" size={18} color={UI.selected} />
        <Text variant="eyebrow" style={{ flex: 1 }}>This week</Text>
        <Text variant="label">{count}</Text>
      </View>
      {week.planned > 0 ? <ProgressBar progress={week.finished / week.planned} height={10} accessibilityLabel={`This week: ${count}`} /> : null}
    </View>
  );
}
