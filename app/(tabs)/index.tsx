/**
 * Home: one next step that fits the person's day.
 * What it says is decided in lib/home/home-view.ts.
 */
import React, { useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { CharacterStage, useStageHeight } from "@/components/character/character-stage";
import { ConfettiCelebration } from "@/components/confetti-celebration";
import { Button, ButtonRow, Header, Heading, IconTile, PressableScale, Screen, Slash, Surface, Text, Wordmark } from "@/components/ds";
import { ErrorBoundary } from "@/components/error-boundary";
import { ProblemNotice } from "@/components/problem-notice";
import { GuestWorkoutsNotice } from "@/components/training/guest-workouts-notice";
import { WeekProgress } from "@/components/training/week-progress";
import { XPToast } from "@/components/xp-toast";
import { UI } from "@/constants/ui-colors";
import { gutterFor, space } from "@/design/tokens";
import { useAuth } from "@/hooks/use-auth";
import { useGuestAuth } from "@/lib/guest-auth";
import type { HomeAction, HomeView, Moment } from "@/lib/home/home-view";
import { useHomeView } from "@/lib/home/use-home-view";
import { useThemeScheme } from "@/lib/theme-provider";
import { useStartWorkout } from "@/lib/training/use-start-workout";
import { trpc } from "@/lib/trpc";
import { useXP } from "@/lib/xp-context";

type IconName = keyof typeof MaterialIcons.glyphMap;

const MOMENTS: Record<Moment, { label: string; icon: IconName; color: "sky" | "selected" | "action" | "recovery" }> = {
  morning: { label: "Morning", icon: "wb-sunny", color: "sky" },
  training: { label: "Training", icon: "fitness-center", color: "selected" },
  fuel: { label: "Fuel", icon: "ramen-dining", color: "action" },
  recovery: { label: "Recovery", icon: "nightlight-round", color: "recovery" },
};

const CARD_ICONS: Record<HomeView["card"]["icon"], IconName> = {
  workout: "fitness-center",
  meal: "ramen-dining",
  rest: "event",
  plan: "event-note",
};

const ACTION_ICONS: Record<HomeAction, IconName> = {
  resume: "play-arrow",
  startWorkout: "play-arrow",
  checkIn: "mood",
  createPlan: "event-note",
  viewPlan: "event-note",
  quickExercise: "bolt",
  logMeal: "ramen-dining",
  scanBarcode: "qr-code-scanner",
  viewProgress: "bar-chart",
};

/** Sends new people to set-up first. True once Home can be shown. */
function useOnboardingGuard(): boolean {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { isGuest, loading: guestLoading } = useGuestAuth();
  const { data: profile, isError } = trpc.profile.get.useQuery(undefined, { enabled: isAuthenticated });
  const [guestIsSetUp, setGuestIsSetUp] = useState(false);
  const known = !authLoading && !guestLoading;

  useEffect(() => {
    if (!isFocused || !known || !isAuthenticated || profile !== null) return;
    router.replace("/onboarding" as never);
  }, [isFocused, known, isAuthenticated, profile, router]);

  useEffect(() => {
    if (!isFocused || !known || isAuthenticated || !isGuest) return;
    let current = true;
    AsyncStorage.getItem("@onboarding_complete").then((done) => {
      if (!current) return;
      if (done) setGuestIsSetUp(true);
      else router.replace("/onboarding" as never);
    });
    return () => {
      current = false;
    };
  }, [isFocused, known, isAuthenticated, isGuest, router]);

  if (!known) return false;
  // Offline, or before the server answers, show what is on the phone.
  if (isAuthenticated) return profile !== null || isError;
  return isGuest && guestIsSetUp;
}

function MomentChip({ moment }: { moment: Moment }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const { label, icon, color } = MOMENTS[moment];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
      <Slash height={18} color={UI.borderControl} />
      <MaterialIcons name={icon} size={20} color={UI[color]} />
      <Text variant="eyebrow" maxFontSizeMultiplier={1.4} style={{ color: UI[color], fontSize: 16 }}>{label}</Text>
    </View>
  );
}

function HomeScreen() {
  "use no memo";
  useThemeScheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const stageHeight = useStageHeight();
  const start = useStartWorkout();
  const canShow = useOnboardingGuard();
  const home = useHomeView();

  if (!canShow) return <View style={{ flex: 1, backgroundColor: UI.canvas }} />;

  const run = async (action: HomeAction) => {
    switch (action) {
      case "startWorkout": {
        const today = home?.plan.todaySession;
        return today ? start(today) : undefined;
      }
      case "resume":
        return router.push("/active-workout" as never);
      case "checkIn":
        return router.push("/energy-checkin" as never);
      case "createPlan":
        return router.push("/plan-setup" as never);
      case "viewPlan":
        return router.navigate("/(tabs)/plans" as never);
      case "quickExercise":
        return router.push("/quick-exercise" as never);
      case "logMeal":
        return router.navigate("/(tabs)/meals" as never);
      case "scanBarcode":
        return router.push("/barcode-scanner" as never);
      case "viewProgress":
        return router.navigate("/(tabs)/progress" as never);
    }
  };

  const view = home?.view;
  return (
    <Screen header={<Header left={<Wordmark />} right={view ? <MomentChip moment={view.moment} /> : null} />}>
      <CharacterStage moment={view?.moment ?? "training"} height={stageHeight} bleed={gutterFor(width)} />
      {view && home ? (
        <>
          <View style={{ gap: space.xs, marginTop: -space.sm }}>
            <Heading level="hero">{view.headline}</Heading>
            {view.line ? <Text style={{ fontStyle: "italic" }} tone="muted">{view.line}</Text> : null}
          </View>
          <View style={{ gap: space.sm }}>
            <Text variant="eyebrow" tone="selected">{view.card.label}</Text>
            <NextCard card={view.card} onPress={() => run(view.card.action)} />
          </View>
          <Button label={view.primary.label} trailingIcon="chevron-right" onPress={() => run(view.primary.action)} fullWidth />
          <ButtonRow>
            {view.secondary.map((item) => (
              <Button key={item.label} label={item.label} icon={ACTION_ICONS[item.action]} variant="secondary" onPress={() => run(item.action)} fullWidth />
            ))}
          </ButtonRow>
          <ProblemNotice />
          <WeekProgress week={home.plan.view} />
          <GuestWorkoutsNotice />
        </>
      ) : null}
    </Screen>
  );
}

function NextCard({ card, onPress }: { card: HomeView["card"]; onPress: () => void }) {
  "use no memo";
  useThemeScheme();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={[card.title, card.detail].filter(Boolean).join(". ")}>
      <Surface padding="md">
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <IconTile icon={CARD_ICONS[card.icon]} size={48} />
          <View style={{ flex: 1 }}>
            <Text variant="section">{card.title}</Text>
            {card.detail ? <Text variant="label" tone="muted">{card.detail}</Text> : null}
          </View>
          <MaterialIcons name="chevron-right" size={26} color={UI.selected} />
        </View>
      </Surface>
    </PressableScale>
  );
}

function XPOverlay() {
  const { toast, dismissToast, showConfetti, dismissConfetti } = useXP();
  return (
    <>
      <XPToast visible={toast.visible} xp={toast.xp} label={toast.label} levelUp={toast.levelUp} newLevel={toast.newLevel} onDismiss={dismissToast} />
      <ConfettiCelebration visible={showConfetti} onComplete={dismissConfetti} />
    </>
  );
}

export default function Home() {
  return (
    <ErrorBoundary fallbackScreen="Home">
      <HomeScreen />
      <XPOverlay />
    </ErrorBoundary>
  );
}
