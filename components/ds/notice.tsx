import React from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { UI } from "@/constants/ui-colors";
import { cut, space, withAlpha } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { Button } from "./button";
import { CutBox } from "./cut-box";
import { Text } from "./text";

type IconName = keyof typeof MaterialIcons.glyphMap;

export interface NoticeProps {
  tone?: "info" | "success" | "warning" | "danger" | "earned";
  title: string;
  body?: string;
  icon?: IconName;
  /** Beside a title on its own, and below when there is more to read. */
  action?: { label: string; onPress: () => void };
}

/** Something the person should know, with at most one thing to do about it. */
export function Notice({ tone = "info", title, body, icon, action }: NoticeProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const look: { color: string; icon: IconName } = {
    info: { color: UI.selected, icon: "info-outline" as const },
    success: { color: UI.success, icon: "check-circle-outline" as const },
    warning: { color: UI.warning, icon: "warning-amber" as const },
    danger: { color: UI.danger, icon: "error-outline" as const },
    earned: { color: UI.achievement, icon: "auto-awesome" as const },
  }[tone];
  return (
    <CutBox
      cut={cut.chip}
      corners={["br"]}
      fill={withAlpha(look.color, 0.1)}
      stroke={look.color}
      accessibilityRole={tone === "danger" ? "alert" : undefined}
      accessibilityLiveRegion="polite"
      style={{ padding: space.md, gap: space.sm }}
    >
      <View style={{ flexDirection: "row", gap: space.md, alignItems: body ? "flex-start" : "center" }}>
        <MaterialIcons name={icon ?? look.icon} size={22} color={look.color} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{title}</Text>
          {body ? <Text variant="label" tone="muted">{body}</Text> : null}
        </View>
        {action && !body ? <Button variant="ghost" label={action.label} onPress={action.onPress} /> : null}
      </View>
      {action && body ? <Button variant="secondary" label={action.label} onPress={action.onPress} /> : null}
    </CutBox>
  );
}

export interface EmptyProps {
  icon: IconName;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}

/** Says plainly that there is nothing yet, and what to do next. */
export function Empty({ icon, title, body, action }: EmptyProps) {
  "use no memo";
  useThemeScheme();
  return (
    <View style={{ alignItems: "center", gap: space.md, paddingVertical: space.xxxl, paddingHorizontal: space.lg }}>
      <CutBox cut={cut.chip} fill={UI.surface} stroke={UI.borderDecorative} style={{ width: 64, height: 64, alignItems: "center", justifyContent: "center" }}>
        <MaterialIcons name={icon} size={28} color={UI.selected} />
      </CutBox>
      <Text variant="section" align="center">{title}</Text>
      {body ? <Text tone="muted" align="center">{body}</Text> : null}
      {action ? <View><Button variant="secondary" label={action.label} onPress={action.onPress} /></View> : null}
    </View>
  );
}
