"use no memo";
import React from "react";
import { companionMessage } from "../lib/companion-messages";
import { getLevelInfo, loadXPData } from "../lib/xp-engine";
import { CompanionWidget } from "./companion-widget";

/** Builds the companion widget from the saved XP and the current hour. */
export async function renderCompanionWidget() {
  const { headline, detail, mood } = companionMessage(new Date().getHours());
  let level = 1;
  let progress = 0;
  try {
    const data = await loadXPData();
    const info = getLevelInfo(data.totalXP ?? 0);
    level = info.level;
    progress = info.progress;
  } catch {}
  return (
    <CompanionWidget
      headline={headline}
      detail={mood === "train" ? "Open FytNova for today's session." : detail}
      level={level}
      progress={progress}
    />
  );
}
