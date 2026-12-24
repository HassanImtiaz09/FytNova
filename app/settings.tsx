/** How the app looks and behaves. */
import React from "react";
import { Linking, View } from "react-native";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { Chip, Divider, Header, ListRow, Screen, SectionHeader, Surface, Text } from "@/components/ds";
import { LinkList, type LinkRow } from "@/components/navigation/link-list";
import { space } from "@/design/tokens";
import { useThemeContext, type ThemePreference } from "@/lib/theme-provider";

const LOOKS: { key: ThemePreference; label: string }[] = [
  { key: "system", label: "Same as phone" },
  { key: "light", label: "Light" },
  { key: "dark", label: "Dark" },
];

const ROWS: LinkRow[] = [
  { icon: "calculate", title: "Calorie target", subtitle: "Work one out, change it or use none", route: "/food-target" },
  { icon: "notifications-none", title: "Reminders", subtitle: "What we may remind you about, and when", route: "/reminders" },
  { icon: "timer", title: "Rest timer", subtitle: "Length and sound", route: "/rest-timer-settings" },
  { icon: "record-voice-over", title: "Voice during workouts", route: "/voice-coach-settings" },
];

/** Services whose content we show. Their terms ask for a credit. */
const CREDITS: { what: string; who: string; url: string }[] = [
  { what: "Exercise videos", who: "MuscleWiki", url: "https://musclewiki.com" },
  { what: "Packaged food", who: "Open Food Facts, ODbL", url: "https://world.openfoodfacts.org" },
  { what: "Gym map", who: "OpenStreetMap contributors, ODbL", url: "https://www.openstreetmap.org/copyright" },
];

export default function SettingsScreen() {
  const { themePreference, setThemePreference } = useThemeContext();
  const updated = Updates.createdAt?.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  return (
    <Screen header={<Header back />} title="Settings.">
      <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
        <Text variant="section">Appearance</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {LOOKS.map(({ key, label }) => (
            <Chip key={key} role="radio" label={label} selected={themePreference === key} onPress={() => setThemePreference(key)} />
          ))}
        </View>
        <Text variant="label" tone="muted">Text follows the size you set on your phone.</Text>
      </View>

      <LinkList rows={ROWS} />

      <SectionHeader title="About" />
      <Text variant="label" tone="muted">{`Version ${Constants.expoConfig?.version ?? "1.0.0"}${updated ? `, updated ${updated}` : ""}`}</Text>
      <Surface padding="md">
        {CREDITS.map(({ what, who, url }, i) => (
          <React.Fragment key={url}>
            {i > 0 ? <Divider /> : null}
            <ListRow title={what} subtitle={who} onPress={() => Linking.openURL(url)} />
          </React.Fragment>
        ))}
      </Surface>
    </Screen>
  );
}
