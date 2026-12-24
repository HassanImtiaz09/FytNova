/** Which reminders to get, and when. */
import React, { useEffect, useState } from "react";
import { AppState, Linking, View } from "react-native";
import { Header, IconButton, Notice, Screen, Surface, SwitchRow, Text } from "@/components/ds";
import { space } from "@/design/tokens";
import { askForReminders, remindersAllowed, remindersSupported } from "@/lib/reminders/phone";
import { shiftClock, type Clock, type ReminderSettings } from "@/lib/reminders/reminders";
import { saveReminderSettings, useReminderSettings } from "@/lib/reminders/use-reminders";

const QUARTER = 15;

const clockLabel = ({ hour, minute }: Clock) => new Date(2000, 0, 1, hour, minute).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** Whether the phone lets the app send reminders. Checked again when the person returns from the phone's settings. */
function useAllowed() {
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    if (!remindersSupported) return;
    const check = () => remindersAllowed().then(setAllowed, () => {});
    check();
    const { remove } = AppState.addEventListener("change", (state) => state === "active" && check());
    return remove;
  }, []);
  return [allowed, setAllowed] as const;
}

export default function RemindersScreen() {
  const settings = useReminderSettings();
  const [allowed, setAllowed] = useAllowed();
  const [failed, setFailed] = useState(false);
  if (!settings) return <Screen header={<Header back />} title="Reminders.">{null}</Screen>;

  const save = (next: ReminderSettings) => {
    setFailed(false);
    saveReminderSettings(next).catch(() => setFailed(true));
  };
  const change = <K extends keyof ReminderSettings>(key: K, patch: Partial<ReminderSettings[K]>) => save({ ...settings, [key]: { ...settings[key], ...patch } });
  const toggle = async (key: keyof ReminderSettings, on: boolean) => {
    if (on && remindersSupported) {
      const ok = await askForReminders();
      setAllowed(ok);
      if (!ok) return;
    }
    change(key, { on });
  };
  const anyOn = Object.values(settings).some(({ on }) => on);

  return (
    <Screen header={<Header back />} title="Reminders." subtitle="Everything is off until you switch it on.">
      {!remindersSupported ? <Notice title="Reminders come from the phone app" body="Choices made here are kept, but a browser cannot send them." /> : null}
      {remindersSupported && !allowed ? (
        <Notice
          tone="warning"
          title={anyOn ? "Your phone is blocking these" : "Your phone does not allow this yet"}
          body="Allow notifications for FytNova in your phone's settings."
          action={{ label: "Open settings", onPress: () => Linking.openSettings() }}
        />
      ) : null}
      {failed ? <Notice tone="warning" title="Not saved" body="Your phone could not save this. Please try again." /> : null}

      <Surface>
        <SwitchRow title="Training days" subtitle="Follows the days in your plan" value={settings.training.on} onChange={(on) => toggle("training", on)} />
        {settings.training.on ? <TimeRow label="At" value={settings.training.at} onChange={(at) => change("training", { at })} /> : null}
      </Surface>
      <Surface>
        <SwitchRow title="Meals" subtitle="An offer to log, three times a day" value={settings.meals.on} onChange={(on) => toggle("meals", on)} />
        {settings.meals.on ? (
          <>
            <TimeRow label="Breakfast" value={settings.meals.breakfast} onChange={(breakfast) => change("meals", { breakfast })} />
            <TimeRow label="Lunch" value={settings.meals.lunch} onChange={(lunch) => change("meals", { lunch })} />
            <TimeRow label="Dinner" value={settings.meals.dinner} onChange={(dinner) => change("meals", { dinner })} />
          </>
        ) : null}
      </Surface>
      <Surface>
        <SwitchRow title="Water" subtitle="Four times between morning and evening" value={settings.water.on} onChange={(on) => toggle("water", on)} />
      </Surface>
      <Surface>
        <SwitchRow title="Your week" subtitle="A look back on Sundays" value={settings.week.on} onChange={(on) => toggle("week", on)} />
        {settings.week.on ? <TimeRow label="At" value={settings.week.at} onChange={(at) => change("week", { at })} /> : null}
      </Surface>
      <Surface>
        <SwitchRow title="Use it up" subtitle="On the day something in your pantry should be eaten" value={settings.pantry.on} onChange={(on) => toggle("pantry", on)} />
      </Surface>
    </Screen>
  );
}

function TimeRow({ label, value, onChange }: { label: string; value: Clock; onChange: (value: Clock) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
      <Text tone="muted" style={{ flex: 1 }}>{label}</Text>
      <IconButton icon="remove" label={`${label}: 15 minutes earlier`} onPress={() => onChange(shiftClock(value, -QUARTER))} />
      <Text variant="bodyStrong" align="center" accessibilityLiveRegion="polite" style={{ minWidth: 76 }}>{clockLabel(value)}</Text>
      <IconButton icon="add" label={`${label}: 15 minutes later`} onPress={() => onChange(shiftClock(value, QUARTER))} />
    </View>
  );
}
