// App entry. Loads Expo Router, then registers the Android home-screen
// widget handler (a no-op on other platforms).
import "expo-router/entry";
import { Platform } from "react-native";

if (Platform.OS === "android") {
  // Required lazily so web and iOS bundles never load the Android widget module.
  const { registerWidgetTaskHandler } = require("react-native-android-widget");
  const { widgetTaskHandler } = require("./widgets/widget-task-handler");
  registerWidgetTaskHandler(widgetTaskHandler);
}
