/** Removing everything the app keeps on this phone. */
import { DevSettings, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { restartApp } from "@/lib/last-steps/phone";
import { setReminders } from "@/lib/reminders/phone";
import { closeTraining } from "@/lib/training/runtime";

/** Pictures picked, taken or downloaded, and photos an earlier version kept. */
async function eraseFiles(): Promise<void> {
  if (Platform.OS === "web") return;
  const { cacheDirectory, documentDirectory } = FileSystem;
  const cached = cacheDirectory ? (await FileSystem.readDirectoryAsync(cacheDirectory)).map((name) => cacheDirectory + name) : [];
  const targets = documentDirectory ? [...cached, `${documentDirectory}progress-photos/`] : cached;
  await Promise.all(targets.map((uri) => FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {})));
}

/** Starts the app again, so nothing that was erased stays in memory or on screen. */
async function restart(): Promise<void> {
  if (Platform.OS === "web") window.location.assign("/");
  else if (__DEV__) DevSettings.reload();
  else await restartApp();
}

/** Erases it all and restarts the app. Sign out first: this only covers the phone. */
export async function erasePhone(): Promise<void> {
  await closeTraining();
  await setReminders([]);
  await AsyncStorage.clear();
  await eraseFiles().catch(() => {}); // The personal records are already gone. Leftover pictures must not stop the restart.
  await restart();
}
