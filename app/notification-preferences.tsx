import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  StyleSheet,
  Platform,
  Modal, ImageBackground} from "react-native";
import * as Notifications from "expo-notifications";
import { ScreenContainer } from "@/components/screen-container";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FeatureGate } from "@/components/feature-gate";
import {
  requestNotificationPermissions,
  scheduleWorkoutReminder,
  scheduleMealLogReminder,
  scheduleDailyCheckInReminder,
  cancelAllReminders,
  setAICoachReminderEnabled,
  scheduleMealTimeReminders,
  cancelMealTimeReminders,
  scheduleWaterReminder,
  cancelWaterReminder,
  setWeeklyRecapEnabled,
  scheduleProgressPhotoReminder,
  cancelProgressPhotoReminder,
  getProgressPhotoReminderSettings,
} from "@/lib/notifications";
import {
  getWeeklyNutritionEnabled,
  setWeeklyNutritionEnabled,
} from "@/lib/weekly-nutrition-notification";
import { GOLDEN_PRIMARY, GOLDEN_OVERLAY_STYLE } from "@/constants/golden-backgrounds";
import { a11yButton, a11yHeader, a11yImage, a11yProgress, a11ySwitch, A11Y_LABELS } from "@/lib/accessibility";
import { UI } from "@/constants/ui-colors";

const PREF_KEY = "@notif_preferences";

interface NotifPrefs {
  workoutEnabled: boolean;
  workoutHour: number;
  workoutMinute: number;
  mealEnabled: boolean;
  mealHour: number;
  mealMinute: number;
  checkinEnabled: boolean;
  checkinHour: number;
  checkinMinute: number;
  aiCoachEnabled: boolean;
  aiCoachHour: number;
  aiCoachMinute: number;
  mealTimesEnabled: boolean;
  breakfastHour: number;
  breakfastMinute: number;
  lunchHour: number;
  lunchMinute: number;
  dinnerHour: number;
  dinnerMinute: number;
  waterEnabled: boolean;
  waterIntervalHours: number;
  weeklyRecapEnabled: boolean;
  weeklyRecapHour: number;
  weeklyRecapMinute: number;
  weeklyNutritionEnabled: boolean;
  progressPhotoFrequency: "daily" | "weekly" | "off";
  progressPhotoHour: number;
  progressPhotoMinute: number;
  progressPhotoWeekday: number;
}

const DEFAULT_PREFS: NotifPrefs = {
  workoutEnabled: true,
  workoutHour: 8,
  workoutMinute: 0,
  mealEnabled: true,
  mealHour: 12,
  mealMinute: 30,
  checkinEnabled: true,
  checkinHour: 7,
  checkinMinute: 0,
  aiCoachEnabled: true,
  aiCoachHour: 19,
  aiCoachMinute: 0,
  mealTimesEnabled: true,
  breakfastHour: 8,
  breakfastMinute: 0,
  lunchHour: 12,
  lunchMinute: 30,
  dinnerHour: 18,
  dinnerMinute: 30,
  waterEnabled: true,
  waterIntervalHours: 2,
  weeklyRecapEnabled: true,
  weeklyRecapHour: 19,
  weeklyRecapMinute: 0,
  weeklyNutritionEnabled: true,
  progressPhotoFrequency: "off" as const,
  progressPhotoHour: 9,
  progressPhotoMinute: 0,
  progressPhotoWeekday: 2,
};

function formatTime(hour: number, minute: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  const m = minute.toString().padStart(2, "0");
  const ampm = hour < 12 ? "AM" : "PM";
  return `${h}:${m} ${ampm}`;
}

interface TimePickerModalProps {
  visible: boolean;
  hour: number;
  minute: number;
  title: string;
  onConfirm: (hour: number, minute: number) => void;
  onCancel: () => void;
}

function TimePickerModal({ visible, hour, minute, title, onConfirm, onCancel }: TimePickerModalProps) {
  const [selectedHour, setSelectedHour] = useState(hour);
  const [selectedMinute, setSelectedMinute] = useState(minute);

  useEffect(() => {
    setSelectedHour(hour);
    setSelectedMinute(minute);
  }, [hour, minute, visible]);

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = [0, 15, 30, 45];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{title}</Text>

          <View style={styles.pickerRow}>
            {/* Hour picker */}
            <View style={styles.pickerCol}>
              <Text style={styles.pickerLabel}>Hour</Text>
              <ScrollView style={styles.pickerScroll} showsVerticalScrollIndicator={false}>
                {hours.map((h) => (
                  <TouchableOpacity
                    key={h}
                    style={[styles.pickerItem, selectedHour === h && styles.pickerItemActive]}
                    onPress={() => setSelectedHour(h)}
                  >
                    <Text style={[styles.pickerItemText, selectedHour === h && styles.pickerItemTextActive]}>
                      {h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Minute picker */}
            <View style={styles.pickerCol}>
              <Text style={styles.pickerLabel}>Minute</Text>
              <ScrollView style={styles.pickerScroll} showsVerticalScrollIndicator={false}>
                {minutes.map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[styles.pickerItem, selectedMinute === m && styles.pickerItemActive]}
                    onPress={() => setSelectedMinute(m)}
                  >
                    <Text style={[styles.pickerItemText, selectedMinute === m && styles.pickerItemTextActive]}>
                      :{m.toString().padStart(2, "0")}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>

          <Text style={styles.previewTime}>
            Selected: {formatTime(selectedHour, selectedMinute)}
          </Text>

          <View style={styles.modalBtns}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onCancel}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() => onConfirm(selectedHour, selectedMinute)}
            >
              <Text style={styles.confirmBtnText}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function NotificationPreferencesScreen() {
  const router = useRouter();
  const [prefs, setPrefs] = useState<NotifPrefs>(DEFAULT_PREFS);
  const [saving, setSaving] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [activePicker, setActivePicker] = useState<"workout" | "meal" | "checkin" | "aiCoach" | "breakfast" | "lunch" | "dinner" | "weeklyRecap" | "progressPhoto" | null>(null);

  useEffect(() => {
    loadPrefs();
    checkPermission();
  }, []);

  const checkPermission = async () => {
    if (Platform.OS === "web") return;
    const { status } = await Notifications.getPermissionsAsync();
    setHasPermission(status === "granted");
  };

  const loadPrefs = async () => {
    try {
      const stored = await AsyncStorage.getItem(PREF_KEY);
      if (stored) setPrefs(JSON.parse(stored));
    } catch {}
  };

  const savePrefs = async (newPrefs: NotifPrefs) => {
    setSaving(true);
    try {
      await AsyncStorage.setItem(PREF_KEY, JSON.stringify(newPrefs));

      if (!hasPermission) {
        const granted = await requestNotificationPermissions();
        setHasPermission(granted);
        if (!granted) {
          Alert.alert(
            "Notifications Disabled",
            "Please enable notifications in your device settings to receive reminders.",
            [{ text: "OK" }]
          );
          setSaving(false);
          return;
        }
      }

      // Reschedule based on new preferences
      if (newPrefs.workoutEnabled) {
        await scheduleWorkoutReminder(newPrefs.workoutHour, newPrefs.workoutMinute);
      }
      if (newPrefs.mealEnabled) {
        await scheduleMealLogReminder(newPrefs.mealHour, newPrefs.mealMinute);
      }
      if (newPrefs.checkinEnabled) {
        await scheduleDailyCheckInReminder(newPrefs.checkinHour, newPrefs.checkinMinute);
      }
      await setAICoachReminderEnabled(newPrefs.aiCoachEnabled, newPrefs.aiCoachHour, newPrefs.aiCoachMinute);
      await setWeeklyRecapEnabled(newPrefs.weeklyRecapEnabled, newPrefs.weeklyRecapHour, newPrefs.weeklyRecapMinute);

      // Progress photo reminders
      if (newPrefs.progressPhotoFrequency !== "off") {
        await scheduleProgressPhotoReminder(
          newPrefs.progressPhotoFrequency,
          newPrefs.progressPhotoHour,
          newPrefs.progressPhotoMinute,
          newPrefs.progressPhotoWeekday,
        );
      } else {
        await cancelProgressPhotoReminder();
      }

      // Meal-time reminders
      if (newPrefs.mealTimesEnabled) {
        await scheduleMealTimeReminders(
          newPrefs.breakfastHour, newPrefs.breakfastMinute,
          newPrefs.lunchHour, newPrefs.lunchMinute,
          newPrefs.dinnerHour, newPrefs.dinnerMinute,
        );
      } else {
        await cancelMealTimeReminders();
      }

      // Water reminder
      if (newPrefs.waterEnabled) {
        await scheduleWaterReminder(newPrefs.waterIntervalHours);
      } else {
        await cancelWaterReminder();
      }

      Alert.alert("✅ Saved", "Your notification preferences have been updated.");
    } catch (e) {
      Alert.alert("Error", "Could not save preferences. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const toggleNotif = async (type: "workout" | "meal" | "checkin" | "aiCoach" | "mealTimes" | "water" | "weeklyRecap") => {
    const updated = { ...prefs };
    if (type === "workout") updated.workoutEnabled = !prefs.workoutEnabled;
    if (type === "meal") updated.mealEnabled = !prefs.mealEnabled;
    if (type === "checkin") updated.checkinEnabled = !prefs.checkinEnabled;
    if (type === "aiCoach") updated.aiCoachEnabled = !prefs.aiCoachEnabled;
    if (type === "mealTimes") updated.mealTimesEnabled = !prefs.mealTimesEnabled;
    if (type === "water") updated.waterEnabled = !prefs.waterEnabled;
    if (type === "weeklyRecap") updated.weeklyRecapEnabled = !prefs.weeklyRecapEnabled;
    setPrefs(updated);
    await savePrefs(updated);
  };

  const handleTimeConfirm = async (hour: number, minute: number) => {
    const updated = { ...prefs };
    if (activePicker === "workout") {
      updated.workoutHour = hour;
      updated.workoutMinute = minute;
    } else if (activePicker === "meal") {
      updated.mealHour = hour;
      updated.mealMinute = minute;
    } else if (activePicker === "checkin") {
      updated.checkinHour = hour;
      updated.checkinMinute = minute;
    } else if (activePicker === "aiCoach") {
      updated.aiCoachHour = hour;
      updated.aiCoachMinute = minute;
    } else if (activePicker === "weeklyRecap") {
      updated.weeklyRecapHour = hour;
      updated.weeklyRecapMinute = minute;
    } else if (activePicker === "progressPhoto") {
      updated.progressPhotoHour = hour;
      updated.progressPhotoMinute = minute;
    } else if (activePicker === "breakfast") {
      updated.breakfastHour = hour;
      updated.breakfastMinute = minute;
    } else if (activePicker === "lunch") {
      updated.lunchHour = hour;
      updated.lunchMinute = minute;
    } else if (activePicker === "dinner") {
      updated.dinnerHour = hour;
      updated.dinnerMinute = minute;
    }
    setPrefs(updated);
    setActivePicker(null);
    await savePrefs(updated);
  };

  const handleRequestPermission = async () => {
    const granted = await requestNotificationPermissions();
    setHasPermission(granted);
    if (granted) {
      Alert.alert("✅ Notifications Enabled", "You'll now receive reminders from FytNova.");
    } else {
      Alert.alert(
        "Permission Required",
        "Please go to Settings → Notifications → FytNova and enable notifications.",
        [{ text: "OK" }]
      );
    }
  };

  return (
    <ImageBackground source={{ uri: GOLDEN_PRIMARY }} style={{ flex: 1 }} resizeMode="cover">
    <FeatureGate feature="notification_preferences" message="Customize your workout and meal reminder times. Available on Basic plan and above.">
    <ScreenContainer edges={["top", "left", "right"]} containerClassName="bg-black">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} {...a11yButton(A11Y_LABELS.backButton)}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Notification Preferences</Text>
          <Text style={styles.headerSub}>Choose when FytNova reminds you</Text>
        </View>

        {/* Permission Banner */}
        {!hasPermission && Platform.OS !== "web" && (
          <TouchableOpacity style={styles.permBanner} onPress={handleRequestPermission}>
            <Text style={styles.permBannerIcon}>🔔</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.permBannerTitle}>Enable Notifications</Text>
              <Text style={styles.permBannerSub}>Tap to allow FytNova to send you reminders</Text>
            </View>
            <Text style={styles.permBannerArrow}>→</Text>
          </TouchableOpacity>
        )}

        {/* Workout Reminder */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>💪</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Workout Reminder</Text>
              <Text style={styles.sectionSub}>Daily nudge to complete your workout</Text>
            </View>
            <Switch
              value={prefs.workoutEnabled}
              onValueChange={() => toggleNotif("workout")}
              trackColor={{ false: "#333", true: UI.gold }}
              thumbColor={prefs.workoutEnabled ? "#fff" : "#888"}
            />
          </View>
          {prefs.workoutEnabled && (
            <TouchableOpacity
              style={styles.timeRow}
              onPress={() => setActivePicker("workout")}
            >
              <Text style={styles.timeLabel}>Reminder Time</Text>
              <View style={styles.timeValue}>
                <Text style={styles.timeValueText}>
                  {formatTime(prefs.workoutHour, prefs.workoutMinute)}
                </Text>
                <Text style={styles.timeEditIcon}>✏️</Text>
              </View>
            </TouchableOpacity>
          )}
        </View>

        {/* Meal Log Reminder */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>🥗</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Meal Log Reminder</Text>
              <Text style={styles.sectionSub}>Nudge to log your meals and track nutrition</Text>
            </View>
            <Switch
              value={prefs.mealEnabled}
              onValueChange={() => toggleNotif("meal")}
              trackColor={{ false: "#333", true: UI.gold }}
              thumbColor={prefs.mealEnabled ? "#fff" : "#888"}
            />
          </View>
          {prefs.mealEnabled && (
            <TouchableOpacity
              style={styles.timeRow}
              onPress={() => setActivePicker("meal")}
            >
              <Text style={styles.timeLabel}>Reminder Time</Text>
              <View style={styles.timeValue}>
                <Text style={styles.timeValueText}>
                  {formatTime(prefs.mealHour, prefs.mealMinute)}
                </Text>
                <Text style={styles.timeEditIcon}>✏️</Text>
              </View>
            </TouchableOpacity>
          )}
        </View>

        {/* Daily Check-In Reminder */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>📸</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Daily Check-In</Text>
              <Text style={styles.sectionSub}>Reminder to take your daily progress photo</Text>
            </View>
            <Switch
              value={prefs.checkinEnabled}
              onValueChange={() => toggleNotif("checkin")}
              trackColor={{ false: "#333", true: UI.gold }}
              thumbColor={prefs.checkinEnabled ? "#fff" : "#888"}
            />
          </View>
          {prefs.checkinEnabled && (
            <TouchableOpacity
              style={styles.timeRow}
              onPress={() => setActivePicker("checkin")}
            >
              <Text style={styles.timeLabel}>Reminder Time</Text>
              <View style={styles.timeValue}>
                <Text style={styles.timeValueText}>
                  {formatTime(prefs.checkinHour, prefs.checkinMinute)}
                </Text>
                <Text style={styles.timeEditIcon}>✏️</Text>
              </View>
            </TouchableOpacity>
          )}
        </View>

        {/* Meal-Time Reminders */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>🍽️</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Meal-Time Reminders</Text>
              <Text style={styles.sectionSub}>Get notified at breakfast, lunch, and dinner</Text>
            </View>
            <Switch
              value={prefs.mealTimesEnabled}
              onValueChange={() => toggleNotif("mealTimes")}
              trackColor={{ false: "#333", true: UI.gold }}
              thumbColor={prefs.mealTimesEnabled ? "#fff" : "#888"}
            />
          </View>
          {prefs.mealTimesEnabled && (
            <>
              <TouchableOpacity style={styles.timeRow} onPress={() => setActivePicker("breakfast")}>
                <Text style={styles.timeLabel}>🍳 Breakfast</Text>
                <View style={styles.timeValue}>
                  <Text style={styles.timeValueText}>{formatTime(prefs.breakfastHour, prefs.breakfastMinute)}</Text>
                  <Text style={styles.timeEditIcon}>✏️</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity style={styles.timeRow} onPress={() => setActivePicker("lunch")}>
                <Text style={styles.timeLabel}>🥗 Lunch</Text>
                <View style={styles.timeValue}>
                  <Text style={styles.timeValueText}>{formatTime(prefs.lunchHour, prefs.lunchMinute)}</Text>
                  <Text style={styles.timeEditIcon}>✏️</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity style={styles.timeRow} onPress={() => setActivePicker("dinner")}>
                <Text style={styles.timeLabel}>🍲 Dinner</Text>
                <View style={styles.timeValue}>
                  <Text style={styles.timeValueText}>{formatTime(prefs.dinnerHour, prefs.dinnerMinute)}</Text>
                  <Text style={styles.timeEditIcon}>✏️</Text>
                </View>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Water Intake Reminder */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>💧</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Water Reminder</Text>
              <Text style={styles.sectionSub}>Periodic hydration nudges throughout the day</Text>
            </View>
            <Switch
              value={prefs.waterEnabled}
              onValueChange={() => toggleNotif("water")}
              trackColor={{ false: "#333", true: UI.gold }}
              thumbColor={prefs.waterEnabled ? "#fff" : "#888"}
            />
          </View>
          {prefs.waterEnabled && (
            <View style={styles.timeRow}>
              <Text style={styles.timeLabel}>Remind every</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {[1, 2, 3, 4].map((h) => (
                  <TouchableOpacity
                    key={h}
                    style={[{
                      backgroundColor: prefs.waterIntervalHours === h ? UI.gold : UI.surface,
                      borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
                    }]}
                    onPress={async () => {
                      const updated = { ...prefs, waterIntervalHours: h };
                      setPrefs(updated);
                      await savePrefs(updated);
                    }}
                  >
                    <Text style={{ color: prefs.waterIntervalHours === h ? "#fff" : "#888", fontSize: 13, fontFamily: "DMSans_700Bold" }}>{h}h</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* AI Coach Weekly Reminder */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>🤖</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Weekly AI Coach Report</Text>
              <Text style={styles.sectionSub}>Every Sunday — your weekly progress insights</Text>
            </View>
            <Switch
              value={prefs.aiCoachEnabled}
              onValueChange={() => toggleNotif("aiCoach")}
              trackColor={{ false: "#333", true: UI.gold }}
              thumbColor={prefs.aiCoachEnabled ? "#fff" : "#888"}
            />
          </View>
          {prefs.aiCoachEnabled && (
            <TouchableOpacity
              style={styles.timeRow}
              onPress={() => setActivePicker("aiCoach")}
            >
              <Text style={styles.timeLabel}>Reminder Time (Sunday)</Text>
              <View style={styles.timeValue}>
                <Text style={styles.timeValueText}>
                  {formatTime(prefs.aiCoachHour, prefs.aiCoachMinute)}
                </Text>
                <Text style={styles.timeEditIcon}>✏️</Text>
              </View>
            </TouchableOpacity>
          )}
        </View>

        {/* Weekly Workout Recap */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>{"\ud83d\udcca"}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Weekly Workout Recap</Text>
              <Text style={styles.sectionSub}>Every Sunday — workouts, calories, and streak</Text>
            </View>
            <Switch
              value={prefs.weeklyRecapEnabled}
              onValueChange={() => toggleNotif("weeklyRecap")}
              trackColor={{ false: "#333", true: UI.gold }}
              thumbColor={prefs.weeklyRecapEnabled ? "#fff" : "#888"}
            />
          </View>
          {prefs.weeklyRecapEnabled && (
            <TouchableOpacity
              style={styles.timeRow}
              onPress={() => setActivePicker("weeklyRecap")}
            >
              <Text style={styles.timeLabel}>Reminder Time (Sunday)</Text>
              <View style={styles.timeValue}>
                <Text style={styles.timeValueText}>
                  {formatTime(prefs.weeklyRecapHour, prefs.weeklyRecapMinute)}
                </Text>
                <Text style={styles.timeEditIcon}>{"\u270f\ufe0f"}</Text>
              </View>
            </TouchableOpacity>
          )}
        </View>

        {/* ── Weekly Nutrition Summary ── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>{"\ud83e\udd57"}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Weekly Nutrition Summary</Text>
              <Text style={styles.sectionSub}>Sunday evening — calorie & protein averages</Text>
            </View>
            <Switch
              value={prefs.weeklyNutritionEnabled}
              onValueChange={async () => {
                const updated = { ...prefs, weeklyNutritionEnabled: !prefs.weeklyNutritionEnabled };
                setPrefs(updated);
                await AsyncStorage.setItem(PREF_KEY, JSON.stringify(updated));
                await setWeeklyNutritionEnabled(updated.weeklyNutritionEnabled);
              }}
              trackColor={{ false: "#333", true: UI.gold }}
              thumbColor={prefs.weeklyNutritionEnabled ? "#fff" : "#888"}
            />
          </View>
        </View>
        {/* ── Progress Photo Reminders ── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionIcon}>📸</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Progress Photo Reminder</Text>
              <Text style={styles.sectionSub}>Get reminded to take transformation photos</Text>
            </View>
          </View>
          {/* Frequency selector */}
          <View style={{ flexDirection: "row", gap: 8, marginTop: 12, marginBottom: 8 }}>
            {(["off", "daily", "weekly"] as const).map((freq) => (
              <TouchableOpacity
                key={freq}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 10,
                  backgroundColor: prefs.progressPhotoFrequency === freq ? UI.gold : UI.inactive,
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: prefs.progressPhotoFrequency === freq ? UI.gold : UI.border,
                }}
                onPress={async () => {
                  const updated = { ...prefs, progressPhotoFrequency: freq };
                  setPrefs(updated);
                  await savePrefs(updated);
                }}
              >
                <Text style={{
                  color: prefs.progressPhotoFrequency === freq ? UI.bg : UI.muted,
                  fontFamily: "DMSans_700Bold",
                  fontSize: 12,
                  textTransform: "capitalize",
                }}>{freq}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {prefs.progressPhotoFrequency !== "off" && (
            <>
              <TouchableOpacity
                style={styles.timeRow}
                onPress={() => setActivePicker("progressPhoto")}
              >
                <Text style={styles.timeLabel}>Reminder Time</Text>
                <View style={styles.timeValue}>
                  <Text style={styles.timeValueText}>
                    {formatTime(prefs.progressPhotoHour, prefs.progressPhotoMinute)}
                  </Text>
                  <Text style={styles.timeEditIcon}>{"\u270f\ufe0f"}</Text>
                </View>
              </TouchableOpacity>
              {prefs.progressPhotoFrequency === "weekly" && (
                <View style={{ marginTop: 8 }}>
                  <Text style={{ color: UI.muted, fontSize: 12, marginBottom: 6, fontFamily: "DMSans_600SemiBold" }}>Day of Week</Text>
                  <View style={{ flexDirection: "row", gap: 4 }}>
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, i) => (
                      <TouchableOpacity
                        key={day}
                        style={{
                          flex: 1,
                          paddingVertical: 8,
                          borderRadius: 8,
                          backgroundColor: prefs.progressPhotoWeekday === (i + 1) ? UI.gold : UI.inactive,
                          alignItems: "center",
                          borderWidth: 1,
                          borderColor: prefs.progressPhotoWeekday === (i + 1) ? UI.gold : UI.border,
                        }}
                        onPress={async () => {
                          const updated = { ...prefs, progressPhotoWeekday: i + 1 };
                          setPrefs(updated);
                          await savePrefs(updated);
                        }}
                      >
                        <Text style={{
                          color: prefs.progressPhotoWeekday === (i + 1) ? UI.bg : UI.muted,
                          fontFamily: "DMSans_700Bold",
                          fontSize: 10,
                        }}>{day}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
            </>
          )}
        </View>

        {/* Summary card */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>📅 Your Schedule</Text>
          {prefs.workoutEnabled && (
            <Text style={styles.summaryItem}>
              💪 Workout reminder at {formatTime(prefs.workoutHour, prefs.workoutMinute)} daily
            </Text>
          )}
          {prefs.mealEnabled && (
            <Text style={styles.summaryItem}>
              🥗 Meal log nudge at {formatTime(prefs.mealHour, prefs.mealMinute)} daily
            </Text>
          )}
          {prefs.checkinEnabled && (
            <Text style={styles.summaryItem}>
              📸 Check-in reminder at {formatTime(prefs.checkinHour, prefs.checkinMinute)} daily
            </Text>
          )}
          {prefs.aiCoachEnabled && (
            <Text style={styles.summaryItem}>
              🤖 AI Coach report every Sunday at {formatTime(prefs.aiCoachHour, prefs.aiCoachMinute)}
            </Text>
          )}
          {prefs.mealTimesEnabled && (
            <>
              <Text style={styles.summaryItem}>
                🍳 Breakfast at {formatTime(prefs.breakfastHour, prefs.breakfastMinute)} daily
              </Text>
              <Text style={styles.summaryItem}>
                🥗 Lunch at {formatTime(prefs.lunchHour, prefs.lunchMinute)} daily
              </Text>
              <Text style={styles.summaryItem}>
                🍲 Dinner at {formatTime(prefs.dinnerHour, prefs.dinnerMinute)} daily
              </Text>
            </>
          )}
          {prefs.waterEnabled && (
            <Text style={styles.summaryItem}>
              \ud83d\udca7 Water reminder every {prefs.waterIntervalHours} hour{prefs.waterIntervalHours > 1 ? "s" : ""}
            </Text>
          )}
          {prefs.weeklyRecapEnabled && (
            <Text style={styles.summaryItem}>
              \ud83d\udcca Weekly recap every Sunday at {formatTime(prefs.weeklyRecapHour, prefs.weeklyRecapMinute)}
            </Text>
          )}
          {prefs.progressPhotoFrequency !== "off" && (
            <Text style={styles.summaryItem}>
              📸 Progress photo {prefs.progressPhotoFrequency === "daily" ? `daily at ${formatTime(prefs.progressPhotoHour, prefs.progressPhotoMinute)}` : `weekly on ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][prefs.progressPhotoWeekday - 1]} at ${formatTime(prefs.progressPhotoHour, prefs.progressPhotoMinute)}`}
            </Text>
          )}
          {!prefs.workoutEnabled && !prefs.mealEnabled && !prefs.checkinEnabled && !prefs.aiCoachEnabled && !prefs.mealTimesEnabled && !prefs.waterEnabled && !prefs.weeklyRecapEnabled && prefs.progressPhotoFrequency === "off" && (
            <Text style={styles.summaryItem}>All reminders are currently off.</Text>
          )}
        </View>

        {/* Tip */}
        <View style={styles.tipCard}>
          <Text style={styles.tipText}>
            💡 <Text style={{ fontFamily: "DMSans_700Bold" }}>Pro tip:</Text> Users who receive daily reminders are 3× more likely to hit their fitness goals. Keep at least one reminder on!
          </Text>
        </View>
      </ScrollView>

      {/* Time Picker Modal */}
      <TimePickerModal
        visible={activePicker !== null}
        hour={
          activePicker === "workout" ? prefs.workoutHour :
          activePicker === "meal" ? prefs.mealHour :
          activePicker === "aiCoach" ? prefs.aiCoachHour :
          activePicker === "weeklyRecap" ? prefs.weeklyRecapHour :
          activePicker === "progressPhoto" ? prefs.progressPhotoHour :
          activePicker === "breakfast" ? prefs.breakfastHour :
          activePicker === "lunch" ? prefs.lunchHour :
          activePicker === "dinner" ? prefs.dinnerHour :
          prefs.checkinHour
        }
        minute={
          activePicker === "workout" ? prefs.workoutMinute :
          activePicker === "meal" ? prefs.mealMinute :
          activePicker === "aiCoach" ? prefs.aiCoachMinute :
          activePicker === "weeklyRecap" ? prefs.weeklyRecapMinute :
          activePicker === "progressPhoto" ? prefs.progressPhotoMinute :
          activePicker === "breakfast" ? prefs.breakfastMinute :
          activePicker === "lunch" ? prefs.lunchMinute :
          activePicker === "dinner" ? prefs.dinnerMinute :
          prefs.checkinMinute
        }
        title={
          activePicker === "workout" ? "Set Workout Reminder" :
          activePicker === "meal" ? "Set Meal Log Reminder" :
          activePicker === "aiCoach" ? "Set AI Coach Reminder (Sunday)" :
          activePicker === "weeklyRecap" ? "Set Weekly Recap Time (Sunday)" :
          activePicker === "progressPhoto" ? "Set Progress Photo Reminder" :
          activePicker === "breakfast" ? "Set Breakfast Reminder" :
          activePicker === "lunch" ? "Set Lunch Reminder" :
          activePicker === "dinner" ? "Set Dinner Reminder" :
          "Set Check-In Reminder"
        }
        onConfirm={handleTimeConfirm}
        onCancel={() => setActivePicker(null)}
      />
    </ScreenContainer>
    </FeatureGate>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    padding: 20,
    paddingTop: 8,
    backgroundColor: UI.canvas,
    borderBottomWidth: 1,
    borderBottomColor: UI.surface,
  },
  backBtn: {
    marginBottom: 12,
  },
  backText: {
    color: UI.gold,
    fontSize: 16,
    fontFamily: "DMSans_600SemiBold",
  },
  headerTitle: {
    color: "#fff",
    fontSize: 26,
    fontFamily: "BarlowCondensed_800ExtraBold_Italic",
    marginBottom: 4,
  },
  headerSub: {
    color: "#888",
    fontSize: 14,
  },
  permBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: UI.surface,
    margin: 16,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: UI.gold,
    gap: 12,
  },
  permBannerIcon: {
    fontSize: 24,
  },
  permBannerTitle: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "DMSans_700Bold",
  },
  permBannerSub: {
    color: "#888",
    fontSize: 13,
    marginTop: 2,
  },
  permBannerArrow: {
    color: UI.gold,
    fontSize: 18,
    fontFamily: "DMSans_700Bold",
  },
  section: {
    backgroundColor: "#111",
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: UI.surface,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 12,
  },
  sectionIcon: {
    fontSize: 24,
  },
  sectionTitle: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "DMSans_700Bold",
  },
  sectionSub: {
    color: "#888",
    fontSize: 13,
    marginTop: 2,
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: UI.surface,
    backgroundColor: UI.canvas,
  },
  timeLabel: {
    color: "#aaa",
    fontSize: 14,
  },
  timeValue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  timeValueText: {
    color: UI.gold,
    fontSize: 16,
    fontFamily: "DMSans_700Bold",
  },
  timeEditIcon: {
    fontSize: 14,
  },
  summaryCard: {
    backgroundColor: "#111",
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: UI.surface,
  },
  summaryTitle: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "DMSans_700Bold",
    marginBottom: 10,
  },
  summaryItem: {
    color: "#ccc",
    fontSize: 14,
    marginBottom: 6,
    lineHeight: 20,
  },
  tipCard: {
    backgroundColor: UI.canvas,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 14,
    borderLeftWidth: 3,
    borderLeftColor: UI.gold,
  },
  tipText: {
    color: "#aaa",
    fontSize: 13,
    lineHeight: 20,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#111",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    borderTopWidth: 1,
    borderColor: UI.surface,
  },
  modalTitle: {
    color: "#fff",
    fontSize: 18,
    fontFamily: "BarlowCondensed_800ExtraBold_Italic",
    textAlign: "center",
    marginBottom: 20,
  },
  pickerRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 16,
  },
  pickerCol: {
    flex: 1,
  },
  pickerLabel: {
    color: "#888",
    fontSize: 12,
    fontFamily: "DMSans_600SemiBold",
    textAlign: "center",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  pickerScroll: {
    height: 200,
    backgroundColor: UI.canvas,
    borderRadius: 12,
  },
  pickerItem: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  pickerItemActive: {
    backgroundColor: "#B9A5FF22",
    borderRadius: 8,
  },
  pickerItemText: {
    color: "#888",
    fontSize: 15,
  },
  pickerItemTextActive: {
    color: UI.gold,
    fontFamily: "DMSans_700Bold",
  },
  previewTime: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "DMSans_700Bold",
    textAlign: "center",
    marginBottom: 20,
  },
  modalBtns: {
    flexDirection: "row",
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: UI.surface,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  cancelBtnText: {
    color: "#aaa",
    fontSize: 15,
    fontFamily: "DMSans_600SemiBold",
  },
  confirmBtn: {
    flex: 1,
    backgroundColor: UI.gold,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  confirmBtnText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "DMSans_700Bold",
  },
});
