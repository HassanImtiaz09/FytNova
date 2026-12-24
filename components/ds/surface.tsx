import React from "react";
import { type ViewProps } from "react-native";
import { UI } from "@/constants/ui-colors";
import { cut, space, withAlpha } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { CutBox } from "./cut-box";

export interface SurfaceProps extends ViewProps {
  /** `accent` marks the thing in progress; `earned` is only for real milestones. */
  tone?: "raised" | "inset" | "accent" | "earned";
  padding?: keyof typeof space | 0;
}

/** The flat, cut-corner card used across the app. */
export function Surface({ tone = "raised", padding = "lg", style, children, ...rest }: SurfaceProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const look = {
    raised: { fill: UI.surface, stroke: UI.borderDecorative },
    inset: { fill: UI.canvas, stroke: UI.borderDecorative },
    accent: { fill: UI.surface, stroke: UI.selected },
    earned: { fill: withAlpha(UI.achievement, 0.1), stroke: UI.achievement },
  }[tone];
  return (
    <CutBox {...rest} cut={cut.card} corners={["br"]} fill={look.fill} stroke={look.stroke} style={[{ padding: padding === 0 ? 0 : space[padding] }, style]}>
      {children}
    </CutBox>
  );
}
