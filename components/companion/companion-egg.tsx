/**
 * The companion's egg: a gently breathing, glowing SVG egg. A placeholder
 * until the 3D creature lands; `size` is the egg's height in points.
 */
import React, { useEffect } from "react";
import { View } from "react-native";
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from "react-native-svg";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { UI } from "@/constants/ui-colors";
import { elevation, withAlpha } from "@/design/tokens";

export function CompanionEgg({ size = 168, accessibilityLabel = "Your companion's egg, gently glowing" }: { size?: number; accessibilityLabel?: string }) {
  const breath = useSharedValue(0);
  useEffect(() => {
    breath.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
    );
  }, [breath]);

  const scale = size / 168;
  const eggStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + breath.value * 0.035 }, { translateY: -breath.value * 4 * scale }],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.35 + breath.value * 0.35,
    transform: [{ scale: 1 + breath.value * 0.08 }],
  }));
  const glow = 210 * scale;

  return (
    <View
      style={{ alignItems: "center", justifyContent: "center", width: glow, height: size * 1.43 }}
      accessible
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={[{ position: "absolute", width: glow, height: glow, borderRadius: glow / 2, backgroundColor: withAlpha(UI.gold, 0.18) }, glowStyle]} />
      <Animated.View style={[elevation.glow(UI.gold), eggStyle]}>
        <Svg width={132 * scale} height={size} viewBox="0 0 132 168">
          <Defs>
            <SvgGradient id="egg" x1="0.2" y1="0" x2="0.8" y2="1">
              <Stop offset="0" stopColor={UI.gold3} />
              <Stop offset="0.55" stopColor={UI.gold2} />
              <Stop offset="1" stopColor={UI.gold} />
            </SvgGradient>
          </Defs>
          {/* Egg outline: narrower crown, fuller base. */}
          <Path d="M66 2 C30 2 4 62 4 104 C4 142 32 166 66 166 C100 166 128 142 128 104 C128 62 102 2 66 2 Z" fill="url(#egg)" />
          <Path d="M40 52 C46 36 56 26 64 22" stroke="rgba(255,255,255,0.55)" strokeWidth={6} strokeLinecap="round" fill="none" />
        </Svg>
      </Animated.View>
    </View>
  );
}
