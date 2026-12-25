import React from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { UI } from "@/constants/ui-colors";
import { cut, size, space } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { CutBox } from "./cut-box";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";

type IconName = keyof typeof MaterialIcons.glyphMap;

/** Outlined icon square used in cards and rows. */
export function IconTile({ icon, color, size: side = 44 }: { icon: IconName; color?: string; size?: number }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const tint = color ?? UI.selected;
  return (
    <CutBox cut={cut.chip} fill={UI.canvas} stroke={tint} style={{ width: side, height: side, alignItems: "center", justifyContent: "center" }}>
      <MaterialIcons name={icon} size={side * 0.5} color={tint} />
    </CutBox>
  );
}

export interface ListRowProps {
  icon?: IconName;
  /** Replaces the icon, with a photo for example. */
  leading?: React.ReactNode;
  title: string;
  subtitle?: string;
  /** Short text at the right, such as "3 × 10". */
  value?: string;
  onPress?: () => void;
  accent?: string;
  disabled?: boolean;
  /** Replaces the chevron. */
  trailing?: React.ReactNode;
}

/** A row with an icon, title, detail and value. It shows a chevron only when it opens something. */
export function ListRow({ icon, leading, title, subtitle, value, onPress, accent, disabled, trailing }: ListRowProps) {
  "use no memo";
  useThemeScheme();
  const content = (
    <>
      {leading ?? (icon ? <IconTile icon={icon} color={accent} size={40} /> : null)}
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? <Text variant="label" tone="muted">{subtitle}</Text> : null}
      </View>
      {value ? <Text variant="bodyStrong" tone="muted">{value}</Text> : null}
      {trailing ?? (onPress ? <MaterialIcons name="chevron-right" size={24} color={UI.textSecondary} /> : null)}
    </>
  );
  const layout = { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: size.primaryButton, paddingVertical: space.sm } as const;
  if (!onPress) return <View style={layout}>{content}</View>;
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle, value].filter(Boolean).join(". ")}
      accessibilityState={{ disabled: !!disabled }}
      style={{ ...layout, opacity: disabled ? 0.45 : 1 }}
    >
      {content}
    </PressableScale>
  );
}

/** Hairline between rows inside one card. */
export function Divider() {
  "use no memo";
  useThemeScheme();
  return <View style={{ height: 1, backgroundColor: UI.borderDecorative, opacity: 0.6 }} />;
}
