"use no memo";
// Home-screen companion widget: the companion's egg, its message for the time
// of day and the level bar. Android draws a widget as a still picture, so the
// egg doesn't breathe here as it does in the app. Always in the dark colours:
// a widget cannot follow the app's theme.
import React from "react";
import { FlexWidget, SvgWidget, TextWidget } from "react-native-android-widget";
import { EGG_SVG } from "../components/companion/egg-art";
import { PALETTES } from "../constants/ui-colors";

const { surface, text, textSecondary, selected, track } = PALETTES.dark;
const COLORS = { surface, text, textSecondary, selected, track } as Record<"surface" | "text" | "textSecondary" | "selected" | "track", `#${string}`>;

export interface CompanionWidgetProps {
  headline: string;
  detail: string;
  level: number;
  /** 0 to 1 progress through the current level. */
  progress: number;
}

export function CompanionWidget({ headline, detail, level, progress }: CompanionWidgetProps) {
  const filled = Math.max(0.02, Math.min(1, progress));
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`FytNova companion. ${headline}. ${detail} Level ${level}.`}
      style={{
        height: "match_parent",
        width: "match_parent",
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        borderRadius: 24,
        paddingHorizontal: 16,
        paddingVertical: 12,
      }}
    >
      <SvgWidget svg={EGG_SVG} style={{ height: 96, width: 96 }} />
      <FlexWidget style={{ marginLeft: 12, flex: 1, flexDirection: "column" }}>
        <TextWidget text={headline} style={{ fontSize: 18, color: COLORS.text, fontWeight: "700" }} />
        <TextWidget text={detail} maxLines={2} style={{ fontSize: 13, color: COLORS.textSecondary, marginTop: 2 }} />
        <FlexWidget style={{ flexDirection: "row", alignItems: "center", marginTop: 10, width: "match_parent" }}>
          <TextWidget text={`Lv ${level}`} style={{ fontSize: 12, color: COLORS.selected, fontWeight: "700", marginRight: 8 }} />
          <FlexWidget style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: COLORS.track, flexDirection: "row" }}>
            <FlexWidget style={{ flex: filled, height: 6, borderRadius: 3, backgroundColor: COLORS.selected }} />
            <FlexWidget style={{ flex: 1 - filled, height: 6 }} />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
