/** A quick check-in that fits today's session to how the person feels. Always optional. */
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { Button, Header, Notice, Screen, Text } from "@/components/ds";
import { EnergyPicker } from "@/components/training/energy-picker";
import { saveEnergyCheckin } from "@/lib/energy-checkin";
import { estimateMinutes } from "@/lib/training/plan-parser";
import { adjustForEnergy, type Energy } from "@/lib/training/plan-store";
import { planStore } from "@/lib/training/runtime";
import { usePlan, useTraining } from "@/lib/training/training-provider";
import { useStartWorkout } from "@/lib/training/use-start-workout";

export default function CheckInScreen() {
  const router = useRouter();
  const { session: open } = useTraining();
  const startWorkout = useStartWorkout();
  const { view, energyToday } = usePlan();
  const [picked, setPicked] = useState<Energy | undefined>();
  const [failed, setFailed] = useState(false);
  const energy = picked ?? energyToday;
  const planned = view.today.session && !view.today.session.isRest && !view.today.done ? view.today.session : null;
  const adjusted = planned && adjustForEnergy(planned, energy);

  const save = async () => {
    if (!energy) return false;
    try {
      await planStore.setEnergy(energy);
      await saveEnergyCheckin(energy);
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)" as never));
  const start = async () => {
    if (adjusted && (await save())) await startWorkout(adjusted, { replace: true });
  };

  return (
    <Screen
      header={<Header back backIcon="close" backLabel="Skip" onBack={close} />}
      title="How are you feeling?"
      subtitle={planned ? "Today's session can fit around it." : "There is no session waiting today."}
      footer={
        <>
          {adjusted && !open ? <Button label="Start workout" trailingIcon="chevron-right" onPress={start} disabled={!energy} fullWidth /> : null}
          <Button
            label="Save for later"
            variant={adjusted && !open ? "secondary" : "primary"}
            onPress={async () => (await save()) && close()}
            disabled={!energy}
            fullWidth
          />
        </>
      }
    >
      {failed ? <Notice tone="warning" title="Your check-in was not saved" body="Please try again." /> : null}
      <EnergyPicker value={energy} onChange={setPicked} showEffect={planned !== null} />
      {adjusted && energy ? (
        <Text tone="muted" align="center" accessibilityLiveRegion="polite">
          {`${adjusted.title}: ${adjusted.exercises.length} exercises, about ${estimateMinutes(adjusted.exercises)} minutes`}
        </Text>
      ) : null}
      <Text variant="label" tone="muted" align="center">If you are unwell or something hurts, resting is the right choice. Your plan will wait.</Text>
    </Screen>
  );
}
