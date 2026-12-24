/** Form check. New checks are off until the AI's answers have been compared with real coaches. */
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { Divider, Header, Notice, Screen, SectionHeader, Surface, Text } from "@/components/ds";
import { space } from "@/design/tokens";

/** Saved by earlier versions of this screen. */
const HISTORY_KEY = "@peakpulse_form_history";

interface PastCheck {
  id: string;
  exercise: string;
  score: number;
  date: string;
}

function usePastChecks(): PastCheck[] {
  const [checks, setChecks] = useState<PastCheck[]>([]);
  useEffect(() => {
    AsyncStorage.getItem(HISTORY_KEY)
      .then((raw) => setChecks(raw ? JSON.parse(raw) : []))
      .catch(() => {});
  }, []);
  return checks;
}

export default function FormCheckScreen() {
  const router = useRouter();
  const checks = usePastChecks();
  return (
    <Screen header={<Header back />} title="Form check.">
      <Notice
        title="Paused for now"
        body="An AI scored your videos, and nobody has compared its scores with a real coach's. It stays off until someone has."
        action={{ label: "See how exercises are done", onPress: () => router.push("/exercise-library") }}
      />
      {checks.length ? (
        <>
          <SectionHeader title="Your earlier checks" />
          <Surface padding="md">
            {checks.map(({ id, exercise, score, date }, i) => (
              <React.Fragment key={id}>
                {i > 0 ? <Divider /> : null}
                <View accessible style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.md, paddingVertical: space.md }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{exercise}</Text>
                    <Text variant="caption" tone="muted">{new Date(date).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" })}</Text>
                  </View>
                  <Text tone="muted">{`AI score ${score}`}</Text>
                </View>
              </React.Fragment>
            ))}
          </Surface>
        </>
      ) : null}
    </Screen>
  );
}
