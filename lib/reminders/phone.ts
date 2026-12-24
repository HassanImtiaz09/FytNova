/** The phone's side of reminders: permission, and which ones are waiting. */
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import type { Reminder } from "./reminders";

const CHANNEL = "reminders";

export const remindersSupported = Platform.OS !== "web";

if (remindersSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function remindersAllowed(): Promise<boolean> {
  return remindersSupported && (await Notifications.getPermissionsAsync()).granted;
}

/** Asks the person. Only call this when they switch a reminder on. */
export async function askForReminders(): Promise<boolean> {
  if (!remindersSupported) return false;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: "Reminders", importance: Notifications.AndroidImportance.DEFAULT });
  }
  return (await Notifications.requestPermissionsAsync()).granted;
}

function triggerFor({ at, on }: Reminder): Notifications.NotificationTriggerInput {
  const { hour, minute } = at;
  if (on === "every day") return { type: Notifications.SchedulableTriggerInputTypes.DAILY, channelId: CHANNEL, hour, minute };
  if ("weekday" in on) {
    // Ours starts at Monday = 0, the phone's at Sunday = 1.
    return { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, channelId: CHANNEL, weekday: ((on.weekday + 1) % 7) + 1, hour, minute };
  }
  const [year, month, day] = on.date.split("-").map(Number);
  return { type: Notifications.SchedulableTriggerInputTypes.DATE, channelId: CHANNEL, date: new Date(year, month - 1, day, hour, minute) };
}

async function replaceAll(reminders: Reminder[]): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (reminders.length === 0 || !(await remindersAllowed())) return;
  for (const reminder of reminders) {
    const { title, body, route } = reminder;
    await Notifications.scheduleNotificationAsync({ content: { title, body, data: { url: route } }, trigger: triggerFor(reminder) });
  }
}

let last: Promise<void> = Promise.resolve();

/** Makes these the only reminders waiting on the phone. Calls run one after another. */
export function setReminders(reminders: Reminder[]): Promise<void> {
  if (!remindersSupported) return Promise.resolve();
  last = last.then(() => replaceAll(reminders)).catch(() => {});
  return last;
}
