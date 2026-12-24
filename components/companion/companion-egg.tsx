/**
 * The companion's egg: a gently breathing SVG egg. It stands in for the
 * character until approved art exists; `size` is the egg's height in points.
 */
import React, { useEffect } from "react";
import { View } from "react-native";
import Svg, { Defs, Ellipse, G, LinearGradient as SvgGradient, Path, Stop } from "react-native-svg";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { STAR_PATH, useSvgId } from "@/components/ds";

/** The shell keeps its own colours in both themes, like any character art. */
export const EGG_COLORS = { light: "#F2FBFF", mid: "#7ED3EE", deep: "#1F6FB5", mark: "#FF8A4D", glow: "#13D7EB" };
export const EGG_PATH = "M66 2 C30 2 4 62 4 104 C4 142 32 166 66 166 C100 166 128 142 128 104 C128 62 102 2 66 2 Z";

export function CompanionEgg({ size = 168, accessibilityLabel = "Your companion's egg" }: { size?: number; accessibilityLabel?: string }) {
  const breath = useSharedValue(0);
  const still = useReducedMotion();
  const shell = useSvgId("shell");
  useEffect(() => {
    if (still) return;
    const ease = { duration: 2200, easing: Easing.inOut(Easing.sin) };
    breath.value = withRepeat(withSequence(withTiming(1, ease), withTiming(0, ease)), -1);
    return () => cancelAnimation(breath);
  }, [breath, still]);

  const scale = size / 168;
  const eggStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -breath.value * 3 * scale }, { scale: 1 + breath.value * 0.025 }],
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.55 + breath.value * 0.4 }));

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={{ width: 190 * scale, height: size * 1.12, alignItems: "center", justifyContent: "flex-end" }}>
      <Animated.View style={[{ position: "absolute", bottom: 0 }, glowStyle]}>
        <Svg width={190 * scale} height={34 * scale} viewBox="0 0 190 34">
          <Ellipse cx="95" cy="17" rx="92" ry="14" fill={EGG_COLORS.glow} opacity={0.16} />
          <Ellipse cx="95" cy="17" rx="74" ry="10" fill="none" stroke={EGG_COLORS.glow} strokeWidth={2} />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ marginBottom: 14 * scale }, eggStyle]}>
        <Svg width={132 * scale} height={size} viewBox="0 0 132 168">
          <Defs>
            <SvgGradient id={shell} x1="0.15" y1="0" x2="0.85" y2="1">
              <Stop offset="0" stopColor={EGG_COLORS.light} />
              <Stop offset="0.5" stopColor={EGG_COLORS.mid} />
              <Stop offset="1" stopColor={EGG_COLORS.deep} />
            </SvgGradient>
          </Defs>
          <Path d={EGG_PATH} fill={`url(#${shell})`} stroke="#0B1426" strokeOpacity={0.55} strokeWidth={3} />
          <Path d="M8 118 L28 104 L42 122 L60 106 L78 124 L96 106 L112 120 L125 112" stroke={EGG_COLORS.mark} strokeWidth={5} strokeLinejoin="round" fill="none" opacity={0.9} />
          <G transform="translate(45 52) scale(1.75)">
            <Path d={STAR_PATH} fill="#FFFFFF" />
          </G>
          <Path d="M36 50 C42 34 52 24 61 20" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={6} strokeLinecap="round" fill="none" />
        </Svg>
      </Animated.View>
    </View>
  );
}
