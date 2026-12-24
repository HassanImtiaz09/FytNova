/**
 * Workouts done on this phone before signing in.
 *
 * They are only added to an account when the person says they are theirs,
 * because the phone may have been someone else's.
 */
import { historyChanged, loadPastWorkouts } from "./history";
import { readPlan, type PlanStore } from "./plan-store";
import { planStore, trainingStorage } from "./runtime";
import { claimGuestWorkouts, moveEarlierData, ownsEarlierData, type KeyValueStorage } from "./store";

type Account = `user:${number}`;

const GUEST_PREFIX = "@training/v1/guest/";
const leftAloneKey = (account: Account) => `@training/v1/${account}/guest-left-alone`;

/** How many guest workouts could be added. Zero once the person has said they are not theirs. */
export async function countGuestWorkouts(account: Account, storage: KeyValueStorage = trainingStorage): Promise<number> {
  if (await storage.getItem(leftAloneKey(account))) return 0;
  // Settle who the earlier data belongs to first, so that counting never hands it to the guest.
  await ownsEarlierData(storage, account);
  return (await loadPastWorkouts("guest", storage)).length;
}

export async function leaveGuestWorkouts(account: Account, storage: KeyValueStorage = trainingStorage): Promise<void> {
  await storage.setItem(leftAloneKey(account), new Date().toISOString());
}

/**
 * Adds the guest's workouts, own workouts and plan to the account. The account's
 * own plan wins. Everything is copied before anything is removed, so stopping
 * halfway repeats instead of losing.
 */
export async function addGuestWorkouts(
  account: Account,
  storage: KeyValueStorage = trainingStorage,
  plans: PlanStore = planStore,
): Promise<void> {
  await claimGuestWorkouts(storage, account);

  const typed = (await storage.getAllKeys()).filter((key) => key.startsWith(`${GUEST_PREFIX}typed/`));
  const entries = (await storage.multiGet(typed)).filter((pair): pair is [string, string] => pair[1] !== null);
  if (entries.length > 0) {
    await storage.multiSet(entries.map(([key, value]): [string, string] => [key.replace(GUEST_PREFIX, `@training/v1/${account}/`), value]));
  }

  const guest = await readPlan(storage, "guest");
  const { plan, custom } = plans.getState();
  if (guest.plan && !plan) await plans.savePlan({ ...guest.plan, id: null });
  const known = new Set(custom.map((workout) => JSON.stringify(workout.day)));
  for (const { day } of guest.custom) if (!known.has(JSON.stringify(day))) await plans.addCustom(day);

  await moveEarlierData(storage, "guest", account);
  await storage.multiRemove([...typed, `${GUEST_PREFIX}plan`, `${GUEST_PREFIX}custom`]);
  historyChanged();
}
