// Web stub for react-native-maps — used automatically on web platform
import React from "react";
import { UI } from "@/constants/ui-colors";
import { View, Text } from "react-native";

export const Marker = (_props: any) => null;

export default function MapView({ children, style, ...props }: any) {
  return (
    <View style={[{ backgroundColor: "#13131F", alignItems: "center", justifyContent: "center" }, style]}>
      <Text style={{ fontSize: 32, marginBottom: 6 }}>🗺️</Text>
      <Text style={{ color: UI.textSecondary, fontSize: 12 }}>Map available on iOS & Android</Text>
    </View>
  );
}
