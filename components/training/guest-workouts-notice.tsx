import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Button, ButtonRow, Notice } from "@/components/ds";
import { space } from "@/design/tokens";
import { addGuestWorkouts, countGuestWorkouts, leaveGuestWorkouts, type GuestCounts } from "@/lib/training/guest-workouts";
import { useTraining } from "@/lib/training/training-provider";

const NOTHING: GuestCounts = { workouts: 0, checkIns: 0 };
const counted = (count: number, one: string) => (count > 0 ? [`${count} ${one}${count === 1 ? "" : "s"}`] : []);

/**
 * After signing in: what was done on this phone as a guest can be added to the
 * account. It always asks, because the phone may have been someone else's.
 */
export function GuestWorkoutsNotice() {
  const { owner, ready, backUpNow } = useTraining();
  const account = ready && owner !== "guest" ? owner : null;
  const [count, setCount] = useState(NOTHING);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!account) return setCount(NOTHING);
    let current = true;
    countGuestWorkouts(account).then((n) => current && setCount(n), () => {});
    return () => {
      current = false;
    };
  }, [account]);

  const made = [...counted(count.workouts, "workout"), ...counted(count.checkIns, "check-in")].join(" and ");
  if (!account || !made) return null;
  const settle = async (change: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    try {
      await change();
      setCount(NOTHING);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: space.sm }}>
      <Notice
        title={`Made as a guest on this phone: ${made}`}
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
