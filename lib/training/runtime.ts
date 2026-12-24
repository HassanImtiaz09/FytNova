import AsyncStorage from "@react-native-async-storage/async-storage";
import { PlanStore } from "./plan-store";
import { ownsEarlierData, TrainingStore, type KeyValueStorage, type Owner } from "./store";

export const trainingStorage: KeyValueStorage = AsyncStorage;

/** The app's one open-workout store. Screens read it through `useTraining`. */
export const trainingStore = new TrainingStore(trainingStorage);

/** The weekly plan and custom workouts. Screens read it through `usePlan`. */
export const planStore = new PlanStore(trainingStorage);

const LAST_OWNER_KEY = "@training/v1/last-owner";

/** Points the app at one person's workouts. Called whenever the sign-in changes. */
export async function openTrainingFor(owner: Owner): Promise<void> {
  await Promise.all([
    trainingStore.open(owner),
    planStore.open(owner),
    trainingStorage.setItem(LAST_OWNER_KEY, owner).catch(() => {}),
  ]);
}

/** Nobody is signed in any more, so background reminders must not read the last person's workouts. */
export async function closeTraining(): Promise<void> {
  trainingStore.close();
  planStore.open(null);
  await trainingStorage.removeItem(LAST_OWNER_KEY).catch(() => {});
  // Whoever signs in next is asked whether data from before V5 is theirs, instead of simply getting it.
  await ownsEarlierData(trainingStorage, "guest").catch(() => {});
}

/** Whose workouts to read. Reminders can run before the sign-in state has loaded. */
export async function currentOwner(): Promise<Owner | null> {
  return trainingStore.getState().owner ?? ((await trainingStorage.getItem(LAST_OWNER_KEY).catch(() => null)) as Owner | null);
}
