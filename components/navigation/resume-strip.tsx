import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { DotTimer, Notice, PressableScale, Text, clockText } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { size, space, withAlpha } from "@/design/tokens";
import { countAllSets, countLoggedSets, elapsedMs, restPhase, restRemainingMs } from "@/lib/training/session";
import { useNow, useTraining } from "@/lib/training/training-provider";
import { useThemeScheme } from "@/lib/theme-provider";

/** Shown on every tab when the phone could not read what is saved, because Home and Train stay empty then. */
export function CannotOpenStrip() {
  const { cannotOpen, openAgain } = useTraining();
  if (!cannotOpen) return null;
  return (
    <View style={{ padding: space.md }}>
      <Notice
        tone="warning"
        title="Your workouts could not be opened"
        body="They are still on this phone."
        action={{ label: "Try again", onPress: openAgain }}
      />
    </View>
  );
}

/** Shown on every tab while a workout is open, so it is always one tap away. */
export function ResumeStrip() {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const router = useRouter();
  const { session } = useTraining();
  const now = useNow(session?.status === "active", 1000);
  if (!session) return null;

  const phase = restPhase(session, now);
  const status =
    session.status === "paused" ? "Paused"
    : phase === "resting" || phase === "paused" ? `Rest ${clockText(restRemainingMs(session, now))}`
    : null;
  const sets = `${countLoggedSets(session)} of ${countAllSets(session)} sets`;

  return (
    <PressableScale
      onPress={() => router.push("/active-workout" as never)}
      accessibilityRole="button"
      accessibilityLabel={`Continue ${session.title}. ${sets} logged.`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        minHeight: size.primaryButton,
        paddingHorizontal: space.lg,
        paddingVertical: space.sm,
        backgroundColor: withAlpha(UI.selected, 0.12),
        borderBottomWidth: 1,
        borderBottomColor: UI.selected,
      }}
    >
      <MaterialIcons name={session.status === "paused" ? "pause" : "fitness-center"} size={22} color={UI.selected} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1}>{session.title}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>{sets}</Text>
      </View>
      {status ? <Text variant="bodyStrong" tone="selected">{status}</Text> : <DotTimer ms={elapsedMs(session, now)} size={24} label="Workout time" />}
      <MaterialIcons name="chevron-right" size={24} color={UI.selected} />
    </PressableScale>
  );
}
