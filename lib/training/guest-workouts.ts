/**
 * Workouts and check-ins made on this phone before signing in.
 *
 * They are only added to an account when the person says they are theirs,
 * because the phone may have been someone else's.
 */
import { loadBodyLog, moveGuestBodyLog } from "@/lib/progress/body-log";
import { historyChanged, loadPastWorkouts } from "./history";
import { readPlan, type PlanStore } from "./plan-store";
import { planStore, trainingStorage } from "./runtime";
import { claimGuestWorkouts, moveEarlierData, ownsEarlierData, type KeyValueStorage } from "./store";

type Account = `user:${number}`;

const GUEST_PREFIX = "@training/v1/guest/";
const leftAloneKey = (account: Account) => `@training/v1/${account}/guest-left-alone`;

export interface GuestCounts {
  workouts: number;
  checkIns: number;
}

/** What a guest made that could be added. Nothing once the person has said it is not theirs. */
export async function countGuestWorkouts(account: Account, storage: KeyValueStorage = trainingStorage): Promise<GuestCounts> {
  if (await storage.getItem(leftAloneKey(account))) return { workouts: 0, checkIns: 0 };
  // Settle who the earlier data belongs to first, so that counting never hands it to the guest.
  await ownsEarlierData(storage, account);
  const [workouts, checkIns] = await Promise.all([loadPastWorkouts("guest", storage), loadBodyLog(storage, "guest")]);
  return { workouts: workouts.length, checkIns: checkIns.length };
}

export async function leaveGuestWorkouts(account: Account, storage: KeyValueStorage = trainingStorage): Promise<void> {
  await storage.setItem(leftAloneKey(account), new Date().toISOString());
}

/**
 * Adds the guest's workouts, own workouts, check-ins and plan to the account. The account's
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

  await moveGuestBodyLog(storage, account);
  await moveEarlierData(storage, "guest", account);
  await storage.multiRemove([...typed, `${GUEST_PREFIX}plan`, `${GUEST_PREFIX}custom`]);
  historyChanged();
}
