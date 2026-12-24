import { useRouter } from "expo-router";
import { View } from "react-native";
import { Empty } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { useThemeScheme } from "@/lib/theme-provider";

/** Where an old link or reminder ends up once its page is gone. */
export default function NotFound() {
  "use no memo";
  useThemeScheme();
  const router = useRouter();
  return (
    <View style={{ flex: 1, justifyContent: "center", backgroundColor: UI.canvas }}>
      <Empty
        icon="explore-off"
        title="This page is no longer here"
        body="What you have saved is still there."
        action={{ label: "Go to Home", onPress: () => router.replace("/") }}
      />
    </View>
  );
}
