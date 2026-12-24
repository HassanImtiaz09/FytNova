import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { PressableScale, Text } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { size, space } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { CannotOpenStrip, ResumeStrip } from "./resume-strip";

export const TABS: { name: string; label: string; icon: keyof typeof MaterialIcons.glyphMap }[] = [
  { name: "index", label: "Home", icon: "home" },
  { name: "plans", label: "Train", icon: "fitness-center" },
  { name: "meals", label: "Fuel", icon: "restaurant" },
  { name: "progress", label: "Progress", icon: "bar-chart" },
  { name: "you", label: "You", icon: "person" },
];

/** Screens that belong to a tab without being one, so the bar still shows where you are. */
const PARENT: Record<string, string> = { profile: "you", scan: "progress" };

/** The five main destinations, with the open workout above them. */
export function TabBar({ state, navigation }: BottomTabBarProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index].name;

  return (
    <View style={{ backgroundColor: UI.canvas, paddingBottom: Math.max(insets.bottom, space.sm), borderTopWidth: 1, borderTopColor: UI.borderDecorative }}>
      <CannotOpenStrip />
      {/* Home already leads with the open workout. */}
      {current === "index" ? null : <ResumeStrip />}
      <View accessibilityRole="tablist" style={{ flexDirection: "row", minHeight: size.tabRail, width: "100%", maxWidth: size.readableWidth, alignSelf: "center" }}>
        {TABS.map((tab) => {
          const route = state.routes.find((r) => r.name === tab.name);
          if (!route) return null;
          const focused = current === tab.name;
          const selected = focused || PARENT[current] === tab.name;
          const color = selected ? UI.selected : UI.textSecondary;
          return (
            <PressableScale
              key={tab.name}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected }}
              onPress={() => {
                const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
              }}
              onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}
              style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.xxs }}
            >
              <MaterialIcons name={tab.icon} size={26} color={color} />
              <Text variant="caption" maxFontSizeMultiplier={1.4} numberOfLines={1} style={{ color }}>{tab.label}</Text>
              <View style={{ width: 28, height: 3, borderRadius: 1, transform: [{ skewX: "-24deg" }], backgroundColor: selected ? UI.selected : "transparent" }} />
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}
