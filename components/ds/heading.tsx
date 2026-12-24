import React, { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { UI } from "@/constants/ui-colors";
import { space, type } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { Text } from "./text";

/** The small slanted stroke that marks headings. */
export function Slash({ height = 24, color }: { height?: number; color?: string }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  return <View style={{ width: 4, height, borderRadius: 1, marginHorizontal: height * 0.16, backgroundColor: color ?? UI.selected, transform: [{ skewX: "-24deg" }] }} />;
}

/** Slanted capitals wrap badly, so longer headings use upright text. */
const LONGEST_SLANTED_HEADING = 28;

export interface HeadingProps {
  children: string;
  /** `hero` for a screen's one headline, `title` for screens, `group` above a list. */
  level?: "hero" | "title" | "group";
  slash?: "before" | "after" | "none";
  slashColor?: string;
  align?: "left" | "center";
  action?: React.ReactNode;
}

export function Heading({ children, level = "title", slash = level === "group" ? "none" : "after", slashColor, align = "left", action }: HeadingProps) {
  "use no memo";
  useThemeScheme();
  const { fontScale } = useWindowDimensions();
  const [height, setHeight] = useState(0);
  const isGroup = level === "group";
  const upright = !isGroup && children.length > LONGEST_SLANTED_HEADING;
  const style = upright ? { ...type.section, fontSize: 26, lineHeight: 32 } : isGroup ? type.eyebrow : type[level];
  const bar = <Slash height={isGroup ? 16 : level === "hero" ? 30 : 24} color={slashColor ?? (level === "hero" ? UI.action : UI.selected)} />;
  // Beside two lines of text the slash points at nothing, so it fades but keeps its place.
  const wrapped = height > style.lineHeight * fontScale * 1.5;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs, justifyContent: align === "center" ? "center" : "flex-start" }}>
      {slash === "before" ? bar : null}
      <Text accessibilityRole="header" onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)} align={align} style={[style, { flexShrink: 1, color: isGroup ? UI.selected : UI.text }]}>
        {children}
      </Text>
      {slash === "after" ? <View style={{ opacity: wrapped ? 0 : 1 }}>{bar}</View> : null}
      {action ? <View style={{ marginLeft: "auto" }}>{action}</View> : null}
    </View>
  );
}
