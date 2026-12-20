import React from "react";
import { ActivityIndicator, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { LinearGradient } from "expo-linear-gradient";
import { UI } from "@/constants/ui-colors";
import { radius, space, withAlpha } from "@/design/tokens";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";
import { useThemeScheme } from "@/lib/theme-provider";

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: "primary" | "secondary" | "ghost";
  icon?: keyof typeof MaterialIcons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
}

/** Primary (gold gradient), secondary (outlined) or ghost (text) button. */
export function Button({ label, onPress, variant = "primary", icon, loading, disabled, fullWidth, accessibilityHint }: ButtonProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const isPrimary = variant === "primary";
  const fg = isPrimary ? "#14100A" : UI.gold;
  const content = (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, paddingVertical: 14, paddingHorizontal: space.xl }}>
      {loading ? <ActivityIndicator color={fg} /> : icon ? <MaterialIcons name={icon} size={18} color={fg} /> : null}
      <Text variant="bodyStrong" style={{ color: fg }}>{label}</Text>
    </View>
  );
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={{
        alignSelf: fullWidth ? "stretch" : "flex-start",
        borderRadius: radius.pill,
        overflow: "hidden",
        opacity: disabled ? 0.45 : 1,
        borderWidth: variant === "secondary" ? 1 : 0,
        borderColor: withAlpha(UI.gold, 0.4),
        backgroundColor: variant === "secondary" ? withAlpha(UI.gold, 0.06) : "transparent",
      }}
    >
      {isPrimary ? (
        <LinearGradient colors={[UI.gold2, UI.gold]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          {content}
        </LinearGradient>
      ) : (
        content
      )}
    </PressableScale>
  );
}
