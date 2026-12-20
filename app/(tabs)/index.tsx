/**
 * Home: a calm daily overview built from the design system.
 * Companion and XP first, then today's session, then today's fuel.
 * Deeper screens live in Train, Fuel, Progress and search.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, ImageBackground, Platform, RefreshControl, View } from "react-native";
import { useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { LinearGradient } from "expo-linear-gradient";
import { useCalories, getHistoricalMeals, type MealEntry } from "@/lib/calorie-context";
import { scheduleAllDefaultReminders } from "@/lib/notifications";
import { useAuth } from "@/hooks/use-auth";
import { useGuestAuth } from "@/lib/guest-auth";
import { trpc } from "@/lib/trpc";
import { useSubscription } from "@/hooks/use-subscription";
import { PaywallModal } from "@/components/paywall-modal";
import { TutorialOverlay, useTutorial } from "@/components/tutorial-overlay";
import { useUserProfile } from "@/lib/user-profile-context";
import { useExerciseCompletion } from "@/lib/exercise-completion-context";
import { ExploreGrid } from "@/components/explore-grid";
import { MissedWorkoutBanner } from "@/components/missed-workout-banner";
import { loadTDEEBreakdown, type TDEEBreakdown } from "@/lib/tdee-calculator";
import { UI } from "@/constants/ui-colors";
import { useThemeScheme } from "@/lib/theme-provider";
import { ErrorBoundary } from "@/components/error-boundary";
import { XPToast } from "@/components/xp-toast";
import { ConfettiCelebration } from "@/components/confetti-celebration";
import { useXP } from "@/lib/xp-context";
import { companionMessage } from "@/lib/companion-messages";
import { CompanionEgg } from "@/components/companion/companion-egg";
import { Button, ListRow, PressableScale, ProgressBar, Screen, SectionHeader, Surface, Text } from "@/components/ds";
import { radius, space, withAlpha } from "@/design/tokens";

const WELCOME_BG = "https://files.manuscdn.com/user_upload_by_module/session_file/310519663430072618/PZcnawJwIZkQHTEM.jpg";
const APP_LOGO = "https://d2xsxph8kpxj0f.cloudfront.net/310519663430072618/TCxddYfhYS3he4wae2YPUE/fytnova-logo-3-KVA7CDeCPkvHBPhUSFyQzi.png";

const RECOVERY_IDEAS = [
  { name: "Full body stretch", duration: "15 min", icon: "self-improvement" as const },
  { name: "Foam rolling", duration: "10 min", icon: "sports-gymnastics" as const },
  { name: "Easy walk", duration: "20 min", icon: "directions-walk" as const },
];

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Reads the best calorie target saved by onboarding or the calorie provider. */
async function readSavedCalorieTarget(): Promise<number> {
  const [tdeeRaw, goalRaw] = await Promise.all([
    AsyncStorage.getItem("@user_tdee"),
    AsyncStorage.getItem("@peakpulse_calorie_goal"),
  ]);
  const tdee = tdeeRaw ? parseInt(tdeeRaw, 10) : NaN;
  const goal = goalRaw ? parseInt(goalRaw, 10) : NaN;
  if (!isNaN(tdee) && tdee > 0) return tdee;
  if (!isNaN(goal) && goal > 0) return goal;
  return 0;
}

/** Average daily calories over the last 7 days that have any meals logged. */
async function readWeeklyCalories(): Promise<{ average: number | null; daysLogged: number }> {
  const history = await getHistoricalMeals(7);
  let total = 0;
  let days = 0;
  for (const meals of Object.values(history)) {
    const dayTotal = meals.reduce((sum, m) => sum + (m.calories || 0), 0);
    if (dayTotal > 0) {
      total += dayTotal;
      days++;
    }
  }
  return { average: days > 0 ? Math.round(total / days) : null, daysLogged: days };
}

/** The workout plan cached on the phone (guest mode or background generation). */
async function readLocalPlan(): Promise<any | null> {
  const [cachedPlan, guestPlan] = await Promise.all([
    AsyncStorage.getItem("@cached_workout_plan"),
    AsyncStorage.getItem("@guest_workout_plan"),
  ]);
  if (!cachedPlan && !guestPlan) return null;
  try {
    const plan = JSON.parse(cachedPlan || guestPlan || "{}");
    return plan?.schedule?.[0] ? plan : null;
  } catch {
    return null;
  }
}

function HomeScreenContent() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { isTrialActive, daysLeftInTrial, hasUsedTrial, isPaid } = useSubscription();
  const [paywallFeature, setPaywallFeature] = useState<{ name: string; icon: string; tier: "basic" | "pro"; desc?: string } | null>(null);
  const { showTutorial, dismissTutorial } = useTutorial();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { guestProfile, isGuest, loading: guestLoading } = useGuestAuth();
  const canUse = isAuthenticated || isGuest;
  const [onboardingChecked, setOnboardingChecked] = useState(false);

  const [localWorkoutPlan, setLocalWorkoutPlan] = useState<any>(null);
  const [isPlanGenerating, setIsPlanGenerating] = useState(false);
  const [completedDays, setCompletedDays] = useState<Record<string, boolean>>({});
  const [tdeeBreakdown, setTdeeBreakdown] = useState<TDEEBreakdown | null>(null);
  const [showTdeeBreakdown, setShowTdeeBreakdown] = useState(false);
  const [weekly, setWeekly] = useState<{ average: number | null; daysLogged: number }>({ average: null, daysLogged: 0 });
  const [lastProgressDate, setLastProgressDate] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const exerciseCompletion = useExerciseCompletion();
  const { displayName: savedDisplayName } = useUserProfile();
  const displayName = savedDisplayName?.split(" ")[0] ?? user?.name?.split(" ")[0] ?? guestProfile?.name?.split(" ")[0] ?? "there";
  const { state: xpState } = useXP();

  const { data: profile } = trpc.profile.get.useQuery(undefined, { enabled: isAuthenticated });
  const { data: workoutPlan } = trpc.workoutPlan.getActive.useQuery(undefined, { enabled: isAuthenticated });
  const { data: serverLatestCheckin } = trpc.progressCheckin.latest.useQuery(undefined, { enabled: isAuthenticated });
  const { totalCalories: todayCalories, calorieGoal, meals: todayMeals, setCalorieGoal, macroTargets } = useCalories();

  const plan = workoutPlan ?? localWorkoutPlan;

  // Today's session from the plan's schedule, matched by weekday name.
  const todayWorkout = useMemo(() => {
    if (!plan?.schedule?.length) return null;
    const todayName = DAY_NAMES[new Date().getDay()].toLowerCase();
    const match = plan.schedule.find((d: any) => {
      const dayStr = (d.day ?? "").toLowerCase();
      return dayStr === todayName || dayStr.startsWith(todayName.slice(0, 3));
    });
    return match ?? plan.schedule[0];
  }, [plan]);

  const isRestDay = useMemo(() => {
    if (!todayWorkout) return false;
    const focus = (todayWorkout.focus ?? "").toLowerCase();
    return focus.includes("rest") || focus.includes("recovery") || focus.includes("off") || (todayWorkout.exercises ?? []).length === 0;
  }, [todayWorkout]);

  const loadLocalData = useCallback(async () => {
    const best = await readSavedCalorieTarget();
    if (best > 0 && best !== calorieGoal) setCalorieGoal(best);
    const breakdown = await loadTDEEBreakdown();
    if (breakdown) setTdeeBreakdown(breakdown);
    setWeekly(await readWeeklyCalories());
    const local = await readLocalPlan();
    if (local) setLocalWorkoutPlan(local);
    const raw = await AsyncStorage.getItem("@workout_completed_days");
    if (raw) {
      try { setCompletedDays(JSON.parse(raw)); } catch {}
    }
    if (!serverLatestCheckin) {
      const lastProgress = await AsyncStorage.getItem("last_progress_photo_date");
      if (lastProgress) setLastProgressDate(lastProgress);
    }
  }, [calorieGoal, setCalorieGoal, serverLatestCheckin]);

  useEffect(() => {
    loadLocalData().catch(() => {});
    // Only on mount; pull-to-refresh reloads later.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (serverLatestCheckin) setLastProgressDate(new Date(serverLatestCheckin.createdAt).toISOString());
  }, [serverLatestCheckin]);

  // A plan may still be generating in the background after onboarding.
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    AsyncStorage.getItem("@plan_generating").then((flag) => {
      if (flag !== "true" || cancelled) return;
      setIsPlanGenerating(true);
      const startedAt = Date.now();
      interval = setInterval(async () => {
        const stillGenerating = await AsyncStorage.getItem("@plan_generating");
        const local = await readLocalPlan();
        if (stillGenerating !== "true" || local || Date.now() - startedAt > 60000) {
          setIsPlanGenerating(false);
          if (local) setLocalWorkoutPlan(local);
          if (interval) clearInterval(interval);
        }
      }, 5000);
    });
    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
    };
  }, [workoutPlan]);

  // Onboarding guard.
  useEffect(() => {
    if (!isFocused || authLoading || guestLoading || !canUse) return;
    if (isAuthenticated) {
      const timer = setTimeout(() => setOnboardingChecked(true), 800);
      return () => clearTimeout(timer);
    }
    let active = true;
    AsyncStorage.getItem("@onboarding_complete").then((val) => {
      if (!active) return;
      if (!val) router.replace("/onboarding" as any);
      else setOnboardingChecked(true);
    });
    return () => { active = false; };
  }, [isFocused, authLoading, guestLoading, isAuthenticated, canUse, router]);

  useEffect(() => {
    if (!isFocused || !isAuthenticated || authLoading) return;
    if (profile === null) router.replace("/onboarding" as any);
    else if (profile !== undefined) setOnboardingChecked(true);
  }, [isFocused, profile, isAuthenticated, authLoading, router]);

  useEffect(() => {
    if (Platform.OS !== "web" && canUse) scheduleAllDefaultReminders().catch(() => {});
  }, [canUse]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadLocalData();
    } catch (err) {
      console.warn("Pull-to-refresh error:", err);
    } finally {
      setRefreshing(false);
    }
  }, [loadLocalData]);

  if (!onboardingChecked && !authLoading && !guestLoading) {
    return <View style={{ flex: 1, backgroundColor: UI.bg }} />;
  }

  if (!canUse) {
    return <WelcomeScreen onStart={() => router.push("/login" as any)} />;
  }

  // Derived values.
  const caloriesRemaining = Math.max(0, calorieGoal - todayCalories);
  const calorieProgress = calorieGoal > 0 ? Math.min(todayCalories / calorieGoal, 1) : 0;
  const macroTotals = { protein: 0, carbs: 0, fat: 0 };
  (todayMeals as MealEntry[]).forEach((m) => {
    macroTotals.protein += m.protein ?? 0;
    macroTotals.carbs += m.carbs ?? 0;
    macroTotals.fat += m.fat ?? 0;
  });
  const macros = [
    { label: "Protein", value: macroTotals.protein, goal: macroTargets.protein, color: UI.macroProtein },
    { label: "Carbs", value: macroTotals.carbs, goal: macroTargets.carbs, color: UI.macroCarbs },
    { label: "Fat", value: macroTotals.fat, goal: macroTargets.fat, color: UI.macroFat },
  ];

  const daysSinceProgress = lastProgressDate
    ? Math.floor((Date.now() - new Date(lastProgressDate).getTime()) / 86400000)
    : null;
  const checkInDue = daysSinceProgress !== null && daysSinceProgress >= 7;

  const level = xpState?.levelInfo.level ?? 1;
  const levelProgress = xpState?.levelInfo.progress ?? 0;
  const message = companionMessage(new Date().getHours());
  const dateLabel = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  const startWorkout = () => router.push({ pathname: "/energy-checkin", params: { dayData: JSON.stringify(todayWorkout) } } as any);

  return (
    <>
      <PaywallModal
        visible={!!paywallFeature}
        onClose={() => setPaywallFeature(null)}
        featureName={paywallFeature?.name ?? ""}
        featureIcon={paywallFeature?.icon}
        requiredTier={paywallFeature?.tier ?? "basic"}
        description={paywallFeature?.desc}
      />
      <TutorialOverlay visible={showTutorial} onDismiss={dismissTutorial} />
      <Screen
        eyebrow={dateLabel}
        title={`Hi, ${displayName}`}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={UI.gold} colors={[UI.gold]} progressBackgroundColor={UI.surface} />
        }
      >
        {/* Companion */}
        <PressableScale
          onPress={() => router.push("/(tabs)/companion" as any)}
          accessibilityRole="button"
          accessibilityLabel={`Your companion. ${message.headline}. Level ${level}.`}
          accessibilityHint="Opens the Companion tab"
        >
          <Surface tone="accent" padding="lg">
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
              <CompanionEgg size={62} accessibilityLabel="Your companion" />
              <View style={{ flex: 1, gap: space.xs }}>
                <Text variant="headline">{message.headline}</Text>
                <Text variant="caption" tone="muted">{message.detail}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: space.xs }}>
                  <Text variant="label" tone="accent">Lv {level}</Text>
                  <View style={{ flex: 1 }}>
                    <ProgressBar progress={levelProgress} height={6} accessibilityLabel={`Level ${level} progress`} />
                  </View>
                </View>
              </View>
            </View>
          </Surface>
        </PressableScale>

        {plan?.schedule && (
          <MissedWorkoutBanner
            schedule={plan.schedule}
            completedDays={completedDays}
            onReschedule={(updatedSchedule) => {
              const updatedPlan = { ...plan, schedule: updatedSchedule };
              setLocalWorkoutPlan(updatedPlan);
              AsyncStorage.setItem("@guest_workout_plan", JSON.stringify(updatedPlan));
            }}
          />
        )}

        {/* Today */}
        <SectionHeader title="Today" />
        {todayWorkout && isRestDay ? (
          <Surface>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <IconTile icon="spa" color={UI.green} />
              <View style={{ flex: 1 }}>
                <Text variant="headline">Rest and recover</Text>
                <Text variant="caption" tone="muted">Rest days count. Your companion grows from recovery too.</Text>
              </View>
            </View>
            <View style={{ marginTop: space.md, gap: space.sm }}>
              {RECOVERY_IDEAS.map((idea) => (
                <View key={idea.name} style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.xs }}>
                  <MaterialIcons name={idea.icon} size={18} color={UI.green} />
                  <Text variant="body" style={{ flex: 1 }}>{idea.name}</Text>
                  <Text variant="caption" tone="muted">{idea.duration}</Text>
                </View>
              ))}
            </View>
          </Surface>
        ) : todayWorkout ? (
          <TodayWorkoutCard
            workout={todayWorkout}
            completion={exerciseCompletion}
            onStart={startWorkout}
            onQuick={() => router.push("/quick-exercise" as any)}
          />
        ) : isPlanGenerating ? (
          <Surface>
            <View style={{ alignItems: "center", gap: space.sm, paddingVertical: space.lg }}>
              <ActivityIndicator color={UI.gold} />
              <Text variant="headline">Building your plan</Text>
              <Text variant="caption" tone="muted" align="center">Your workout plan is being put together. This takes about a minute.</Text>
            </View>
          </Surface>
        ) : (
          <Surface>
            <View style={{ gap: space.md }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                <IconTile icon="fitness-center" color={UI.gold} />
                <View style={{ flex: 1 }}>
                  <Text variant="headline">No plan yet</Text>
                  <Text variant="caption" tone="muted">Get a workout plan built around your goal and schedule.</Text>
                </View>
              </View>
              <Button label="Create my plan" icon="add" onPress={() => router.push("/(tabs)/plans" as any)} fullWidth />
            </View>
          </Surface>
        )}

        {checkInDue && (
          <Surface padding="md">
            <ListRow
              icon="add-a-photo"
              title="Progress check-in"
              subtitle={`It's been ${daysSinceProgress} days. Add a photo to see your change.`}
              accent={UI.teal}
              onPress={() => router.push("/progress-checkin" as any)}
            />
          </Surface>
        )}

        {/* Fuel */}
        <SectionHeader
          title="Fuel"
          action={
            <PressableScale onPress={() => router.push("/(tabs)/meals" as any)} accessibilityRole="button" accessibilityLabel="Log a meal" hitSlop={8}>
              <Text variant="caption" tone="accent">Log a meal</Text>
            </PressableScale>
          }
        />
        {calorieGoal > 0 ? (
          <PressableScale
            onPress={() => router.push("/(tabs)/meals" as any)}
            accessibilityRole="button"
            accessibilityLabel={`${todayCalories} of ${calorieGoal} calories eaten, ${caloriesRemaining} remaining`}
            accessibilityHint="Opens Fuel"
          >
            <Surface>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
                <View>
                  <Text variant="metric">{todayCalories.toLocaleString("en-GB")}</Text>
                  <Text variant="caption" tone="muted">of {calorieGoal.toLocaleString("en-GB")} kcal</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text variant="headline" tone="accent">{caloriesRemaining.toLocaleString("en-GB")}</Text>
                  <Text variant="caption" tone="muted">left today</Text>
                </View>
              </View>
              <View style={{ marginTop: space.md }}>
                <ProgressBar progress={calorieProgress} height={8} accessibilityLabel="Calories eaten today" />
              </View>
              <View style={{ flexDirection: "row", gap: space.md, marginTop: space.lg }}>
                {macros.map((m) => (
                  <View key={m.label} style={{ flex: 1, gap: space.xs }}>
                    <Text variant="caption" tone="muted">{m.label}</Text>
                    <Text variant="bodyStrong">
                      {Math.round(m.value)}
                      <Text variant="caption" tone="muted">{m.goal > 0 ? ` / ${m.goal} g` : " g"}</Text>
                    </Text>
                    {m.goal > 0 && (
                      <ProgressBar progress={Math.min(1, m.value / m.goal)} height={4} colors={[m.color, m.color]} accessibilityLabel={`${m.label} progress`} />
                    )}
                  </View>
                ))}
              </View>
              {weekly.average !== null && (
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: space.lg, paddingTop: space.md, borderTopWidth: 1, borderTopColor: UI.border }}>
                  <Text variant="caption" tone="muted">7-day average</Text>
                  <Text variant="caption">
                    {weekly.average.toLocaleString("en-GB")} kcal a day · {weekly.daysLogged} {weekly.daysLogged === 1 ? "day" : "days"} logged
                  </Text>
                </View>
              )}
            </Surface>
          </PressableScale>
        ) : (
          <Surface padding="md">
            <ListRow icon="restaurant" title="Set your calorie target" subtitle="We'll work it out from your profile." onPress={() => router.push("/(tabs)/meals" as any)} />
          </Surface>
        )}

        {tdeeBreakdown && calorieGoal > 0 && (
          <TdeeBreakdownPanel breakdown={tdeeBreakdown} open={showTdeeBreakdown} onToggle={() => setShowTdeeBreakdown((v) => !v)} />
        )}

        {/* Membership */}
        {isTrialActive && (
          <MembershipBanner
            icon="hourglass-top"
            title={`Pro trial: ${daysLeftInTrial} ${daysLeftInTrial === 1 ? "day" : "days"} left`}
            subtitle="Subscribe to keep Pro features."
            action="Subscribe"
            onPress={() => router.push("/subscription" as any)}
          />
        )}
        {hasUsedTrial && !isTrialActive && !isPaid && (
          <MembershipBanner
            icon="workspace-premium"
            title="Your trial has ended"
            subtitle="Subscribe to bring back Pro features."
            action="See plans"
            onPress={() => router.push("/subscription" as any)}
          />
        )}
        {isGuest && (
          <MembershipBanner
            icon="cloud-off"
            title="You're using FytNova as a guest"
            subtitle="Your data stays on this phone. Sign in to back it up."
            action="Sign in"
            onPress={() => router.push("/login" as any)}
          />
        )}

        {/* Explore */}
        <SectionHeader title="Explore" />
        <View style={{ marginHorizontal: -space.xl }}>
          <ExploreGrid
            onPaywall={(feature, icon, tier, desc) =>
              setPaywallFeature({ name: feature.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()), icon, tier, desc })
            }
          />
        </View>
      </Screen>
    </>
  );
}

function IconTile({ icon, color }: { icon: keyof typeof MaterialIcons.glyphMap; color: string }) {
  "use no memo"; // reads the mutable colour palette
  useThemeScheme();
  return (
    <View style={{ width: 44, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(color, 0.14) }}>
      <MaterialIcons name={icon} size={22} color={color} />
    </View>
  );
}

function TodayWorkoutCard({
  workout,
  completion,
  onStart,
  onQuick,
}: {
  workout: any;
  completion: ReturnType<typeof useExerciseCompletion>;
  onStart: () => void;
  onQuick: () => void;
}) {
  "use no memo"; // reads the mutable colour palette
  useThemeScheme();
  const exercises: string[] = (workout.exercises ?? []).map((e: any) => e.name ?? e);
  const today = new Date().toISOString().split("T")[0];
  const done = completion.getCompletedCount(today, exercises);
  const total = exercises.length;
  const progress = total > 0 ? done / total : 0;
  const finished = total > 0 && done === total;

  return (
    <Surface>
      <View style={{ gap: space.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <IconTile icon={finished ? "check" : "fitness-center"} color={finished ? UI.mint : UI.gold} />
          <View style={{ flex: 1 }}>
            <Text variant="headline">{workout.focus}</Text>
            <Text variant="caption" tone="muted">
              {total} {total === 1 ? "exercise" : "exercises"}
              {done > 0 ? ` · ${done} done` : ""}
            </Text>
          </View>
        </View>
        {exercises.length > 0 && (
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {exercises.slice(0, 4).join(" · ")}
            {exercises.length > 4 ? ` · +${exercises.length - 4} more` : ""}
          </Text>
        )}
        {done > 0 && (
          <ProgressBar
            progress={progress}
            height={6}
            colors={finished ? [UI.mint, UI.mint] : undefined}
            accessibilityLabel={`${done} of ${total} exercises done`}
          />
        )}
        <Button label={finished ? "Review today's session" : done > 0 ? "Continue workout" : "Start workout"} icon="play-arrow" onPress={onStart} fullWidth />
        {!finished && <Button label="Short on time? Do just one exercise" variant="ghost" onPress={onQuick} fullWidth />}
      </View>
    </Surface>
  );
}

function TdeeBreakdownPanel({ breakdown, open, onToggle }: { breakdown: TDEEBreakdown; open: boolean; onToggle: () => void }) {
  "use no memo"; // reads the mutable colour palette
  useThemeScheme();
  const rows = [
    { label: "Resting burn (BMR)", value: `${breakdown.bmr} kcal` },
    { label: `Activity: ${breakdown.activityLabel}`, value: `× ${breakdown.activityMultiplier}` },
    { label: "Maintenance", value: `${breakdown.maintenanceTdee} kcal` },
    { label: `Goal: ${breakdown.goalLabel}`, value: breakdown.goalAdjustmentDesc },
  ];
  return (
    <Surface tone="inset" padding="md">
      <PressableScale
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel="How your calorie target was worked out"
        style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}
      >
        <MaterialIcons name="calculate" size={18} color={UI.gold} />
        <Text variant="caption" tone="accent" style={{ flex: 1 }}>How your target was worked out</Text>
        <MaterialIcons name={open ? "expand-less" : "expand-more"} size={20} color={UI.gold} />
      </PressableScale>
      {open && (
        <View style={{ marginTop: space.md, gap: space.sm }}>
          {rows.map((row) => (
            <View key={row.label} style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}>
              <Text variant="caption" tone="muted" style={{ flex: 1 }}>{row.label}</Text>
              <Text variant="caption">{row.value}</Text>
            </View>
          ))}
        </View>
      )}
    </Surface>
  );
}

function MembershipBanner({
  icon,
  title,
  subtitle,
  action,
  onPress,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  subtitle: string;
  action: string;
  onPress: () => void;
}) {
  "use no memo"; // reads the mutable colour palette
  useThemeScheme();
  return (
    <Surface padding="md">
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <MaterialIcons name={icon} size={20} color={UI.gold} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{title}</Text>
          <Text variant="caption" tone="muted">{subtitle}</Text>
        </View>
        <PressableScale
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={action}
          style={{ paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: withAlpha(UI.gold, 0.14) }}
        >
          <Text variant="caption" tone="accent">{action}</Text>
        </PressableScale>
      </View>
    </Surface>
  );
}

function WelcomeScreen({ onStart }: { onStart: () => void }) {
  return (
    <View style={{ flex: 1, backgroundColor: UI.bg }}>
      <ImageBackground source={{ uri: WELCOME_BG }} style={{ flex: 1 }} resizeMode="cover">
        <LinearGradient
          colors={["rgba(7,9,13,0.35)", "rgba(7,9,13,0.85)", UI.bg]}
          style={{ flex: 1, justifyContent: "flex-end", padding: space.xxl, paddingBottom: 64, gap: space.lg }}
        >
          <Image source={{ uri: APP_LOGO }} style={{ width: 64, height: 64, borderRadius: radius.lg }} accessibilityIgnoresInvertColors />
          <Text variant="display" accessibilityRole="header">FytNova</Text>
          <Text variant="body" tone="muted">Train, refuel and rest with a companion that grows with you.</Text>
          <Button label="Get started" icon="arrow-forward" onPress={onStart} fullWidth accessibilityHint="Sign in or create an account" />
        </LinearGradient>
      </ImageBackground>
    </View>
  );
}

function XPOverlay() {
  const { toast, dismissToast, showConfetti, dismissConfetti } = useXP();
  return (
    <>
      <XPToast
        visible={toast.visible}
        xp={toast.xp}
        label={toast.label}
        levelUp={toast.levelUp}
        newLevel={toast.newLevel}
        onDismiss={dismissToast}
      />
      <ConfettiCelebration visible={showConfetti} onComplete={dismissConfetti} />
    </>
  );
}

export default function HomeScreen() {
  return (
    <ErrorBoundary fallbackScreen="Dashboard">
      <HomeScreenContent />
      <XPOverlay />
    </ErrorBoundary>
  );
}
