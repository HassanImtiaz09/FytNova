import React, { useState } from "react";
import { View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { UI } from "@/constants/ui-colors";
import { cut, size, space, type } from "@/design/tokens";
import { noted } from "@/lib/last-steps/last-steps";
import { useThemeScheme } from "@/lib/theme-provider";
import { CutBox } from "./cut-box";
import { PressableScale } from "./pressable-scale";
import { Spinner } from "./spinner";
import { Text } from "./text";

type IconName = keyof typeof MaterialIcons.glyphMap;

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  /** One `primary` per screen. `cobalt` and `secondary` support it; `ghost` is text only. */
  variant?: "primary" | "cobalt" | "secondary" | "ghost";
  icon?: IconName;
  /** Shown at the right-hand edge of a primary button. */
  trailingIcon?: IconName;
  loading?: boolean;
  /** Briefly true once the work is really saved. */
  confirmed?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  /** For an action that removes something. */
  destructive?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

/** Long labels switch from slanted capitals to upright text, which wraps better. */
const LONGEST_SLANTED_LABEL = 22;

export function Button({
  label,
  onPress,
  variant = "primary",
  icon,
  trailingIcon,
  loading,
  confirmed,
  disabled,
  fullWidth,
  destructive,
  accessibilityLabel,
  accessibilityHint,
}: ButtonProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const [pressed, setPressed] = useState(false);
  const isPrimary = variant === "primary";
  const isFilled = isPrimary || variant === "cobalt";
  const isGhost = variant === "ghost";

  const ink = disabled
    ? UI.textSecondary
    : isPrimary
      ? UI.onAction
      : variant === "cobalt"
        ? UI.onSecondaryAction
        : destructive
          ? UI.danger
          : isGhost
            ? UI.selected
            : UI.text;
  const fill = disabled && isFilled
    ? UI.raised
    : isPrimary
      ? pressed ? [UI.actionPressed, UI.actionPressed] : UI.actionGradient
      : variant === "cobalt"
        ? UI.cobaltGradient
        : variant === "secondary"
          ? pressed ? UI.raised : UI.surface
          : undefined;
  const stroke = variant === "secondary" ? (disabled ? UI.borderDecorative : destructive ? UI.danger : UI.borderControl) : undefined;
  const slanted = isPrimary && label.length <= LONGEST_SLANTED_LABEL;
  const shownIcon: IconName | undefined = confirmed ? "check" : icon;

  return (
    <PressableScale
      onPress={noted(label, onPress)}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={{ alignSelf: fullWidth ? "stretch" : "flex-start" }}
    >
      <CutBox
        cut={cut.control}
        fill={fill}
        stroke={stroke}
        strokeWidth={1.25}
        style={{
          minHeight: isPrimary ? size.primaryButton : size.target,
          paddingHorizontal: isGhost ? space.sm : isPrimary || !fullWidth ? space.xl : space.md,
          paddingVertical: space.sm,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: space.sm,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, flexShrink: 1 }}>
          {loading ? <Spinner color={ink} label="" /> : shownIcon ? <MaterialIcons name={shownIcon} size={20} color={ink} /> : null}
          <Text
            align="center"
            style={[slanted ? { ...type.eyebrow, fontSize: 21, lineHeight: 26 } : type.button, { color: ink, flexShrink: 1 }]}
          >
            {label}
          </Text>
        </View>
        {trailingIcon && !loading ? (
          <View style={{ position: "absolute", right: space.lg, top: 0, bottom: 0, justifyContent: "center" }}>
            <MaterialIcons name={trailingIcon} size={24} color={ink} />
          </View>
        ) : null}
      </CutBox>
    </PressableScale>
  );
}

export interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  tone?: "default" | "selected";
  /** Only on top of a photo or the camera, where the theme's colours might not show. */
  color?: string;
}

/** A 48-point icon button. The label is read aloud, so it is required. */
export function IconButton({ icon, label, onPress, disabled, tone = "default", color }: IconButtonProps) {
  "use no memo";
  useThemeScheme();
  return (
    <PressableScale
      onPress={noted(icon, onPress)} // The label can be private, such as "Delete the check-in of 24 December".
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={{ width: size.target, height: size.target, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.45 : 1 }}
    >
      <MaterialIcons name={icon} size={24} color={color ?? (tone === "selected" ? UI.selected : UI.text)} />
    </PressableScale>
  );
}
