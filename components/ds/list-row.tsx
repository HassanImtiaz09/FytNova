import React from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { UI } from "@/constants/ui-colors";
import { radius, space, withAlpha } from "@/design/tokens";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";
import { useThemeScheme } from "@/lib/theme-provider";

export interface ListRowProps {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  accent?: string;
}

/** Tappable row with a tinted icon tile, title, subtitle and chevron. */
export function ListRow({ icon, title, subtitle, onPress, accent }: ListRowProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const tint = accent ?? UI.gold;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md }}
    >
      <View style={{ width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(tint, 0.12) }}>
        <MaterialIcons name={icon} size={20} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? <Text variant="caption" tone="muted">{subtitle}</Text> : null}
      </View>
      <MaterialIcons name="chevron-right" size={22} color={UI.muted} />
    </PressableScale>
  );
}
