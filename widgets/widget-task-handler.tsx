"use no memo";
import React from "react";
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { companionMessage } from "../lib/companion-messages";
import { CompanionWidget } from "./companion-widget";

/** The widget keeps its own wording for the afternoon, which points into the app. */
function widgetText(hour: number) {
  const { headline, detail, mood } = companionMessage(hour);
  return { headline, detail: mood === "train" ? "Open FytNova for today's session." : detail };
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case "WIDGET_ADDED":
    case "WIDGET_UPDATE":
    case "WIDGET_RESIZED":
      props.renderWidget(<CompanionWidget {...widgetText(new Date().getHours())} />);
      break;
    default:
      break;
  }
}
