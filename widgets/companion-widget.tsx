"use no memo";
// Home-screen companion widget. Shows the companion's egg, its message for
// the time of day and the level/XP bar. The creature's poses (eat, train,
// rest, sleep) replace the egg after the 3D test. Android widgets are drawn
// as static snapshots, so the egg doesn't breathe here as it does in the app.
import React from "react";
import { FlexWidget, SvgWidget, TextWidget } from "react-native-android-widget";

const GOLD = "#F5A524";
const GOLD_LIGHT = "#FBBF24";
const GOLD_PALE = "#FDE68A";

/** The egg on a soft glow, matching the in-app CompanionEgg. */
const EGG_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <defs>
    <radialGradient id="glow" cx="50%" cy="55%" r="50%">
      <stop offset="0%" stop-color="${GOLD}" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="${GOLD}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="egg" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0%" stop-color="${GOLD_PALE}"/>
      <stop offset="55%" stop-color="${GOLD_LIGHT}"/>
      <stop offset="100%" stop-color="${GOLD}"/>
    </linearGradient>
  </defs>
  <circle cx="60" cy="64" r="58" fill="url(#glow)"/>
  <g transform="translate(27 14) scale(0.5)">
    <path d="M66 2 C30 2 4 62 4 104 C4 142 32 166 66 166 C100 166 128 142 128 104 C128 62 102 2 66 2 Z" fill="url(#egg)"/>
    <path d="M40 52 C46 36 56 26 64 22" stroke="rgba(255,255,255,0.6)" stroke-width="7" stroke-linecap="round" fill="none"/>
  </g>
</svg>`;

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
        backgroundColor: "#11151C",
        borderRadius: 24,
        paddingHorizontal: 16,
        paddingVertical: 12,
      }}
    >
      <SvgWidget svg={EGG_SVG} style={{ height: 96, width: 96 }} />
      <FlexWidget style={{ marginLeft: 12, flex: 1, flexDirection: "column" }}>
        <TextWidget text={headline} style={{ fontSize: 18, color: "#F4F6FA", fontWeight: "700" }} />
        <TextWidget text={detail} maxLines={2} style={{ fontSize: 13, color: "#94A3B8", marginTop: 2 }} />
        <FlexWidget style={{ flexDirection: "row", alignItems: "center", marginTop: 10, width: "match_parent" }}>
          <TextWidget text={`Lv ${level}`} style={{ fontSize: 12, color: GOLD, fontWeight: "700", marginRight: 8 }} />
          <FlexWidget style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: "#2A2416", flexDirection: "row" }}>
            <FlexWidget style={{ flex: filled, height: 6, borderRadius: 3, backgroundColor: GOLD }} />
            <FlexWidget style={{ flex: 1 - filled, height: 6 }} />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
