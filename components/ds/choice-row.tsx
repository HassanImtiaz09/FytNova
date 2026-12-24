import React from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { UI } from "@/constants/ui-colors";
import { cut, space, withAlpha } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { CutBox } from "./cut-box";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";

export interface ChoiceRowProps {
  label: string;
  detail?: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  selected: boolean;
  onPress: () => void;
}

/** One of a few answers, full width. Put the rows in a View with the `radiogroup` role. */
export function ChoiceRow({ label, detail, icon, selected, onPress }: ChoiceRowProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const ink = selected ? UI.selected : UI.text;
  return (
    <PressableScale onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={[label, detail].filter(Boolean).join(". ")}>
      <CutBox
        cut={cut.control}
        fill={selected ? withAlpha(UI.selected, 0.1) : UI.surface}
        stroke={selected ? UI.selected : UI.borderControl}
        strokeWidth={selected ? 2 : 1}
        style={{ flexDirection: "row", alignItems: "center", gap: space.lg, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 72 }}
      >
        <MaterialIcons name={icon} size={28} color={ink} />
        <View style={{ flex: 1 }}>
          <Text variant="section" style={{ color: ink }}>{label}</Text>
          {detail ? <Text variant="label" tone="muted">{detail}</Text> : null}
        </View>
        {/* The space is always there, so choosing an answer never moves the text. */}
        <View style={{ width: 24 }}>{selected ? <MaterialIcons name="check" size={24} color={ink} /> : null}</View>
      </CutBox>
    </PressableScale>
  );
}
