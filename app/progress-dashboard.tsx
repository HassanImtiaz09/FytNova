/** Body trends: the weight, body fat and notes someone chose to add. */
import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Button, Chip, Divider, Empty, Header, IconButton, ListRow, Notice, Screen, SectionHeader, Sheet, Surface, Text } from "@/components/ds";
import { dayText, TrendChart } from "@/components/progress/trend-chart";
import { space } from "@/design/tokens";
import { useToday } from "@/hooks/use-today";
import type { BodyEntry } from "@/lib/progress/body-log";
import { amountText, readingsOf } from "@/lib/progress/trend";
import { useBodyLog } from "@/lib/progress/use-body-log";

const PERIODS = [
  { label: "3 months", days: 91 },
  { label: "1 year", days: 365 },
  { label: "All", days: null },
];
const FIRST_SHOWN = 10;
const DAY = 86_400_000;

const describe = ({ weightKg, bodyFatPercent, guessed, photo, note }: BodyEntry) =>
  [
    weightKg !== undefined && amountText(weightKg, "kg"),
    bodyFatPercent !== undefined && `${amountText(bodyFatPercent, "%")} body fat${guessed ? " (an AI's guess)" : ""}`,
    photo && "Photo",
    note,
  ]
    .filter(Boolean)
    .join(" · ");

export default function BodyTrendsScreen() {
  const router = useRouter();
  const { log, unreadable, waiting, remove } = useBodyLog();
  const add = () => router.push("/progress-checkin");
  return (
    <Screen
      header={<Header back />}
      title="Body trends."
      subtitle="Only what you add yourself. All of it is optional."
      footer={log && log.length > 0 ? <Button label="Add a check-in" icon="add" onPress={add} fullWidth /> : undefined}
    >
      {unreadable ? <Notice tone="warning" title="Your check-ins could not be read" body="They are still on this phone. Closing and opening the app may help." /> : null}
      {log?.length === 0 ? (
        <Empty icon="monitor-weight" title="No check-ins yet" body="Add your weight, a photo or a note whenever you like." action={{ label: "Add a check-in", onPress: add }} />
      ) : null}
      {log && log.length > 0 ? (
        <>
          <Trends log={log} />
          <CheckIns log={log} onRemove={remove} />
          {waiting ? <Text variant="caption" tone="muted">Some of these are not in your account yet. They are backed up when you are online.</Text> : null}
        </>
      ) : null}
    </Screen>
  );
}

function Trends({ log }: { log: BodyEntry[] }) {
  const today = useToday();
  const [period, setPeriod] = useState(PERIODS[0]);
  const since = period.days === null ? 0 : today.getTime() - period.days * DAY;
  const charts = [
    { title: "Weight", unit: "kg", all: readingsOf(log, "weightKg"), readings: readingsOf(log, "weightKg", since) },
    { title: "Body fat", unit: "%", all: readingsOf(log, "bodyFatPercent"), readings: readingsOf(log, "bodyFatPercent", since) },
  ].filter(({ all }) => all.length > 0);
  if (charts.length === 0) return null;
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Period" style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {PERIODS.map((option) => (
          <Chip key={option.label} role="radio" label={option.label} selected={option === period} onPress={() => setPeriod(option)} />
        ))}
      </View>
      {charts.map(({ title, unit, readings }) => (
        <Surface key={title}>
          {readings.length > 0 ? (
            // A new key per set of readings, so the chosen reading starts at the latest again.
            <TrendChart key={`${period.label}-${readings.length}`} title={title} unit={unit} readings={readings} />
          ) : (
            <Text tone="muted">{`${title}: nothing in this period.`}</Text>
          )}
        </Surface>
      ))}
    </>
  );
}

function CheckIns({ log, onRemove }: { log: BodyEntry[]; onRemove: (entry: BodyEntry) => Promise<void> }) {
  const [all, setAll] = useState(false);
  const [chosen, setChosen] = useState<BodyEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const close = () => {
    setChosen(null);
    setFailed(false);
  };
  const confirm = async (entry: BodyEntry) => {
    setBusy(true);
    setFailed(false);
    try {
      await onRemove(entry);
      close();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const dateOf = (entry: BodyEntry) => dayText(new Date(entry.at).getTime());
  return (
    <>
      <SectionHeader title="Check-ins" />
      <Surface padding="md">
        {(all ? log : log.slice(0, FIRST_SHOWN)).map((entry, i) => (
          <React.Fragment key={entry.id}>
            {i > 0 ? <Divider /> : null}
            <ListRow
              title={dateOf(entry)}
              subtitle={describe(entry)}
              trailing={<IconButton icon="delete-outline" label={`Delete the check-in of ${dateOf(entry)}`} onPress={() => setChosen(entry)} />}
            />
          </React.Fragment>
        ))}
      </Surface>
      {!all && log.length > FIRST_SHOWN ? <Button label={`Show all ${log.length}`} variant="ghost" onPress={() => setAll(true)} /> : null}
      <Sheet visible={chosen !== null} onClose={close} title="Delete this check-in?">
        {chosen ? (
          <>
            <Text tone="muted">{`${dateOf(chosen)}: ${describe(chosen)}`}</Text>
            {failed ? <Notice tone="warning" title="It was not deleted" body="It is also in your account, so this needs a connection. Please try again." /> : null}
            <Button label="Delete" variant="secondary" destructive loading={busy} onPress={() => confirm(chosen)} fullWidth />
            <Button label="Keep it" variant="ghost" disabled={busy} onPress={close} fullWidth />
          </>
        ) : null}
      </Sheet>
    </>
  );
}
