import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { size, space, withAlpha } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import type { WeekTotal } from "@/lib/training/progress";

const HEIGHT = 120;

const dayAndMonth = (localDate: string) => {
  const [year, month, day] = localDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

const describe = ({ workouts, minutes }: WeekTotal) => {
  const count = `${workouts} ${workouts === 1 ? "workout" : "workouts"}`;
  return minutes > 0 ? `${count} · ${minutes} min` : count;
};

/** Workouts per week. Tapping a week shows its numbers above the bars. */
export function WeeksChart({ weeks }: { weeks: WeekTotal[] }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const last = weeks.length - 1;
  const [picked, setPicked] = useState(last);
  const name = (i: number) => (i === last ? "This week" : `Week of ${dayAndMonth(weeks[i].start)}`);
  const most = Math.max(...weeks.map((week) => week.workouts), 1);
  return (
    <View style={{ gap: space.md }}>
      <View>
        <Text variant="label" tone="muted">{name(picked)}</Text>
        <Text variant="section">{describe(weeks[picked])}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 2 }}>
        {weeks.map((week, i) => {
          const selected = i === picked;
          return (
            <Pressable
              key={week.start}
              onPress={() => setPicked(i)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${name(i)}: ${describe(week)}`}
              style={{ flex: 1, minHeight: size.target, alignItems: "center", gap: space.xs }}
            >
              <View style={{ height: HEIGHT, width: "100%", alignItems: "center", justifyContent: "flex-end", borderBottomWidth: 1, borderBottomColor: UI.borderDecorative }}>
                <View
                  style={{
                    width: 20,
                    height: (week.workouts / most) * HEIGHT,
                    borderTopLeftRadius: 4,
                    borderTopRightRadius: 4,
                    backgroundColor: selected ? UI.selected : withAlpha(UI.selected, 0.65),
                  }}
                />
              </View>
              {/* Every second week, so that the dates don't run into each other. */}
              {(last - i) % 2 === 0 ? (
                <View style={{ width: 64 }}>
                  <Text variant="caption" tone={selected ? "default" : "muted"} align="center" numberOfLines={1} maxFontSizeMultiplier={1.2}>
                    {i === last ? "Now" : dayAndMonth(week.start)}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
