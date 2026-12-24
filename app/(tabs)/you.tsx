/** You: who you are here, your companion, and everything about your account and the app. */
import React from "react";
import { Image, View } from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { CompanionEgg } from "@/components/companion/companion-egg";
import { CutBox, PressableScale, ProgressBar, Screen, SectionHeader, Surface, Text } from "@/components/ds";
import { LinkList, type LinkRow } from "@/components/navigation/link-list";
import { TabHeader } from "@/components/navigation/tab-header";
import { GuestWorkoutsNotice } from "@/components/training/guest-workouts-notice";
import { UI } from "@/constants/ui-colors";
import { cut, space } from "@/design/tokens";
import { useAuth } from "@/hooks/use-auth";
import { useSubscription } from "@/hooks/use-subscription";
import { useGuestAuth } from "@/lib/guest-auth";
import { useThemeScheme } from "@/lib/theme-provider";
import { useTraining, type BackupState } from "@/lib/training/training-provider";
import { useUserProfile } from "@/lib/user-profile-context";
import { useXP } from "@/lib/xp-context";

const APP_ROWS: LinkRow[] = [
  { icon: "tune", title: "Settings", subtitle: "Appearance and calorie target", route: "/settings" },
  { icon: "notifications-none", title: "Reminders", subtitle: "What we may remind you about, and when", route: "/reminders" },
  { icon: "record-voice-over", title: "Voice during workouts", route: "/voice-coach-settings" },
  { icon: "timer", title: "Rest timer", route: "/rest-timer-settings" },
];
const HELP_ROWS: LinkRow[] = [
  { icon: "help-outline", title: "User guide", route: "/user-guide" },
  { icon: "chat-bubble-outline", title: "Send feedback", route: "/feedback" },
  { icon: "card-giftcard", title: "Invite a friend", route: "/referral" },
];

function describeBackup({ available, waiting, refused }: BackupState): string {
  if (!available) return "Kept on this phone only";
  if (refused > 0) return `${refused} could not be backed up. ${refused === 1 ? "It is" : "They are"} still on this phone.`;
  if (waiting > 0) return `${waiting} waiting to back up`;
  return "Backed up to your account";
}

export default function YouScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const { guestProfile } = useGuestAuth();
  const { displayName, profilePhotoUri } = useUserProfile();
  const { tier } = useSubscription();
  const { backup, past } = useTraining();
  const name = displayName ?? (isAuthenticated ? user?.name : guestProfile?.name) ?? "Your profile";

  return (
    <Screen>
      <TabHeader title="You." />
      <Surface>
        <PressableScale
          onPress={() => router.push("/(tabs)/profile" as never)}
          accessibilityRole="button"
          accessibilityLabel={`${name}. Edit your profile`}
          style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}
        >
          <Portrait uri={profilePhotoUri} />
          <View style={{ flex: 1 }}>
            <Text variant="section">{name}</Text>
            <Text variant="label" tone="muted">{isAuthenticated ? (user?.email ?? "Signed in") : "Guest on this phone"}</Text>
          </View>
          <Text variant="label" tone="selected">Edit</Text>
        </PressableScale>
      </Surface>
      <GuestWorkoutsNotice />

      <Companion />

      <SectionHeader title="Your data" />
      <LinkList
        rows={[
          { icon: backup.available ? "cloud-done" : "smartphone", title: `${past?.length ?? 0} ${past?.length === 1 ? "workout" : "workouts"}`, subtitle: describeBackup(backup), route: "/workout-history" },
          ...(isAuthenticated ? [] : [{ icon: "login" as const, title: "Sign in", subtitle: "To back up the workouts you do from then on", route: "/login" }]),
          { icon: "lock-outline", title: "Account and privacy", subtitle: isAuthenticated ? "Your details, sign out, delete account" : "Your details, erase everything", route: "/(tabs)/profile" },
        ]}
      />

      <SectionHeader title="The app" />
      <LinkList rows={APP_ROWS} />

      <SectionHeader title="Membership and help" />
      <LinkList
        rows={[
          { icon: "workspace-premium", title: "Membership", subtitle: tier === "free" ? "Free plan" : `${tier[0].toUpperCase()}${tier.slice(1)} plan`, route: tier === "free" ? "/subscription" : "/subscription-manage" },
          ...HELP_ROWS,
        ]}
      />
    </Screen>
  );
}

function Portrait({ uri }: { uri: string | null }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  if (uri) return <Image source={{ uri }} accessibilityIgnoresInvertColors style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: UI.selected }} />;
  return (
    <CutBox cut={cut.chip} fill={UI.canvas} stroke={UI.selected} style={{ width: 64, height: 64, alignItems: "center", justifyContent: "center" }}>
      <MaterialIcons name="person-outline" size={32} color={UI.selected} />
    </CutBox>
  );
}

function Companion() {
  const { state } = useXP();
  const level = state?.levelInfo.level ?? 1;
  const into = state ? state.data.totalXP - state.levelInfo.minXP : 0;
  const needed = state ? state.levelInfo.maxXP - state.levelInfo.minXP : 0;
  return (
    <Surface tone="inset">
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
        <CompanionEgg size={96} accessibilityLabel="Your companion's egg" />
        <View style={{ flex: 1, gap: space.sm }}>
          <Text variant="section">Your companion</Text>
          <Text variant="label" tone="muted">Still in its egg. Hatching comes in a later update. Days off never set it back.</Text>
          <ProgressBar progress={state?.levelInfo.progress ?? 0} accessibilityLabel={`Progress to level ${level + 1}`} />
          <Text variant="label" tone="muted">{`Level ${level}${needed > 0 ? ` · ${into} of ${needed} XP` : ""}`}</Text>
        </View>
      </View>
    </Surface>
  );
}
