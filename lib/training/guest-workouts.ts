/**
 * What was made on this phone before signing in.
 *
 * It is only added to an account when the person says it is theirs, because the
 * phone may have been someone else's.
 */
import { loadBodyLog, moveGuestBodyLog } from "@/lib/progress/body-log";
import { historyChanged, loadPastWorkouts } from "./history";
import { customKey, planKey, readPlan, weekKey, type PlanStore } from "./plan-store";
import { planStore, trainingStorage, trainingStore } from "./runtime";
import { claimGuestWorkouts, moveEarlierData, ownsEarlierData, readOpenWorkout, type KeyValueStorage, type TrainingStore } from "./store";

type Account = `user:${number}`;
type AccountPlan = Parameters<PlanStore["adoptServerPlan"]>[0];

const GUEST_PREFIX = "@training/v1/guest/";
const leftAloneKey = (account: Account) => `@training/v1/${account}/guest-left-alone`;

export interface GuestThings {
  /** A workout they have started and not finished. */
  open: boolean;
  plan: boolean;
  /** Workouts they put together themselves. */
  built: number;
  /** Workouts they finished. */
  done: number;
  checkIns: number;
}

export const NOTHING: GuestThings = { open: false, plan: false, built: 0, done: 0, checkIns: 0 };

/** What a guest made that could be added. Nothing once the person has said it is not theirs. */
export async function findGuestThings(account: Account, storage: KeyValueStorage = trainingStorage): Promise<GuestThings> {
  if (await storage.getItem(leftAloneKey(account))) return NOTHING;
  // Settle who the earlier data belongs to first, so that looking never hands it to the guest.
  await ownsEarlierData(storage, account);
  const [open, { plan, custom }, done, checkIns] = await Promise.all([
    readOpenWorkout(storage, "guest"),
    readPlan(storage, "guest"),
    loadPastWorkouts("guest", storage),
    loadBodyLog(storage, "guest"),
  ]);
  return { open: open !== null, plan: plan !== null, built: custom.length, done: done.length, checkIns: checkIns.length };
}

export async function leaveGuestThings(account: Account, storage: KeyValueStorage = trainingStorage): Promise<void> {
  await storage.setItem(leftAloneKey(account), new Date().toISOString());
}

/**
 * Adds what the guest made to the account. The account's own plan and open
 * workout win; the guest's then stay the guest's. Everything is copied before
 * anything is removed, so stopping halfway repeats instead of losing.
 */
export async function addGuestThings(
  account: Account,
  /** Asks the account for its plan. Without an answer nothing is added, or the guest's plan could replace it. */
  askForPlan: () => Promise<AccountPlan | null>,
  { storage, plans, workouts }: { storage: KeyValueStorage; plans: PlanStore; workouts: TrainingStore } = { storage: trainingStorage, plans: planStore, workouts: trainingStore },
): Promise<void> {
  const accountPlan = await askForPlan();
  if (accountPlan) await plans.adoptServerPlan(accountPlan);

  await claimGuestWorkouts(storage, account);
  await workouts.takeOver();

  const typed = (await storage.getAllKeys()).filter((key) => key.startsWith(`${GUEST_PREFIX}typed/`));
  const entries = (await storage.multiGet(typed)).filter((pair): pair is [string, string] => pair[1] !== null);
  if (entries.length > 0) {
    await storage.multiSet(entries.map(([key, value]): [string, string] => [key.replace(GUEST_PREFIX, `@training/v1/${account}/`), value]));
  }

  const guest = await readPlan(storage, "guest");
  const planTaken = await plans.takeOver(guest);
  // It may still be where an earlier version kept it, and that is about to belong to the account.
  if (guest.plan && !planTaken) await storage.setItem(planKey("guest"), JSON.stringify(guest.plan));

  await moveGuestBodyLog(storage, account);
  await moveEarlierData(storage, "guest", account);
  await storage.multiRemove([...typed, customKey("guest"), ...(planTaken ? [planKey("guest"), weekKey("guest")] : [])]);
  historyChanged();
}
