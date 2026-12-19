/** Progress tab: one place for body, training and report screens. */
import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { UI } from "@/constants/ui-colors";
import { space } from "@/design/tokens";
import { ListRow, ProgressBar, Screen, SectionHeader, Surface, Text } from "@/components/ds";
import { useXP } from "@/lib/xp-context";

type Row = { icon: React.ComponentProps<typeof ListRow>["icon"]; title: string; subtitle: string; route: string; accent?: string };

const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: "Body",
    rows: [
      { icon: "monitor-weight", title: "Body trends", subtitle: "Weight, body fat and check-ins", route: "/progress-dashboard" },
      { icon: "photo-library", title: "Progress photos", subtitle: "See how far you've come", route: "/progress-photos", accent: UI.purple },
      { icon: "compare", title: "Compare scans", subtitle: "Side-by-side body scans", route: "/body-scan-compare", accent: UI.ice },
    ],
  },
  {
    title: "Training",
    rows: [
      { icon: "history", title: "Workout history", subtitle: "Every session you've logged", route: "/workout-history", accent: UI.emerald },
      { icon: "insights", title: "Analytics", subtitle: "Volume, frequency and personal bests", route: "/workout-analytics", accent: UI.blue },
      { icon: "calendar-month", title: "Calendar", subtitle: "Your training month at a glance", route: "/workout-calendar", accent: UI.teal },
      { icon: "emoji-events", title: "Achievements", subtitle: "Milestones you've earned", route: "/achievements" },
    ],
  },
  {
    title: "Reports",
    rows: [
      { icon: "summarize", title: "Weekly report", subtitle: "Your week in review", route: "/weekly-report", accent: UI.rose },
      { icon: "favorite", title: "Health trends", subtitle: "Sleep, steps and heart rate", route: "/health-trends", accent: UI.red },
    ],
  },
];

export default function ProgressScreen() {
  const router = useRouter();
  const { state } = useXP();
  return (
    <Screen eyebrow="Progress" title="Your progress" subtitle="Body, training and weekly reports in one place.">
      <Surface tone="accent">
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: space.md }}>
          <View>
            <Text variant="label" tone="muted">Total XP</Text>
            <Text variant="metric">{state?.data.totalXP ?? 0}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text variant="label" tone="muted">Level</Text>
            <Text variant="metric" tone="accent">{state?.levelInfo.level ?? 1}</Text>
          </View>
        </View>
        <ProgressBar progress={state?.levelInfo.progress ?? 0} accessibilityLabel="Progress to next level" />
      </Surface>
      {SECTIONS.map((section) => (
        <View key={section.title} style={{ gap: space.xs }}>
          <SectionHeader title={section.title} />
          <Surface padding="md">
            {section.rows.map((row) => (
              <ListRow key={row.route} icon={row.icon} title={row.title} subtitle={row.subtitle} accent={row.accent} onPress={() => router.push(row.route as never)} />
            ))}
          </Surface>
        </View>
      ))}
    </Screen>
  );
}
