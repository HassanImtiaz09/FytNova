/** Form check. New checks are off until the AI's answers have been compared with real coaches. */
import React, { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { Divider, Header, ListRow, Notice, Screen, SectionHeader, Surface } from "@/components/ds";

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
                <ListRow title={exercise} subtitle={new Date(date).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" })} value={`AI score ${score}`} />
              </React.Fragment>
            ))}
          </Surface>
        </>
      ) : null}
    </Screen>
  );
}
