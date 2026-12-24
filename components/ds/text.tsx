import React from "react";
import { Text as RNText, type TextProps } from "react-native";
import { UI, type UIColorMap } from "@/constants/ui-colors";
import { type, type TypeVariant } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";

export type DSTextTone = "default" | "muted" | "accent" | "selected" | "achievement" | "success" | "danger" | "onAction" | "onScene";

const TONES: Record<DSTextTone, keyof UIColorMap> = {
  default: "text",
  muted: "textSecondary",
  accent: "action",
  selected: "selected",
  achievement: "achievement",
  success: "success",
  danger: "danger",
  onAction: "onAction",
  onScene: "text",
};

export interface DSTextProps extends TextProps {
  variant?: TypeVariant;
  tone?: DSTextTone;
  align?: "left" | "center" | "right";
}

/** Text in one of the design-system styles. */
export function Text({ variant = "body", tone = "default", align, style, ...rest }: DSTextProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  return <RNText {...rest} style={[type[variant], { color: UI[TONES[tone]] as string, textAlign: align }, style]} />;
}
