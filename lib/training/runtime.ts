import AsyncStorage from "@react-native-async-storage/async-storage";
import { TrainingStore, type KeyValueStorage, type Owner } from "./store";

export const trainingStorage: KeyValueStorage = AsyncStorage;

/** The app's one open-workout store. Screens read it through `useTraining`. */
export const trainingStore = new TrainingStore(trainingStorage);

const LAST_OWNER_KEY = "@training/v1/last-owner";

/** Points the app at one person's workouts. Called whenever the sign-in changes. */
export async function openTrainingFor(owner: Owner): Promise<void> {
  await Promise.all([trainingStore.open(owner), trainingStorage.setItem(LAST_OWNER_KEY, owner).catch(() => {})]);
}

/** Whose workouts to read. Reminders can run before the sign-in state has loaded. */
export async function currentOwner(): Promise<Owner | null> {
  return trainingStore.getState().owner ?? ((await trainingStorage.getItem(LAST_OWNER_KEY).catch(() => null)) as Owner | null);
}
