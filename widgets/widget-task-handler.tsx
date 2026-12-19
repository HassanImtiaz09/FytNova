"use no memo";
import React from "react";
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { CompanionWidget } from "./companion-widget";

/** Picks the companion's message for the time of day. */
export function companionMessage(hour: number): { headline: string; detail: string } {
  if (hour < 6 || hour >= 22) return { headline: "Resting", detail: "Recovery counts too. Sleep well." };
  if (hour < 11) return { headline: "Good morning", detail: "Ready when you are." };
  if (hour < 14) return { headline: "Lunch time?", detail: "Fuel up for later." };
  if (hour < 19) return { headline: "Training window", detail: "Open FytNova for today's session." };
  return { headline: "Winding down", detail: "Log dinner and rest up." };
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case "WIDGET_ADDED":
    case "WIDGET_UPDATE":
    case "WIDGET_RESIZED":
      props.renderWidget(<CompanionWidget {...companionMessage(new Date().getHours())} />);
      break;
    default:
      break;
  }
}
