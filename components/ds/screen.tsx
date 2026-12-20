import React from "react";
import { ScrollView, View, type ScrollViewProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { UI } from "@/constants/ui-colors";
import { space } from "@/design/tokens";
import { Text } from "./text";
import { useThemeScheme } from "@/lib/theme-provider";

export interface ScreenProps {
  /** Small uppercase line above the title. */
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  /** Extra bottom space so content clears the floating tab bar. */
  tabBarInset?: boolean;
  /** Optional pull-to-refresh control. */
  refreshControl?: ScrollViewProps["refreshControl"];
}

/** Standard scrolling screen with a large title header. */
export function Screen({ eyebrow, title, subtitle, children, tabBarInset = true, refreshControl }: ScreenProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: UI.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: tabBarInset ? 120 : space.xxxl, gap: space.lg }}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        {(eyebrow || title) && (
          <View style={{ gap: space.xs, marginBottom: space.xs }}>
            {/* The eyebrow row lines up with the global top-right buttons. */}
            <View style={{ minHeight: 40, justifyContent: "center", paddingRight: 100 }}>
              {eyebrow ? <Text variant="label" tone="accent">{eyebrow}</Text> : null}
            </View>
            {title ? <Text variant="title" accessibilityRole="header">{title}</Text> : null}
            {subtitle ? <Text variant="body" tone="muted">{subtitle}</Text> : null}
          </View>
        )}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Section heading inside a Screen. */
export function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.sm }}>
      <Text variant="label" tone="muted" accessibilityRole="header">{title}</Text>
      {action}
    </View>
  );
}
