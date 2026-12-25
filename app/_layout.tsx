import "@/global.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import { Platform } from "react-native";
import "@/lib/_core/nativewind-pressable";
import { UI } from "@/constants/ui-colors";
import { ThemeProvider, useThemeScheme } from "@/lib/theme-provider";
import { GuestAuthProvider } from "@/lib/guest-auth";
import { CalorieProvider } from "@/lib/calorie-context";
import { XPProvider } from "@/lib/xp-context";
import { PantryProvider } from "@/lib/pantry-context";
import { WearableProvider } from "@/lib/wearable-context";
import {
  SafeAreaFrameContext,
  SafeAreaInsetsContext,
  SafeAreaProvider,
  initialWindowMetrics,
} from "react-native-safe-area-context";
import type { EdgeInsets, Metrics, Rect } from "react-native-safe-area-context";

import { queryClient } from "@/lib/query-client";
import { trpc, createTRPCClient } from "@/lib/trpc";
import { initManusRuntime, subscribeSafeAreaInsets } from "@/lib/_core/manus-runtime";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import * as Linking from "expo-linking";
import { useFonts } from "expo-font";
import { extractReferralCodeFromUrl, storePendingReferralCode } from "@/lib/referral";
import { AiProblemProvider } from "@/components/ai-problem";
import { ErrorBoundary } from "@/components/error-boundary";
import { useOtaUpdate } from "@/hooks/use-ota-update";
import { lastSteps } from "@/lib/last-steps/last-steps";
import { writeDownSteps } from "@/lib/last-steps/phone";
import { ReminderSync } from "@/lib/reminders/use-reminders";
import { defineBackgroundHealthSyncTask, registerBackgroundHealthSync } from "@/lib/background-health-sync";

import { FavoritesProvider } from "@/lib/favorites-context";
import { UserProfileProvider } from "@/lib/user-profile-context";
import { ExerciseCompletionProvider } from "@/lib/exercise-completion-context";
import { TrainingProvider } from "@/lib/training/training-provider";
import {
  DMSans_300Light,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
  DMSans_800ExtraBold,
  DMSans_900Black,
} from "@expo-google-fonts/dm-sans";
import { BarlowCondensed_800ExtraBold_Italic } from "@expo-google-fonts/barlow-condensed/800ExtraBold_Italic";
import { Doto_900Black } from "@expo-google-fonts/doto/900Black";

// Define background task in global scope (required by expo-task-manager)
defineBackgroundHealthSyncTask();

SplashScreen.preventAutoHideAsync();

writeDownSteps();

const DEFAULT_WEB_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };
const DEFAULT_WEB_FRAME: Rect = { x: 0, y: 0, width: 0, height: 0 };

export const unstable_settings = {
  anchor: "(tabs)",
};

/**
 * Listens for notification taps and deep-links to the URL stored in notification data.
 * Handles both cold-start (app launched from notification) and foreground tap scenarios.
 */
function useNotificationDeepLink(ready: boolean) {
  const router = useRouter();

  /** Handle a notification response — navigate based on type or url */
  const handleNotificationResponse = useCallback(async (data: Record<string, any> | undefined, delay = 0) => {
    if (!data) return;
    // Explicit URL takes priority
    if (typeof data.url === "string") {
      if (delay > 0) setTimeout(() => router.push(data.url as any), delay);
      else router.push(data.url as any);
      return;
    }
    // Home shows what is next, whether that is a session, a rest day or no plan yet.
    if (data.type === "workout_reminder") {
      setTimeout(() => router.push("/(tabs)" as never), delay);
      return;
    }
    // Meal reminder: go to meals tab
    if (data.type === "meal_reminder" || data.type === "meal_plan_renewal") {
      const nav = () => router.push("/(tabs)/meals" as any);
      if (delay > 0) setTimeout(nav, delay);
      else nav();
      return;
    }
  }, [router]);

  useEffect(() => {
    if (Platform.OS === "web" || !ready) return;
    // Handle notification that launched the app from a closed/background state
    (async () => {
      try {
        const lastResponse = await Notifications.getLastNotificationResponseAsync();
        if (lastResponse) {
          await handleNotificationResponse(lastResponse.notification.request.content.data, 400);
        }
      } catch { /* cold-start: navigator may not be ready */ }
    })();
    // Handle notification taps while the app is already running
    const subscription = Notifications.addNotificationResponseReceivedListener(async (response) => {
      await handleNotificationResponse(response.notification.request.content.data);
    });
    return () => subscription.remove();
  }, [router, ready, handleNotificationResponse]);
}

/**
 * Detects incoming referral deep-link URLs on app launch and stores the code
 * as a pending referral to be applied when the user completes onboarding.
 */
function useReferralDeepLink(ready: boolean) {
  useEffect(() => {
    if (Platform.OS === "web" || !ready) return;

    async function checkInitialUrl() {
      try {
        const initialUrl = await Linking.getInitialURL();
        if (initialUrl) {
          const code = extractReferralCodeFromUrl(initialUrl);
          if (code) {
            await storePendingReferralCode(code);
          }
        }
      } catch {}
    }

    checkInitialUrl();

    // Also listen for URLs while the app is running (e.g. user taps link while app is open)
    const subscription = Linking.addEventListener("url", ({ url }) => {
      const code = extractReferralCodeFromUrl(url);
      if (code) {
        storePendingReferralCode(code).catch(() => {});
      }
    });

    return () => subscription.remove();
  }, [ready]);
}

/** Every page starts on the theme's own background, also while it slides in. */
function Pages() {
  "use no memo";
  useThemeScheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: UI.canvas } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="oauth/callback" />
    </Stack>
  );
}

/** Writes down which page is open, for when the app closes by itself. */
function PageNotes() {
  const page = useSegments().join("/");
  useLayoutEffect(() => lastSteps.note(`opened ${page || "the first page"}`), [page]);
  return null;
}

/** Clock and battery stay readable on both themes. */
function ThemedStatusBar() {
  return <StatusBar style={useThemeScheme() === "dark" ? "light" : "dark"} />;
}

export default function RootLayout() {
  const [loaded, fontError] = useFonts({
    DMSans_300Light,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    DMSans_800ExtraBold,
    DMSans_900Black,
    BarlowCondensed_800ExtraBold_Italic,
    Doto_900Black,
  });

  // Without its own fonts the app still works in the phone's font. Waiting for them could last for ever.
  const fontsLoaded = loaded || fontError !== null;

  const initialInsets = initialWindowMetrics?.insets ?? DEFAULT_WEB_INSETS;
  const initialFrame = initialWindowMetrics?.frame ?? DEFAULT_WEB_FRAME;

  const [insets, setInsets] = useState<EdgeInsets>(initialInsets);
  const [frame, setFrame] = useState<Rect>(initialFrame);

  useOtaUpdate();

  // Initialize Manus runtime for cookie injection from parent container
  useEffect(() => {
    initManusRuntime();
  }, []);

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync();
  }, [fontsLoaded]);

  const handleSafeAreaUpdate = useCallback((metrics: Metrics) => {
    setInsets(metrics.insets);
    setFrame(metrics.frame);
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const unsubscribe = subscribeSafeAreaInsets(handleSafeAreaUpdate);
    return () => unsubscribe();
  }, [handleSafeAreaUpdate]);

  const [trpcClient] = useState(() => createTRPCClient());

  // Deep-link hooks run on every render (rules of hooks) but skip work until fonts are loaded
  useNotificationDeepLink(fontsLoaded);
  useReferralDeepLink(fontsLoaded);

  // Register background health sync on native platforms
  useEffect(() => {
    if (!fontsLoaded || Platform.OS === "web") return;
    const timer = setTimeout(() => {
      registerBackgroundHealthSync().catch(() => {});
    }, 5000);
    return () => clearTimeout(timer);
  }, [fontsLoaded]);

  // Ensure minimum 8px padding for top and bottom on mobile
  const providerInitialMetrics = useMemo(() => {
    const metrics = initialWindowMetrics ?? { insets: initialInsets, frame: initialFrame };
    return {
      ...metrics,
      insets: {
        ...metrics.insets,
        top: Math.max(metrics.insets.top, 16),
        bottom: Math.max(metrics.insets.bottom, 12),
      },
    };
  }, [initialInsets, initialFrame]);

  // After every hook: returning before useMemo changed the hook count once
  // fonts loaded, which React treats as an error.
  if (!fontsLoaded) return null;

  const content = (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary fallbackScreen="app">
      <GuestAuthProvider>
      <UserProfileProvider>
      <FavoritesProvider>
      <CalorieProvider>
      <XPProvider>
      <PantryProvider>
      <ExerciseCompletionProvider>
      <WearableProvider>
      <trpc.Provider client={trpcClient} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>
          <TrainingProvider>
          <ReminderSync />
          <AiProblemProvider>
          <PageNotes />
          <Pages />
          <ThemedStatusBar />
          </AiProblemProvider>
          </TrainingProvider>
        </QueryClientProvider>
      </trpc.Provider>
      </WearableProvider>
      </ExerciseCompletionProvider>
      </PantryProvider>
      </XPProvider>
      </CalorieProvider>
      </FavoritesProvider>
      </UserProfileProvider>
      </GuestAuthProvider>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );

  const shouldOverrideSafeArea = Platform.OS === "web";

  if (shouldOverrideSafeArea) {
    return (
      <ThemeProvider>
        <SafeAreaProvider initialMetrics={providerInitialMetrics}>
          <SafeAreaFrameContext.Provider value={frame}>
            <SafeAreaInsetsContext.Provider value={insets}>
              {content}
            </SafeAreaInsetsContext.Provider>
          </SafeAreaFrameContext.Provider>
        </SafeAreaProvider>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <SafeAreaProvider initialMetrics={providerInitialMetrics}>{content}</SafeAreaProvider>
    </ThemeProvider>
  );
}
