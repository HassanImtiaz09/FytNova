import React from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { UI } from "@/constants/ui-colors";
import { space, type } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { STAR_PATH } from "./star-path";
import { Text } from "./text";

export function Star({ size = 24, color }: { size?: number; color?: string }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={STAR_PATH} fill={color ?? UI.selected} />
    </Svg>
  );
}

/** Star and name, as text: a stand-in until the final logo is approved. */
export function Wordmark() {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="FytNova" style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
      <Star size={22} />
      <Text maxFontSizeMultiplier={1.3} style={{ ...type.eyebrow, fontSize: 24, lineHeight: 28 }}>FytNova</Text>
    </View>
  );
}
