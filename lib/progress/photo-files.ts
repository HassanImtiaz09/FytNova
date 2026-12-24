/** Body photos, kept in the app's own folder on this phone. */
import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";

const FOLDER = `${FileSystem.documentDirectory}progress-photos/`;

/** Copies a picked photo out of the cache, which the phone may clear at any time. Returns its name. */
export async function keepPhoto(uri: string): Promise<string> {
  if (Platform.OS === "web") return uri;
  await FileSystem.makeDirectoryAsync(FOLDER, { intermediates: true });
  const name = `${Date.now()}.jpg`;
  await FileSystem.copyAsync({ from: uri, to: FOLDER + name });
  return name;
}

/** Only a photo's name is saved, because the folder's address can change when the app updates. */
const isName = (photo: string) => !photo.includes(":") && !photo.includes("/");

export const photoUri = (photo: string): string => (isName(photo) ? FOLDER + photo : photo);

export async function forgetPhoto(photo: string): Promise<void> {
  if (isName(photo)) await FileSystem.deleteAsync(FOLDER + photo, { idempotent: true });
}
