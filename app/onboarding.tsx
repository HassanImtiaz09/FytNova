/** First run: four short questions, then Home with a plan ready. */
import React, { useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CompanionEgg } from "@/components/companion/companion-egg";
import { Button, ChoiceRow, Header, Heading, Notice, Screen, SegmentBar, Text, type ChoiceRowProps } from "@/components/ds";
import { ScreenErrorBoundary } from "@/components/error-boundary";
import { BodyDetailsForm, TargetSummary } from "@/components/nutrition/food-target-form";
import { DayPicker } from "@/components/training/day-picker";
import { GuestWorkoutsNotice } from "@/components/training/guest-workouts-notice";
import { space } from "@/design/tokens";
import { useAuth } from "@/hooks/use-auth";
import { useCalories } from "@/lib/calorie-context";
import { useGuestAuth } from "@/lib/guest-auth";
import { NO_DETAILS, estimateTarget, withCalories, type BodyDetails } from "@/lib/nutrition/food-target";
import { earlierAnswers, useSaveProfile } from "@/lib/profile/use-save-profile";
import { planStore } from "@/lib/training/runtime";
import { DEFAULT_DAYS, GOALS, PLACES, STYLE_FOR, buildStarterPlan, type Goal, type Place } from "@/lib/training/starter-plans";
import { usePlan } from "@/lib/training/training-provider";

type Icon = ChoiceRowProps["icon"];

const GOAL_ICONS: Record<Goal, Icon> = { build_muscle: "fitness-center", lose_fat: "directions-run", maintain: "favorite-border", athletic: "trending-up" };
const PLACE_ICONS: Record<Place, Icon> = { gym: "apartment", dumbbells: "home", none: "accessibility-new" };

const STEPS = [
  { title: "What moves you?", detail: "Choose what you want to work towards." },
  { title: "Where do you train?", detail: "Your plan uses only what you have there." },
  { title: "Make time for you.", detail: "Choose a realistic week. You can swap days whenever you like." },
  { title: "Fuel your way.", detail: "Would you like a daily calorie target? You can log meals without one." },
];

export default function FirstRunScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { clearGuest } = useGuestAuth();
  const { ready } = usePlan();
  const { saveTarget } = useCalories();
  const saveProfile = useSaveProfile();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [weekdays, setWeekdays] = useState(DEFAULT_DAYS);
  const [wantsTarget, setWantsTarget] = useState<boolean | null>(null);
  const [body, setBody] = useState<BodyDetails>(NO_DETAILS);
  const [ownCalories, setOwnCalories] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState(false);

  const estimate = wantsTarget && goal ? estimateTarget(body, goal) : null;
  const target = estimate && ownCalories !== null ? withCalories(estimate, ownCalories) : estimate;
  const answered = [goal !== null, place !== null, true, wantsTarget === false || target !== null][step];
  const isLast = step === STEPS.length - 1;

  const goBack = () => {
    if (step > 0) setStep(step - 1);
    else if (isAuthenticated) router.replace("/(tabs)/you" as never);
    else clearGuest().then(() => router.replace("/login" as never));
  };
  useEffect(() => {
    if (step === 0) return;
    const { remove } = BackHandler.addEventListener("hardwareBackPress", () => {
      setStep(step - 1);
      return true;
    });
    return remove;
  }, [step]);

  const finish = async () => {
    if (!goal || !place) return;
    setSaving(true);
    setProblem(false);
    try {
      await saveProfile({
        goal,
        workoutStyle: STYLE_FOR[place],
        daysPerWeek: weekdays.length,
        ...(target ? { body: target.details, calorieTarget: target.calories } : null),
      });
      // Never in place of a plan that is there, such as one from another phone.
      if (!planStore.getState().plan) await planStore.savePlan({ schedule: buildStarterPlan({ goal, place, weekdays }) });
      if (target) await saveTarget(target);
      await AsyncStorage.setItem("@onboarding_complete", "true");
      router.replace("/(tabs)" as never);
    } catch {
      setProblem(true);
      setSaving(false);
    }
  };

  /** A guest who brought a plan along has answered these questions before. */
  const skipIfAnswered = async () => {
    const answers = await earlierAnswers();
    if (!answers.goal || !planStore.getState().plan) return;
    await saveProfile(answers);
    router.replace("/(tabs)" as never);
  };

  const { title, detail } = STEPS[step];
  return (
    <ScreenErrorBoundary screenName="onboarding">
      <Screen
        key={step} // Each question starts at the top.
        header={
          <View style={{ gap: space.sm, paddingBottom: space.sm }}>
            <Header back onBack={goBack} title={`Step ${step + 1} of ${STEPS.length}`} />
            <SegmentBar segments={STEPS.map((_, i) => (i <= step ? "done" : "open"))} accessibilityLabel="Questions" />
          </View>
        }
        footer={
          <Button
            label={!isLast ? "Continue" : target ? `Finish with ${target.calories.toLocaleString("en-GB")} kcal` : "Finish"}
            trailingIcon="chevron-right"
            onPress={isLast ? finish : () => setStep(step + 1)}
            disabled={!answered || !ready}
            loading={saving}
            fullWidth
          />
        }
      >
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.md }}>
          <View style={{ flex: 1, gap: space.xs }}>
            <Heading>{title}</Heading>
            <Text tone="muted">{detail}</Text>
          </View>
          <CompanionEgg size={84} />
        </View>
        {problem ? <Notice tone="warning" title="Your answers were not saved" body="Check your connection and try again." /> : null}

        {step === 0 ? <GuestWorkoutsNotice onAdded={() => skipIfAnswered().catch(() => {})} /> : null}
        {step === 0 ? (
          <Answers>
            {GOALS.map(({ key, label }) => (
              <ChoiceRow key={key} label={label} icon={GOAL_ICONS[key]} selected={goal === key} onPress={() => setGoal(key)} />
            ))}
          </Answers>
        ) : null}

        {step === 1 ? (
          <Answers>
            {PLACES.map(({ key, label, detail: what }) => (
              <ChoiceRow key={key} label={label} detail={what} icon={PLACE_ICONS[key]} selected={place === key} onPress={() => setPlace(key)} />
            ))}
          </Answers>
        ) : null}

        {step === 2 ? (
          <>
            <DayPicker value={weekdays} onChange={setWeekdays} />
            <Text variant="label" tone="muted">
              Plans are general guidance, not medical advice. If you have an injury or a health condition, check with a professional first.
            </Text>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Answers>
              <ChoiceRow label="No, thank you" detail="Just log what you eat" icon="restaurant" selected={wantsTarget === false} onPress={() => setWantsTarget(false)} />
              <ChoiceRow label="Yes, work one out" detail="From five details about you" icon="calculate" selected={wantsTarget === true} onPress={() => setWantsTarget(true)} />
            </Answers>
            {wantsTarget ? <BodyDetailsForm value={body} onChange={(details) => { setBody(details); setOwnCalories(null); }} /> : null}
            {target ? <TargetSummary target={target} onChangeCalories={setOwnCalories} /> : null}
          </>
        ) : null}
      </Screen>
    </ScreenErrorBoundary>
  );
}

function Answers({ children }: { children: React.ReactNode }) {
  return <View accessibilityRole="radiogroup" style={{ gap: space.md }}>{children}</View>;
}
