import React from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { IconTile, PressableScale, Text } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { size, space } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { musclesFor } from "@/lib/training/muscles";
import { MuscleThumb } from "./muscle-map";

export interface ExerciseRowProps {
  name: string;
  /** "3 × 10" */
  target: string;
  detail?: string | null;
  onPress: () => void;
  hint?: string;
  /** A button of its own at the right, such as swap. */
  action?: React.ReactNode;
}

export function ExerciseRow({ name, target, detail, onPress, hint, action }: ExerciseRowProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const muscles = musclesFor([name]);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
      <PressableScale
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={[name, target, detail].filter(Boolean).join(". ")}
        accessibilityHint={hint}
        style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: space.md, minHeight: size.primaryButton, paddingVertical: space.sm }}
      >
        {muscles.primary.length > 0 ? <MuscleThumb muscles={muscles} /> : <IconTile icon="fitness-center" size={52} />}
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{name}</Text>
          <Text variant="label" tone="muted">{[target, detail].filter(Boolean).join(" · ")}</Text>
        </View>
        {action ? null : <MaterialIcons name="chevron-right" size={24} color={UI.textSecondary} />}
      </PressableScale>
      {action}
    </View>
  );
}
