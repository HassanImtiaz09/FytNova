import { useState } from "react";
import { Platform, type TextStyle } from "react-native";
import { UI } from "@/constants/ui-colors";

/** Browsers draw their own box around the text. The frame lights up instead. */
export const NO_BROWSER_OUTLINE = (Platform.OS === "web" ? { outlineStyle: "none" } : {}) as TextStyle;

/** Lights up a field's frame while someone is typing in it. */
export function useFieldFocus() {
  const [focused, setFocused] = useState(false);
  return {
    frame: () => (focused ? { stroke: UI.focus, strokeWidth: 2 } : { stroke: UI.borderControl, strokeWidth: 1 }),
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
  };
}
