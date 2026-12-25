/** Where the last steps come from on a phone, and where they are kept. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { AppState, Dimensions, Platform } from "react-native";
import { forgetProblem, lastSteps, readProblem, type Run } from "./last-steps";

function describeApp(): string {
  const { width, height, scale, fontScale } = Dimensions.get("window");
  const phone = Platform.OS === "android" ? `${Platform.constants.Manufacturer} ${Platform.constants.Model}, Android ${Platform.constants.Release}` : `${Platform.OS} ${Platform.Version}`;
  return [
    `FytNova ${Constants.expoConfig?.version ?? ""}, update ${Updates.updateId?.slice(0, 8) ?? "none"}`,
    phone,
    `Screen ${Math.round(width)} x ${Math.round(height)} at ${scale}, text ${fontScale}`,
  ].join("\n");
}

let started = Promise.resolve();

export function writeDownSteps(): void {
  if (Platform.OS === "web") return; // Closing a tab would look like a crash.
  lastSteps.showing(AppState.currentState === "active");
  started = lastSteps.start(AsyncStorage, describeApp());
  AppState.addEventListener("change", (state) => {
    lastSteps.note(state === "active" ? "came back to the app" : "left the app");
    lastSteps.showing(state === "active");
  });
  const passOn = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    if (isFatal) lastSteps.failed(error); // The app closes now. The phone's storage works beside it and finishes this.
    passOn(error, isFatal);
  });
}

/** Starts the app again, for an update or after erasing everything. */
export async function restartApp(): Promise<void> {
  await lastSteps.stop();
  await Updates.reloadAsync();
}

/** What an earlier run left behind when it went wrong. */
export async function lastProblem(): Promise<Run | null> {
  await started;
  return readProblem(AsyncStorage);
}

export const deleteProblem = () => forgetProblem(AsyncStorage);
