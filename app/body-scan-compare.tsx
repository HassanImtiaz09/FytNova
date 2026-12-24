import { Redirect } from "expo-router";

/** Old address. Earlier scans are compared with the other progress photos now. */
export default function OldScanComparison() {
  return <Redirect href="/progress-photos" />;
}
