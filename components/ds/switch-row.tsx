import React from "react";
import { Pressable, Switch, View } from "react-native";
import { UI } from "@/constants/ui-colors";
import { size, space } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { Text } from "./text";

export interface SwitchRowProps {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

/** Something that is on or off. The whole row can be tapped. */
export function SwitchRow({ title, subtitle, value, onChange }: SwitchRowProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      style={{ minHeight: size.primaryButton, flexDirection: "row", alignItems: "center", gap: space.md }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? <Text variant="label" tone="muted">{subtitle}</Text> : null}
      </View>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Switch value={value} trackColor={{ false: UI.borderControl, true: UI.selected }} thumbColor={UI.surface} ios_backgroundColor={UI.borderControl} />
      </View>
    </Pressable>
  );
}
