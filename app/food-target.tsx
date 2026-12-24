/** Work out, change or remove the daily calorie target. Always optional. */
import React, { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Button, Header, Notice, Screen } from "@/components/ds";
import { BodyDetailsForm, TargetSummary } from "@/components/nutrition/food-target-form";
import { loadTarget, useCalories } from "@/lib/calorie-context";
import { NO_DETAILS, estimateTarget, withCalories, type BodyDetails } from "@/lib/nutrition/food-target";
import { useSaveProfile } from "@/lib/profile/use-save-profile";
import { usePreferences } from "@/lib/training/use-preferences";

export default function FoodTargetScreen() {
  const router = useRouter();
  const goal = usePreferences()?.goal ?? "maintain";
  const { hasTarget, saveTarget } = useCalories();
  const saveProfile = useSaveProfile();
  const [details, setDetails] = useState<BodyDetails>(NO_DETAILS);
  const [ownCalories, setOwnCalories] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    loadTarget().then((saved) => {
      if (!current || !saved.details) return;
      setDetails(saved.details);
      setOwnCalories(saved.target?.calories ?? null);
    });
    return () => {
      current = false;
    };
  }, []);

  const estimate = estimateTarget(details, goal);
  const target = estimate && ownCalories !== null ? withCalories(estimate, ownCalories) : estimate;

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    try {
      await work();
      if (router.canGoBack()) router.back();
      else router.replace("/(tabs)/meals" as never);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Screen
      header={<Header back />}
      title="Your food target."
      subtitle="A daily number to compare with, if you want one."
      footer={
        <>
          <Button
            label={target ? `Save ${target.calories.toLocaleString("en-GB")} kcal` : "Save my target"}
            disabled={!target}
            loading={busy}
            fullWidth
            onPress={() =>
              run(async () => {
                if (!target) return;
                await saveTarget(target);
                await saveProfile({ body: target.details, calorieTarget: target.calories }).catch(() => {}); // The phone's copy is what counts here.
              })
            }
          />
          {hasTarget ? <Button label="Use no target" variant="secondary" disabled={busy} fullWidth onPress={() => run(() => saveTarget(null))} /> : null}
        </>
      }
    >
      {failed ? <Notice tone="warning" title="Not saved" body="Your phone could not save this. Please try again." /> : null}
      <BodyDetailsForm
        value={details}
        onChange={(next) => {
          setDetails(next);
          setOwnCalories(null);
        }}
      />
      {target ? <TargetSummary target={target} onChangeCalories={setOwnCalories} /> : null}
    </Screen>
  );
}
