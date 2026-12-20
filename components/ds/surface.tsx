import React from "react";
import { View, type ViewProps } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { UI } from "@/constants/ui-colors";
import { elevation, radius, space, withAlpha } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";

export interface SurfaceProps extends ViewProps {
  /** `raised` (default) card, `inset` quieter panel, `accent` gold-tinted hero. */
  tone?: "raised" | "inset" | "accent";
  padding?: keyof typeof space | 0;
}

/** The card/panel used across the app: hairline border, soft depth, rounded. */
export function Surface({ tone = "raised", padding = "lg", style, children, ...rest }: SurfaceProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const pad = padding === 0 ? 0 : space[padding];
  const base = {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tone === "accent" ? withAlpha(UI.gold, 0.28) : UI.border,
    backgroundColor: tone === "inset" ? UI.bg : UI.surface,
    overflow: "hidden" as const,
  };
  return (
    <View {...rest} style={[base, tone !== "inset" && elevation.card, style]}>
      {tone === "accent" && (
        <LinearGradient
          colors={[withAlpha(UI.gold, 0.16), withAlpha(UI.gold, 0.02)]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        />
      )}
      <View style={{ padding: pad }}>{children}</View>
    </View>
  );
}
