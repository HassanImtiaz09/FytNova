import { Redirect } from "expo-router";

/** The companion now lives in You. Older links still arrive here. */
export default function CompanionRedirect() {
  return <Redirect href={"/(tabs)/you" as never} />;
}
