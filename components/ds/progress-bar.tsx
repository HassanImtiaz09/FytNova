import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { UI } from "@/constants/ui-colors";
import { radius } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";

export interface ProgressBarProps {
  /** 0–1. Values outside are clamped. */
  progress: number;
  height?: number;
  color?: string;
  accessibilityLabel?: string;
}

const clamp = (value: number) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));

/** Progress along a track. */
export function ProgressBar({ progress, height = 8, color, accessibilityLabel }: ProgressBarProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const filled = clamp(progress);
  const still = useReducedMotion();
  const value = useSharedValue(filled);
  useEffect(() => {
    value.value = still ? filled : withTiming(filled, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [filled, still, value]);
  const fill = useAnimatedStyle(() => ({ width: `${value.value * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(filled * 100) }}
      style={{ height, borderRadius: radius.pill, backgroundColor: UI.track, overflow: "hidden" }}
    >
      <Animated.View style={[{ height: "100%", borderRadius: radius.pill, backgroundColor: color ?? UI.selected }, fill]} />
    </View>
  );
}

export type SegmentState = "done" | "skipped" | "open";

/** Slanted segments, one per step, each showing its own state. */
export function SegmentBar({ segments, current, accessibilityLabel }: { segments: SegmentState[]; current?: number; accessibilityLabel?: string }) {
  "use no memo";
  useThemeScheme();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: segments.length, now: segments.filter((state) => state === "done").length }}
      style={{ flexDirection: "row", gap: 4, paddingHorizontal: 3 }}
    >
      {segments.map((state, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 8,
            borderRadius: 2,
            transform: [{ skewX: "-30deg" }],
            backgroundColor: state === "done" ? UI.selected : state === "skipped" ? "transparent" : UI.track,
            borderWidth: i === current || state === "skipped" ? 1.5 : 0,
            borderColor: i === current ? UI.selected : UI.borderControl,
          }}
        />
      ))}
    </View>
  );
}
