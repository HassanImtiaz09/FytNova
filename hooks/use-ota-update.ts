import { useEffect, useRef } from "react";
import { Alert, AppState, Platform } from "react-native";
import * as Updates from "expo-updates";
import { restartApp } from "@/lib/last-steps/phone";

/**
 * Checks for an over-the-air update when the app starts and whenever it comes
 * back to the foreground. A downloaded update is offered as a restart; if the
 * user picks "Later" it is applied on the next cold start anyway.
 */
export function useOtaUpdate() {
  const busy = useRef(false);
  const offered = useRef(false);

  useEffect(() => {
    if (Platform.OS === "web" || __DEV__ || !Updates.isEnabled) return;

    const check = async () => {
      if (busy.current || offered.current) return;
      busy.current = true;
      try {
        const result = await Updates.checkForUpdateAsync();
        if (!result.isAvailable) return;
        const fetched = await Updates.fetchUpdateAsync();
        if (!fetched.isNew) return;
        offered.current = true;
        Alert.alert("Update ready", "A new version of FytNova has been downloaded.", [
          { text: "Later", style: "cancel" },
          { text: "Restart now", onPress: () => void restartApp() },
        ]);
      } catch (error) {
        // Offline or the update server is unreachable: keep running this version.
        console.warn("[updates] check failed", error);
      } finally {
        busy.current = false;
      }
    };

    void check();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    return () => sub.remove();
  }, []);
}
