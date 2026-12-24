import React from "react";
import { View } from "react-native";
import { space } from "@/design/tokens";

/** Supporting buttons side by side. They stack when there is no room for both. */
export function ButtonRow({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
      {React.Children.toArray(children).map((child, i) => (
        <View key={i} style={{ flexGrow: 1, flexBasis: 140 }}>{child}</View>
      ))}
    </View>
  );
}
