import React, { useEffect, useState } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { UI } from "@/constants/ui-colors";
import { useThemeScheme } from "@/lib/theme-provider";

const SIZES = { small: 20, large: 36 } as const;
const STEP_MS = 260;
const DOTS = [0, 1, 2];

export interface SpinnerProps {
  size?: keyof typeof SIZES | number;
  color?: string;
  /** Read aloud. Leave it empty inside something that says itself that it is busy. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Three dots that light up in turn while something loads. Made of plain views on
 * purpose: Android's own spinner is a suspect in two crashes on a real phone
 * (25 December 2026). It is not proven, so check before bringing it back.
 */
export function Spinner({ size = "small", color, label = "Loading", style }: SpinnerProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const still = useReducedMotion();
  const [lit, setLit] = useState(0);
  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => setLit((now) => (now + 1) % DOTS.length), STEP_MS);
    return () => clearInterval(timer);
  }, [still]);
  const side = typeof size === "number" ? size : SIZES[size];
  const dot = Math.max(2, Math.round(side / 5));
  return (
    <View
      accessible={label !== ""}
      accessibilityLabel={label || undefined}
      style={[{ alignItems: "center", justifyContent: "center" }, style]}
    >
      <View style={{ width: side, height: side, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        {DOTS.map((i) => (
          <View key={i} style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: color ?? UI.selected, opacity: still || i === lit ? 1 : 0.3 }} />
        ))}
      </View>
    </View>
  );
}
