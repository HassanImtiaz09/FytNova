/**
 * Companion tab. Placeholder until the 3D creature lands: shows the egg,
 * the XP bar and the evolution path so the tab and its layout are in place.
 */
import React, { useEffect } from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from "react-native-svg";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { UI } from "@/constants/ui-colors";
import { elevation, radius, space, withAlpha } from "@/design/tokens";
import { ProgressBar, Screen, SectionHeader, Surface, Text } from "@/components/ds";
import { useXP } from "@/lib/xp-context";

const STAGES = [
  { name: "Hatchling", icon: "egg" as const, note: "Hatches after your first sessions" },
  { name: "Juvenile", icon: "pets" as const, note: "Grows with consistent training" },
  { name: "Adult", icon: "auto-awesome" as const, note: "A long-term goal, earned together" },
];

function BreathingEgg() {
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
  const eggStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + breath.value * 0.035 }, { translateY: -breath.value * 4 }],
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.35 + breath.value * 0.35, transform: [{ scale: 1 + breath.value * 0.08 }] }));
  return (
    <View style={{ alignItems: "center", justifyContent: "center", height: 240 }} accessible accessibilityLabel="Your companion's egg, gently glowing">
      <Animated.View style={[{ position: "absolute", width: 210, height: 210, borderRadius: 105, backgroundColor: withAlpha(UI.gold, 0.18) }, glowStyle]} />
      <Animated.View style={[elevation.glow(UI.gold), eggStyle]}>
        <Svg width={132} height={168} viewBox="0 0 132 168">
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

export default function CompanionScreen() {
  const { state } = useXP();
  const level = state?.levelInfo.level ?? 1;
  const progress = state?.levelInfo.progress ?? 0;
  const xpIntoLevel = state ? state.data.totalXP - state.levelInfo.minXP : 0;
  const xpForLevel = state ? state.levelInfo.maxXP - state.levelInfo.minXP : 100;

  return (
    <Screen eyebrow="Your companion" title="Something is stirring" subtitle="Train, rest and refuel. Your companion grows from the work you actually do.">
      <Surface tone="accent" padding="xl">
        <BreathingEgg />
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
            <Text variant="headline">Level {level}</Text>
            <Text variant="caption" tone="muted">{xpIntoLevel} / {xpForLevel} XP</Text>
          </View>
          <ProgressBar progress={progress} height={12} accessibilityLabel={`Level ${level} progress`} />
          <Text variant="caption" tone="muted">Complete planned workouts and log rest days to earn XP.</Text>
        </View>
      </Surface>

      <SectionHeader title="Evolution path" />
      <View style={{ gap: space.md }}>
        {STAGES.map((stage, i) => (
          <Surface key={stage.name} tone={i === 0 ? "raised" : "inset"} padding="lg">
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <View style={{ width: 44, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(UI.gold, i === 0 ? 0.16 : 0.06) }}>
                <MaterialIcons name={i === 0 ? stage.icon : "lock"} size={22} color={i === 0 ? UI.gold : UI.muted} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" tone={i === 0 ? "default" : "muted"}>{stage.name}</Text>
                <Text variant="caption" tone="muted">{stage.note}</Text>
              </View>
            </View>
          </Surface>
        ))}
      </View>
      <Text variant="caption" tone="muted" align="center">Rest days count. Missing a day never hurts your companion.</Text>
    </Screen>
  );
}
