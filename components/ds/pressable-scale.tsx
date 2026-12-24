import React, { useState } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { UI } from "@/constants/ui-colors";
import { motion, radius } from "@/design/tokens";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, "style"> {
  style?: StyleProp<ViewStyle>;
  /** Light haptic tick on press (default true). */
  haptic?: boolean;
  scaleTo?: number;
}

/** A pressable that dips slightly, ticks a haptic, and shows keyboard focus. */
export function PressableScale({ style, haptic = true, scaleTo = motion.pressScale, onPressIn, onPressOut, onFocus, onBlur, ...rest }: PressableScaleProps) {
  "use no memo"; // the focus ring reads the mutable palette
  const scale = useSharedValue(1);
  const still = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        if (!still) scale.value = withSpring(scaleTo, motion.spring);
        if (haptic && process.env.EXPO_OS !== "web") Haptics.selectionAsync().catch(() => {});
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!still) scale.value = withSpring(1, motion.spring);
        setFocused(false); // a tap is not keyboard focus
        onPressOut?.(e);
      }}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[style, focused && { outlineWidth: 2, outlineColor: UI.focus, outlineStyle: "solid", outlineOffset: 2, borderRadius: radius.sm }, animated]}
    />
  );
}
