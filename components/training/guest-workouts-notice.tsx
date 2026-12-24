import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Button, ButtonRow, Notice } from "@/components/ds";
import { space } from "@/design/tokens";
import { addGuestWorkouts, countGuestWorkouts, leaveGuestWorkouts } from "@/lib/training/guest-workouts";
import { useTraining } from "@/lib/training/training-provider";

/**
 * After signing in: workouts done on this phone as a guest can be added to the
 * account. It always asks, because the phone may have been someone else's.
 */
export function GuestWorkoutsNotice() {
  const { owner, ready, backUpNow } = useTraining();
  const account = ready && owner !== "guest" ? owner : null;
  const [count, setCount] = useState(0);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!account) return setCount(0);
    let current = true;
    countGuestWorkouts(account).then((n) => current && setCount(n), () => {});
    return () => {
      current = false;
    };
  }, [account]);

  if (!account || count === 0) return null;
  const settle = async (change: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    try {
      await change();
      setCount(0);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: space.sm }}>
      <Notice
        title={count === 1 ? "There's a guest workout on this phone" : `There are ${count} guest workouts on this phone`}
        body={failed ? "They could not be added. They are still on this phone." : "Are they yours? You can add them to your account."}
        tone={failed ? "warning" : "info"}
      />
      <ButtonRow>
        <Button label="Add to my account" variant="secondary" loading={busy} onPress={() => settle(() => addGuestWorkouts(account).then(backUpNow))} fullWidth />
        <Button label="Not mine" variant="ghost" disabled={busy} onPress={() => settle(() => leaveGuestWorkouts(account))} fullWidth />
      </ButtonRow>
    </View>
  );
}
