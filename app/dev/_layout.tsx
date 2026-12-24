import { Redirect, Slot } from "expo-router";

/** Pages for building the app. The released app sends people Home instead. */
export default function DevLayout() {
  return __DEV__ ? <Slot /> : <Redirect href="/" />;
}
