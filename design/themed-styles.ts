import { StyleSheet } from "react-native";
import { getUIColorScheme } from "@/constants/ui-colors";

/**
 * `StyleSheet.create` for styles with theme colours. Plain `StyleSheet.create`
 * keeps the colours of whichever theme was on when the file loaded; this makes
 * one set per theme, the first time each is needed.
 */
export function themedStyles<T extends StyleSheet.NamedStyles<T>>(make: () => T & StyleSheet.NamedStyles<T>): T {
  const sets: { light?: T; dark?: T } = {};
  return new Proxy({} as T, {
    get: (_target, name) => (sets[getUIColorScheme()] ??= StyleSheet.create(make()) as T)[name as keyof T],
  });
}
