"use no memo";
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { renderCompanionWidget } from "./render-companion-widget";

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case "WIDGET_ADDED":
    case "WIDGET_UPDATE":
    case "WIDGET_RESIZED":
      props.renderWidget(await renderCompanionWidget());
      break;
    default:
      break;
  }
}
