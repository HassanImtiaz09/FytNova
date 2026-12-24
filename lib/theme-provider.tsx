import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Appearance, View, useColorScheme as useSystemColorScheme } from "react-native";
import { colorScheme as nativewindColorScheme, vars } from "nativewind";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { SchemeColors, type ColorScheme } from "@/constants/theme";
import { setUIColorScheme } from "@/constants/ui-colors";

export type ThemePreference = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "@theme_preference";

type ThemeContextValue = {
  colorScheme: ColorScheme;
  themePreference: ThemePreference;
  setThemePreference: (pref: ThemePreference) => void;
  /** @deprecated Use setThemePreference instead */
  setColorScheme: (scheme: ColorScheme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useSystemColorScheme() ?? "light";
  const [themePreference, setThemePrefState] = useState<ThemePreference>("system");
  const [loaded, setLoaded] = useState(false);

  const resolvedScheme: ColorScheme =
    themePreference === "system" ? systemScheme : themePreference;

  // Point the UI/SF/C colour proxy at the right palette before any child
  // renders. Doing this only in an effect let screens render (and the React
  // Compiler cache) the dark palette first, leaving light mode half dark.
  setUIColorScheme(resolvedScheme);

  // Load persisted preference on mount
  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((val) => {
        if (val === "light" || val === "dark" || val === "system") {
          setThemePrefState(val);
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  // Re-resolve when system scheme changes and preference is "system"
  const applyScheme = useCallback((scheme: ColorScheme) => {
    nativewindColorScheme.set(scheme);
    Appearance.setColorScheme?.(scheme);
    if (typeof document !== "undefined") {
      const root = document.documentElement;
      root.dataset.theme = scheme;
      root.classList.toggle("dark", scheme === "dark");
      const palette = SchemeColors[scheme];
      Object.entries(palette).forEach(([token, value]) => {
        root.style.setProperty(`--color-${token}`, value);
      });
    }
  }, []);

  // Apply whenever resolved scheme changes
  useEffect(() => {
    if (loaded) {
      applyScheme(resolvedScheme);
    }
  }, [applyScheme, resolvedScheme, loaded]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePrefState(pref);
    AsyncStorage.setItem(THEME_STORAGE_KEY, pref).catch(() => {});
  }, []);

  // Legacy compat
  const setColorScheme = useCallback((scheme: ColorScheme) => {
    setThemePreference(scheme);
  }, [setThemePreference]);

  const themeVariables = useMemo(
    () =>
      vars({
        "color-primary": SchemeColors[resolvedScheme].primary,
        "color-background": SchemeColors[resolvedScheme].background,
        "color-surface": SchemeColors[resolvedScheme].surface,
        "color-foreground": SchemeColors[resolvedScheme].foreground,
        "color-muted": SchemeColors[resolvedScheme].muted,
        "color-border": SchemeColors[resolvedScheme].border,
        "color-success": SchemeColors[resolvedScheme].success,
        "color-warning": SchemeColors[resolvedScheme].warning,
        "color-error": SchemeColors[resolvedScheme].error,
      }),
    [resolvedScheme],
  );

  const value = useMemo(
    () => ({
      colorScheme: resolvedScheme,
      themePreference,
      setThemePreference,
      setColorScheme,
    }),
    [resolvedScheme, themePreference, setThemePreference, setColorScheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      {/* Wait for the saved preference so screens never render in the wrong scheme first. On the web
          the colours have to wait too: the page was drawn in light, and React keeps what differs. */}
      <View style={[{ flex: 1 }, loaded && themeVariables]}>{loaded ? children : null}</View>
    </ThemeContext.Provider>
  );
}

export function useThemeContext(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useThemeContext must be used within ThemeProvider");
  }
  return ctx;
}

/**
 * Subscribes a component to theme changes without throwing outside the provider.
 * Design-system components call this so they re-render with the new palette.
 */
export function useThemeScheme(): ColorScheme | undefined {
  return useContext(ThemeContext)?.colorScheme;
}
