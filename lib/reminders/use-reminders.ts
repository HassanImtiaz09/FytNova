import { useEffect, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useToday } from "@/hooks/use-today";
import { localDateOf } from "@/lib/local-date";
import { usePantry } from "@/lib/pantry-context";
import { estimateMinutes, normalizeSession } from "@/lib/training/plan-parser";
import { weekdayOf } from "@/lib/training/plan-store";
import { usePlan } from "@/lib/training/training-provider";
import { setReminders } from "./phone";
import { readReminderSettings, remindersFor, type ReminderSettings } from "./reminders";

const KEY = "@reminders/v1";

/** Null until the saved settings have been read. */
let settings: ReminderSettings | null = null;
const listeners = new Set<() => void>();

const show = (next: ReminderSettings) => {
  settings = next;
  listeners.forEach((listener) => listener());
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (settings === null) AsyncStorage.getItem(KEY).then((raw) => settings ?? show(readReminderSettings(raw)), () => {});
  return () => {
    listeners.delete(listener);
  };
}

export async function saveReminderSettings(next: ReminderSettings): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  show(next);
}

export function useReminderSettings(): ReminderSettings | null {
  return useSyncExternalStore(subscribe, () => settings, () => settings);
}

/** Keeps the reminders waiting on the phone in step with the settings, the plan and the pantry. */
export function ReminderSync() {
  const chosen = useReminderSettings();
  const { plan, ready } = usePlan();
  const { items } = usePantry();
  const today = localDateOf(useToday());

  const wanted =
    chosen && ready
      ? JSON.stringify(
          remindersFor(chosen, {
            today,
            trainingDays: (plan?.schedule ?? []).flatMap((day) => {
              const session = normalizeSession(day);
              const weekday = weekdayOf(day.day);
              return !session || session.isRest || weekday === null ? [] : [{ weekday, title: session.title, minutes: estimateMinutes(session.exercises) }];
            }),
            useBy: items.flatMap(({ name, expiresAt }) => (expiresAt ? [{ name, date: localDateOf(new Date(expiresAt)) }] : [])),
          }),
        )
      : null;

  useEffect(() => {
    if (wanted !== null) setReminders(JSON.parse(wanted));
  }, [wanted]);
  return null;
}
