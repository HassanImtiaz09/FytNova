import { Redirect } from "expo-router";

/** Old address. There is one check-in now. */
export default function OldDailyCheckIn() {
  return <Redirect href="/progress-checkin" />;
}
