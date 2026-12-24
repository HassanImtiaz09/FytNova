import { expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ StyleSheet: { create: vi.fn((styles: object) => styles) } }));

import { StyleSheet } from "react-native";
import { PALETTES, setUIColorScheme, UI } from "../constants/ui-colors";
import { themedStyles } from "../design/themed-styles";

it("gives styles the colours of the theme that is on when they are used, not when the file loaded", () => {
  const styles = themedStyles(() => ({ title: { color: UI.text, fontSize: 20 } }));
  setUIColorScheme("light");
  expect(styles.title).toEqual({ color: PALETTES.light.text, fontSize: 20 });
  setUIColorScheme("dark");
  expect(styles.title.color).toBe(PALETTES.dark.text);
  setUIColorScheme("light");
  expect(styles.title.color).toBe(PALETTES.light.text);
  expect(StyleSheet.create).toHaveBeenCalledTimes(2); // once per theme
});
