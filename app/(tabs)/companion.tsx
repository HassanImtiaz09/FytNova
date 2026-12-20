/**
 * Companion tab. Placeholder until the 3D creature lands: shows the egg,
 * the XP bar and the evolution path so the tab and its layout are in place.
 */
import React from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { UI } from "@/constants/ui-colors";
import { radius, space, withAlpha } from "@/design/tokens";
import { ProgressBar, Screen, SectionHeader, Surface, Text } from "@/components/ds";
import { useXP } from "@/lib/xp-context";
import { CompanionEgg } from "@/components/companion/companion-egg";

const STAGES = [
  { name: "Hatchling", icon: "egg" as const, note: "Hatches after your first sessions" },
  { name: "Juvenile", icon: "pets" as const, note: "Grows with consistent training" },
  { name: "Adult", icon: "auto-awesome" as const, note: "A long-term goal, earned together" },
];

export default function CompanionScreen() {
  const { state } = useXP();
  const level = state?.levelInfo.level ?? 1;
  const progress = state?.levelInfo.progress ?? 0;
  const xpIntoLevel = state ? state.data.totalXP - state.levelInfo.minXP : 0;
  const xpForLevel = state ? state.levelInfo.maxXP - state.levelInfo.minXP : 100;

  return (
    <Screen eyebrow="Your companion" title="Something is stirring" subtitle="Train, rest and refuel. Your companion grows from the work you actually do.">
      <Surface tone="accent" padding="xl">
        <View style={{ alignItems: "center" }}>
          <CompanionEgg />
        </View>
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
