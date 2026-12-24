import { useEffect } from "react";
import { Tabs, useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { TabBar } from "@/components/navigation/tab-bar";
import { UI } from "@/constants/ui-colors";
import { useAuth } from "@/hooks/use-auth";
import { useGuestAuth } from "@/lib/guest-auth";
import { useThemeScheme } from "@/lib/theme-provider";

/** Sends people who are neither signed in nor a guest to the sign-in screen. */
function useAuthGuard() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { isGuest, loading: guestLoading } = useGuestAuth();

  useEffect(() => {
    if (!isFocused || authLoading || guestLoading) return;
    if (!isAuthenticated && !isGuest) router.replace("/login" as never);
  }, [isFocused, isAuthenticated, isGuest, authLoading, guestLoading, router]);
}

/** Home, Train, Fuel, Progress and You. Each keeps its own place when you leave it. */
export default function TabLayout() {
  "use no memo";
  useThemeScheme();
  useAuthGuard();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: UI.canvas } }}>
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="plans" options={{ title: "Train" }} />
      <Tabs.Screen name="meals" options={{ title: "Fuel" }} />
      <Tabs.Screen name="progress" options={{ title: "Progress" }} />
      <Tabs.Screen name="you" options={{ title: "You" }} />
      {/* Reachable by link, without a tab of their own. */}
      <Tabs.Screen name="companion" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
      <Tabs.Screen name="scan" options={{ href: null }} />
    </Tabs>
  );
}
