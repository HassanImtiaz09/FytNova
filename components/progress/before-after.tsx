import React, { useState } from "react";
import { Image, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Text } from "@/components/ds";
import { PALETTES, UI } from "@/constants/ui-colors";
import { radius, size, space } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";

export interface DatedPhoto {
  uri: string;
  date: string;
}

const NUDGE = 0.1;

function DatePlate({ date, side }: { date: string; side: "left" | "right" }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  return (
    <View style={{ position: "absolute", top: space.md, [side]: space.md, backgroundColor: UI.sceneTextPlate, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: space.xs }}>
      <Text variant="caption" maxFontSizeMultiplier={1.4} style={{ color: PALETTES.dark.text }}>{date}</Text>
    </View>
  );
}

/** Two photos in one frame, with a line to drag between them. */
export function BeforeAfter({ left, right }: { left: DatedPhoto; right: DatedPhoto }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const [width, setWidth] = useState(0);
  const split = useSharedValue(0.5);
  const from = useSharedValue(0.5);
  const drag = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onStart(() => from.set(split.get()))
    .onUpdate(({ translationX }) => split.set(Math.min(1, Math.max(0, from.get() + translationX / Math.max(width, 1)))));
  const clip = useAnimatedStyle(() => ({ width: split.get() * width }));
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: split.get() * width - size.target / 2 }] }));
  const fill = { position: "absolute", top: 0, bottom: 0, left: 0, width } as const;

  return (
    <GestureDetector gesture={drag}>
      <View
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`Two photos: ${left.date} on the left, ${right.date} on the right`}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => split.set(Math.min(1, Math.max(0, split.get() + (nativeEvent.actionName === "increment" ? NUDGE : -NUDGE))))}
        style={{ width: "100%", aspectRatio: 3 / 4, borderRadius: radius.lg, overflow: "hidden", backgroundColor: UI.surface }}
      >
        <Image source={{ uri: right.uri }} resizeMode="cover" style={fill} />
        <Animated.View style={[{ position: "absolute", top: 0, bottom: 0, left: 0, overflow: "hidden" }, clip]}>
          <Image source={{ uri: left.uri }} resizeMode="cover" style={fill} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, bottom: 0, left: 0, width: size.target, alignItems: "center", justifyContent: "center" }, line]}>
          <View style={{ position: "absolute", top: 0, bottom: 0, width: 2, backgroundColor: UI.selected }} />
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: UI.selected, alignItems: "center", justifyContent: "center" }}>
            <MaterialIcons name="swap-horiz" size={24} color={UI.onSelected} />
          </View>
        </Animated.View>
        <DatePlate date={left.date} side="left" />
        <DatePlate date={right.date} side="right" />
      </View>
    </GestureDetector>
  );
}
