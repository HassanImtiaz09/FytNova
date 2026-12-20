import React from "react";
import { Text as RNText, type TextProps } from "react-native";
import { UI } from "@/constants/ui-colors";
import { type, type TypeVariant } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";

export type DSTextTone = "default" | "muted" | "accent" | "success" | "danger";

const toneColor = (tone: DSTextTone): string =>
  tone === "muted" ? UI.muted : tone === "accent" ? UI.gold : tone === "success" ? UI.green : tone === "danger" ? UI.red : UI.fg;

export interface DSTextProps extends TextProps {
  variant?: TypeVariant;
  tone?: DSTextTone;
  align?: "left" | "center" | "right";
}

/** Text in one of the design-system type styles. */
export function Text({ variant = "body", tone = "default", align, style, ...rest }: DSTextProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  return <RNText {...rest} style={[type[variant], { color: toneColor(tone), textAlign: align }, style]} />;
}
