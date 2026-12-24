import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Button, ButtonRow, Notice, counted, listed } from "@/components/ds";
import { space } from "@/design/tokens";
import { addGuestThings, findGuestThings, leaveGuestThings, NOTHING, type GuestThings } from "@/lib/training/guest-workouts";
import { usePlan, useTraining } from "@/lib/training/training-provider";
import { trpc } from "@/lib/trpc";

const describe = ({ open, plan, built, done, checkIns }: GuestThings) =>
  listed([
    open && "a workout in progress",
    plan && "a plan",
    built > 0 && counted(built, "workout of your own", "workouts of your own"),
    done > 0 && counted(done, "workout done", "workouts done"),
    checkIns > 0 && counted(checkIns, "check-in"),
  ]);

/**
 * After signing in: what was made on this phone as a guest can be added to the
 * account. It always asks, because the phone may have been someone else's.
 */
export function GuestWorkoutsNotice({ onAdded }: { onAdded?: () => void }) {
  const { client } = trpc.useUtils();
  const { owner, ready, session, backUpNow } = useTraining();
  const { plan } = usePlan();
  const account = ready && owner !== "guest" ? owner : null;
  const [found, setFound] = useState(NOTHING);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!account) return setFound(NOTHING);
    let current = true;
    findGuestThings(account).then((things) => current && setFound(things), () => {});
    return () => {
      current = false;
    };
  }, [account]);

  // An account that has a plan or an open workout keeps it, so the guest's is not on offer.
  const made = describe({ ...found, open: found.open && !session, plan: found.plan && !plan });
  if (!account || !made) return null;
  const settle = async (change: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    try {
      await change();
      setFound(NOTHING);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const add = () =>
    settle(async () => {
      await addGuestThings(account, () => client.workoutPlan.getActive.query());
      backUpNow();
      onAdded?.();
    });
  return (
    <View style={{ gap: space.sm }}>
      <Notice
        title={`Made as a guest on this phone: ${made}`}
        body={failed ? "It could not be added and is still on this phone. Check your connection and try again." : "Is it yours? You can add it to your account."}
        tone={failed ? "warning" : "info"}
      />
      <ButtonRow>
        <Button label="Add to my account" variant="secondary" loading={busy} onPress={add} fullWidth />
        <Button label="Not mine" variant="ghost" disabled={busy} onPress={() => settle(() => leaveGuestThings(account))} fullWidth />
      </ButtonRow>
    </View>
  );
}
