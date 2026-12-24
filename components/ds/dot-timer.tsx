import React from "react";
import { View } from "react-native";
import { UI } from "@/constants/ui-colors";
import { font } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { clockText, spokenTime } from "./format";
import { Text } from "./text";

export interface DotTimerProps {
  ms: number;
  /** Text height in points. */
  size?: number;
  /** Read before the time, such as "Rest remaining". */
  label: string;
  dimmed?: boolean;
}

/**
 * Dot-matrix time read-out. It is not a live region: a screen reader hears it
 * on focus instead of once a second.
 */
export function DotTimer({ ms, size = 64, label, dimmed }: DotTimerProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const color = dimmed ? UI.textSecondary : UI.selected;
  return (
    <View accessible accessibilityRole="timer" accessibilityLabel={`${label}: ${spokenTime(ms)}`}>
      <Text
        align="center"
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.2}
        style={{ fontFamily: font.dots, fontSize: size, lineHeight: size * 1.1, color }}
      >
        {clockText(ms).split(":").map((part, i) => (
          <React.Fragment key={i}>
            {/* The dot font's own colon reads as a dagger. */}
            {i > 0 ? <Text style={{ fontFamily: font.bold, fontSize: size * 0.8, lineHeight: size * 1.1, color }}>:</Text> : null}
            {part}
          </React.Fragment>
        ))}
      </Text>
    </View>
  );
}
