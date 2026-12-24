import React, { useEffect } from "react";
import { UI } from "@/constants/ui-colors";
import { View, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/hooks/use-auth";

export default function LogoutScreen() {
  const router = useRouter();
  const { logout } = useAuth();

  useEffect(() => {
    logout().then(() => router.replace("/(tabs)" as any));
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: UI.canvas, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator size="large" color={UI.recovery} />
    </View>
  );
}
