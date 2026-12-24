/**
 * WeeklyGoalRings — Circular progress indicators for weekly fitness goals.
 *
 * Concentric rings that fill with progress toward the weekly targets. Steps
 * and calories only appear when a health app has measured them this week.
 */
import { useState, useCallback, useMemo } from "react";
import { View, Text, TouchableOpacity, Platform } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, { FadeIn } from "react-native-reanimated";
import { useFocusEffect } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import * as Haptics from "expo-haptics";

import { UI, SF } from "@/constants/ui-colors";
import {
  getWeeklyGoals, calculateWeeklyProgress, workoutsThisWeek,
  isGoalTrackingEnabled, measuredThisWeek, type WeeklyGoals,
} from "@/lib/goal-tracking";
import { useTraining } from "@/lib/training/training-provider";
import { useWearable } from "@/lib/wearable-context";

// ── Ring Config ─────────────────────────────────────────────────
interface RingDef {
  key: "steps" | "calories" | "workouts";
  label: string;
  icon: string;
  color: string;
  bgColor: string;
}

const RINGS: RingDef[] = [
  { key: "steps", label: "Steps", icon: "directions-walk", get color() { return UI.green; }, bgColor: "rgba(85,214,176,0.12)" },
  { key: "calories", label: "Calories", icon: "local-fire-department", get color() { return UI.gold; }, get bgColor() { return UI.goldAlpha12; } },
  { key: "workouts", label: "Workouts", icon: "fitness-center", get color() { return UI.sky; }, bgColor: "rgba(124,176,255,0.12)" },
];

// ── Component ───────────────────────────────────────────────────
interface WeeklyGoalRingsProps {
  /** Compact mode: smaller rings, no labels */
  compact?: boolean;
  /** Called when user taps to navigate to weekly-goals screen */
  onPress?: () => void;
}

export function WeeklyGoalRings({ compact = false, onPress }: WeeklyGoalRingsProps) {
  const { past } = useTraining();
  const { history } = useWearable();
  const measured = useMemo(() => measuredThisWeek(history), [history]);
  /** Null while loading, and when goals are switched off. */
  const [goals, setGoals] = useState<WeeklyGoals | null>(null);
  const [expanded, setExpanded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      Promise.all([isGoalTrackingEnabled(), getWeeklyGoals()]).then(([enabled, saved]) => setGoals(enabled ? saved : null), () => {});
    }, []),
  );

  if (!goals || !past) return null;

  const progress = calculateWeeklyProgress(goals, {
    avgDailySteps: measured?.steps ?? 0,
    avgDailyCalories: measured?.calories ?? 0,
    workoutsThisWeek: workoutsThisWeek(past),
  });
  const rings = measured ? RINGS : RINGS.filter((ring) => ring.key === "workouts");
  const size = compact ? 80 : 110;
  const strokeWidth = compact ? 6 : 8;
  const gap = compact ? 7 : 9;

  return (
    <Animated.View entering={FadeIn.duration(300)}>
      <TouchableOpacity
        onPress={() => {
          if (onPress) {
            onPress();
          } else {
            setExpanded(!expanded);
            if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }
        }}
        activeOpacity={0.8}
        style={{
          backgroundColor: SF.surface,
          borderRadius: 16,
          padding: compact ? 12 : 16,
          borderWidth: 1,
          borderColor: SF.border,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          {/* Rings SVG */}
          <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
            <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
              {rings.map((ring, i) => {
                const radius = (size / 2) - strokeWidth / 2 - (i * gap);
                const circumference = 2 * Math.PI * radius;
                const pct = Math.min(100, progress[ring.key].percentage);
                const strokeDashoffset = circumference * (1 - pct / 100);

                return (
                  <React.Fragment key={ring.key}>
                    {/* Background track */}
                    <Circle
                      cx={size / 2}
                      cy={size / 2}
                      r={radius}
                      stroke={ring.bgColor}
                      strokeWidth={strokeWidth}
                      fill="none"
                    />
                    {/* Progress arc */}
                    <Circle
                      cx={size / 2}
                      cy={size / 2}
                      r={radius}
                      stroke={ring.color}
                      strokeWidth={strokeWidth}
                      fill="none"
                      strokeDasharray={`${circumference} ${circumference}`}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="round"
                      rotation={-90}
                      origin={`${size / 2}, ${size / 2}`}
                    />
                  </React.Fragment>
                );
              })}
            </Svg>
            {/* Center label */}
            <View style={{ position: "absolute", alignItems: "center" }}>
              <Text style={{
                color: SF.fg,
                fontFamily: "DMSans_700Bold",
                fontSize: compact ? 14 : 18,
              }}>
                {Math.round(rings.reduce((sum, ring) => sum + progress[ring.key].percentage, 0) / rings.length)}%
              </Text>
              {!compact && (
                <Text style={{ color: SF.muted, fontSize: 9, fontFamily: "DMSans_400Regular" }}>
                  Weekly
                </Text>
              )}
            </View>
          </View>

          {/* Stats Column */}
          <View style={{ flex: 1, gap: compact ? 4 : 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: compact ? 0 : 2 }}>
              <Text style={{ color: SF.fg, fontFamily: "DMSans_700Bold", fontSize: compact ? 13 : 15 }}>
                Weekly Goals
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Text style={{ color: SF.muted, fontSize: 10 }}>
                  {progress.daysRemaining}d left
                </Text>
                <MaterialIcons name="chevron-right" size={16} color={SF.muted} />
              </View>
            </View>

            {rings.map(ring => {
              const data = progress[ring.key];
              return (
                <View key={ring.key} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <MaterialIcons name={ring.icon as any} size={14} color={ring.color} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                      <Text style={{ color: SF.fg, fontFamily: "DMSans_600SemiBold", fontSize: 12 }}>
                        {ring.label}
                      </Text>
                      <Text style={{ color: data.percentage >= 100 ? ring.color : SF.muted, fontFamily: "DMSans_700Bold", fontSize: 11 }}>
                        {data.percentage >= 100 ? "Done!" : `${data.current}/${data.target}`}
                      </Text>
                    </View>
                    {/* Mini progress bar */}
                    <View style={{
                      height: 3, borderRadius: 1.5, backgroundColor: ring.bgColor, marginTop: 3,
                    }}>
                      <View style={{
                        height: 3, borderRadius: 1.5, backgroundColor: ring.color,
                        width: `${Math.min(100, data.percentage)}%`,
                      }} />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Expanded detail (optional) */}
        {expanded && !compact && (
          <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: SF.border }}>
            <Text style={{ color: SF.muted, fontSize: 11, textAlign: "center" }}>
              Week: {progress.weekStart} — {progress.weekEnd} · Day {progress.daysElapsed}/7
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

// Need React import for JSX.Fragment
import React from "react";
