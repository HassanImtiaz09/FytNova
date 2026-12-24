/** Connecting Apple Health or Health Connect, and what they recorded today. */
import React, { useState } from "react";
import { Linking, View } from "react-native";
import { FeatureGate } from "@/components/feature-gate";
import { Button, Divider, Header, Notice, Screen, SectionHeader, Surface, Text } from "@/components/ds";
import { LinkList } from "@/components/navigation/link-list";
import { space } from "@/design/tokens";
import { useWearable, type WearableStats } from "@/lib/wearable-context";

type Problem = "denied" | "missing" | "nothing-new";

const recorded = (value: number | null, unit: string) => (value ? `${value.toLocaleString()} ${unit}`.trim() : "Not recorded");

function Today({ stats }: { stats: WearableStats }) {
  const rows = [
    ["Steps", recorded(stats.steps, "")],
    ["Active energy", recorded(stats.activeCalories, "kcal")],
    ["Sleep", recorded(stats.sleepHours, "h")],
    ["Resting heart rate", recorded(stats.restingHeartRate, "bpm")],
  ];
  return (
    <Surface padding="md">
      {rows.map(([name, value], i) => (
        <React.Fragment key={name}>
          {i > 0 ? <Divider /> : null}
          <View accessible style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: space.sm, paddingVertical: space.md }}>
            <Text>{name}</Text>
            <Text variant="bodyStrong">{value}</Text>
          </View>
        </React.Fragment>
      ))}
    </Surface>
  );
}

function HealthConnection() {
  const { stats, isConnected, permissionStatus, healthSourceName: source, isHealthPlatformAvailable, requestPermissions, syncFromHealthPlatform, syncing } = useWearable();
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  if (!isHealthPlatformAvailable) return <Notice title="Health data comes from the phone app" body="A browser cannot read Apple Health or Health Connect." />;

  const connect = async () => {
    setAsking(true);
    setProblem(null);
    const { status } = await requestPermissions();
    if (status !== "granted") setProblem(status === "unavailable" ? "missing" : "denied");
    setAsking(false);
  };
  const refresh = async () => setProblem((await syncFromHealthPlatform()) ? null : "nothing-new");

  const problems: Record<Problem, React.ReactNode> = {
    denied: <Notice tone="warning" title="Not allowed yet" body={`Allow FytNova in the ${source} settings, then try again.`} action={{ label: "Open settings", onPress: () => Linking.openSettings() }} />,
    missing: <Notice tone="warning" title={`${source} is not available`} body="This phone or this version of the app cannot reach it." />,
    "nothing-new": <Notice tone="warning" title="Nothing came back" body={`Check that your watch or phone shares with ${source}.`} />,
  };

  if (permissionStatus !== "granted")
    return (
      <>
        <Text tone="muted">{`FytNova can read your steps, heart rate, sleep and energy from ${source}, and save your workouts there. Everything else works without it.`}</Text>
        {problem ? problems[problem] : null}
        <Button label={`Connect ${source}`} loading={asking} onPress={connect} />
      </>
    );

  return (
    <>
      <SectionHeader title="Today" />
      {isConnected ? <Today stats={stats} /> : <Text tone="muted">Nothing recorded yet.</Text>}
      {problem ? problems[problem] : null}
      <Button label="Check again" variant="secondary" loading={syncing} onPress={refresh} />
      <LinkList rows={[{ icon: "show-chart", title: "Health trends", route: "/health-trends" }]} />
    </>
  );
}

export default function HealthConnectionScreen() {
  return (
    <FeatureGate feature="wearable_sync" message="Read steps, heart rate and sleep from Apple Health or Health Connect.">
      <Screen header={<Header back />} title="Health data." subtitle="From your phone, watch or ring.">
        <HealthConnection />
        <Text variant="caption" tone="muted">Fitbit, Garmin, WHOOP, Samsung Health and Oura can share with Apple Health or Health Connect. Switch that on in their own app.</Text>
      </Screen>
    </FeatureGate>
  );
}
