import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, Easing } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { UI } from "@/constants/ui-colors";
import { motion, radius, withAlpha } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";

export interface ProgressBarProps {
  /** 0–1. Values outside are clamped. */
  progress: number;
  height?: number;
  colors?: [string, string];
  accessibilityLabel?: string;
}

/** Animated gradient bar (XP to next evolution, goal progress). */
export function ProgressBar({ progress, height = 10, colors, accessibilityLabel }: ProgressBarProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const value = useSharedValue(0);
  useEffect(() => {
    value.value = withTiming(clamped, { duration: motion.slow * 2, easing: Easing.out(Easing.cubic) });
  }, [clamped, value]);
  const fill = useAnimatedStyle(() => ({ width: `${value.value * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{ height, borderRadius: radius.pill, backgroundColor: withAlpha(UI.gold, 0.1), overflow: "hidden" }}
    >
      <Animated.View style={[{ height: "100%", borderRadius: radius.pill, overflow: "hidden" }, fill]}>
        <LinearGradient colors={colors ?? [UI.gold, UI.gold2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}
