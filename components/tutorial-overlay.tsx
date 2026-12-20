/**
 * TutorialOverlay
 * A full-screen walkthrough shown once to first-time users after they land on the dashboard.
 * Updated for the 4-tab layout: Home, Train, Nutrition, Profile.
 * Walks through 5 slides covering each tab, key features, and tips.
 * Dismissed permanently via AsyncStorage flag "@tutorial_complete".
 */
import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet, Dimensions,
  Animated, Modal, ScrollView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { UI, SF } from "@/constants/ui-colors";

const { width: W, height: H } = Dimensions.get("window");

interface TutorialSlide {
  iconName: React.ComponentProps<typeof MaterialIcons>["name"];
  tab: string;
  title: string;
  body: string;
  features: { label: string; tier: "free" | "basic" | "pro" }[];
  tip?: string;
}

const SLIDES: TutorialSlide[] = [
  {
    iconName: "dashboard",
    tab: "Home",
    title: "Your Day at a Glance",
    body: "Home shows what matters today: your companion, today's session and how your eating is going. Pull down to refresh.",
    features: [
      { label: "Your companion and level", tier: "free" },
      { label: "Today's workout with one-tap start", tier: "free" },
      { label: "Calories and macros for today", tier: "free" },
      { label: "Search and profile at the top right", tier: "free" },
    ],
    tip: "Short on time? Tap \"Do just one exercise\" and we'll pick one for you.",
  },
  {
    iconName: "fitness-center",
    tab: "Train",
    title: "Your AI Workout Plans",
    body: "The Train tab holds your personalised AI workout schedule. Tap any exercise for instructions, start the Voice Coach Timer for guided sets, and track your progress with analytics and personal records.",
    features: [
      { label: "AI-generated workout plans", tier: "basic" },
      { label: "Voice Coach Timer with audio cues", tier: "basic" },
      { label: "Exercise form demonstrations", tier: "free" },
      { label: "Workout analytics & strength charts", tier: "basic" },
      { label: "Personal records tracking", tier: "free" },
    ],
    tip: "Use the Voice Coach Timer during your workout — it calls out form cues and counts down rest periods for you.",
  },
  {
    iconName: "restaurant",
    tab: "Fuel",
    title: "Smart Meal Planning",
    body: "The Fuel tab manages your meals, calories, and pantry. Log meals with the AI calorie scanner, follow your AI meal plan, and use the Smart Pantry to track what's in your kitchen.",
    features: [
      { label: "AI calorie estimation from photos", tier: "free" },
      { label: "AI-generated 7-day meal plans", tier: "basic" },
      { label: "Smart Pantry with expiry alerts", tier: "free" },
      { label: "Macro tracking & daily targets", tier: "free" },
      { label: "Cook Again shortcuts", tier: "free" },
    ],
    tip: "Snap a photo of any meal to instantly estimate calories and macros — no manual entry needed.",
  },
  {
    iconName: "insights",
    tab: "Progress & Companion",
    title: "See Your Progress",
    body: "Progress gathers your body trends, photos, workout history and reports. Companion is where your creature grows as you train and rest.",
    features: [
      { label: "Body trends and progress photos", tier: "basic" },
      { label: "Workout history, calendar and achievements", tier: "free" },
      { label: "Weekly reports", tier: "free" },
      { label: "XP and your companion's evolution", tier: "free" },
    ],
    tip: "Rest days count. Missing a day never hurts your companion.",
  },
  {
    iconName: "bolt",
    tab: "Get Started",
    title: "Maximise Your Results",
    body: "Consistency is everything. Complete your daily workout, log your meals, and check in with the AI Coach weekly. Users who log consistently for 4+ weeks see significantly better results.",
    features: [
      { label: "Complete today's workout", tier: "free" },
      { label: "Log all meals daily", tier: "free" },
      { label: "Weekly AI Coach check-in", tier: "basic" },
      { label: "Bi-weekly progress photos", tier: "free" },
      { label: "Enable smart reminders", tier: "free" },
    ],
    tip: "Enable Smart Reminders in Settings to get intelligent nudges based on your schedule and streak.",
  },
];

const TIER_COLORS: Record<string, string> = {
  free:  SF.emerald,
  basic: SF.teal,
  pro:   SF.gold,
};

const TIER_LABELS: Record<string, string> = {
  free:  "FREE",
  basic: "BASIC",
  pro:   "PRO",
};

interface Props {
  visible: boolean;
  onDismiss: () => void;
}

export function TutorialOverlay({ visible, onDismiss }: Props) {
  const [slideIndex, setSlideIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  function goTo(index: number) {
    Animated.sequence([
      Animated.timing(fadeAnim, { toValue: 0, duration: 120, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
    setSlideIndex(index);
  }

  function handleNext() {
    if (slideIndex < SLIDES.length - 1) {
      goTo(slideIndex + 1);
    } else {
      onDismiss();
    }
  }

  function handlePrev() {
    if (slideIndex > 0) goTo(slideIndex - 1);
  }

  const slide = SLIDES[slideIndex];
  const isLast = slideIndex === SLIDES.length - 1;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* Progress dots */}
          <View style={styles.dotsRow}>
            {SLIDES.map((_, i) => (
              <TouchableOpacity key={i} onPress={() => goTo(i)}>
                <View style={[styles.dot, i === slideIndex && styles.dotActive]} />
              </TouchableOpacity>
            ))}
          </View>

          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <Animated.View style={{ opacity: fadeAnim }}>
              {/* Icon + tab */}
              <View style={styles.iconRow}>
                <View style={styles.iconCircle}>
                  <MaterialIcons name={slide.iconName} size={26} color={SF.gold} />
                </View>
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{slide.tab.toUpperCase()}</Text>
                </View>
              </View>

              {/* Title */}
              <Text style={styles.slideTitle}>{slide.title}</Text>

              {/* Body */}
              <Text style={styles.slideBody}>{slide.body}</Text>

              {/* Features */}
              <View style={styles.featureBlock}>
                {slide.features.map((f, i) => (
                  <View key={i} style={styles.featureRow}>
                    <MaterialIcons name="check-circle" size={15} color={TIER_COLORS[f.tier]} />
                    <Text style={styles.featureLabel}>{f.label}</Text>
                    <View style={[styles.tierBadge, { backgroundColor: TIER_COLORS[f.tier] + "22", borderColor: TIER_COLORS[f.tier] + "55" }]}>
                      <Text style={[styles.tierBadgeText, { color: TIER_COLORS[f.tier] }]}>{TIER_LABELS[f.tier]}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Tip */}
              {slide.tip && (
                <View style={styles.tipBox}>
                  <MaterialIcons name="lightbulb" size={16} color={SF.gold2} style={{ marginTop: 1 }} />
                  <Text style={styles.tipText}>{slide.tip}</Text>
                </View>
              )}
            </Animated.View>
          </ScrollView>

          {/* Navigation */}
          <View style={styles.navRow}>
            <TouchableOpacity
              style={[styles.navBtn, slideIndex === 0 && styles.navBtnDisabled]}
              onPress={handlePrev}
              disabled={slideIndex === 0}
            >
              <Text style={[styles.navBtnText, slideIndex === 0 && { color: SF.muted }]}>Back</Text>
            </TouchableOpacity>

            <Text style={styles.counter}>{slideIndex + 1} / {SLIDES.length}</Text>

            <TouchableOpacity style={[styles.navBtn, styles.navBtnPrimary]} onPress={handleNext}>
              <Text style={styles.navBtnPrimaryText}>{isLast ? "Let's Go!" : "Next"}</Text>
            </TouchableOpacity>
          </View>

          {/* Skip */}
          <TouchableOpacity style={styles.skipBtn} onPress={onDismiss}>
            <Text style={styles.skipText}>Skip tutorial</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

/**
 * Hook: returns whether the tutorial should be shown and a dismiss handler.
 * Reads/writes "@tutorial_complete" from AsyncStorage.
 */
export function useTutorial() {
  const [showTutorial, setShowTutorial] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("@tutorial_complete").then(val => {
      if (!val) setShowTutorial(true);
    });
  }, []);

  async function dismissTutorial() {
    await AsyncStorage.setItem("@tutorial_complete", "true");
    setShowTutorial(false);
  }

  return { showTutorial, dismissTutorial };
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "flex-end" },
  sheet: { backgroundColor: SF.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 20, paddingBottom: 32, maxHeight: H * 0.88, borderTopWidth: 1, borderColor: SF.border },
  dotsRow: { flexDirection: "row", justifyContent: "center", gap: 6, marginBottom: 20, paddingHorizontal: 24 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: SF.muted },
  dotActive: { width: 24, backgroundColor: SF.gold },
  content: { paddingHorizontal: 24, paddingBottom: 8 },
  iconRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
  iconCircle: { width: 48, height: 48, borderRadius: 14, backgroundColor: UI.goldAlpha12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: SF.border },
  tabBadge: { backgroundColor: UI.borderGold, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: SF.border },
  tabBadgeText: { color: SF.gold, fontFamily: "DMSans_700Bold", fontSize: 11, letterSpacing: 1.5 },
  slideTitle: { color: SF.fg, fontFamily: "BebasNeue_400Regular", fontSize: 24, lineHeight: 30, marginBottom: 10 },
  slideBody: { color: SF.muted, fontFamily: "DMSans_400Regular", fontSize: 14, lineHeight: 22, marginBottom: 16 },
  featureBlock: { backgroundColor: SF.surface, borderRadius: 14, padding: 14, gap: 10, marginBottom: 14, borderWidth: 1, borderColor: SF.border },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  featureLabel: { color: SF.fg, fontFamily: "DMSans_400Regular", fontSize: 13, flex: 1 },
  tierBadge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1 },
  tierBadgeText: { fontFamily: "DMSans_700Bold", fontSize: 9, letterSpacing: 0.8 },
  tipBox: { flexDirection: "row", backgroundColor: UI.dim, borderRadius: 12, padding: 12, gap: 8, borderWidth: 1, borderColor: UI.goldAlpha20 },
  tipText: { color: SF.gold3, fontFamily: "DMSans_400Regular", fontSize: 13, lineHeight: 19, flex: 1 },
  navRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 24, marginTop: 16 },
  navBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: SF.border },
  navBtnDisabled: { opacity: 0.3 },
  navBtnText: { color: SF.fg, fontFamily: "DMSans_600SemiBold", fontSize: 14 },
  navBtnPrimary: { backgroundColor: SF.gold, borderColor: SF.gold },
  navBtnPrimaryText: { color: SF.bg, fontFamily: "DMSans_700Bold", fontSize: 14 },
  counter: { color: SF.muted, fontFamily: "DMSans_400Regular", fontSize: 13 },
  skipBtn: { alignItems: "center", marginTop: 12 },
  skipText: { color: SF.muted, fontFamily: "DMSans_400Regular", fontSize: 13, textDecorationLine: "underline" },
});
