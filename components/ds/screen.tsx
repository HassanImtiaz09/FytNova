import React, { useContext, useRef } from "react";
import { ScrollView, useWindowDimensions, View, type ScrollViewProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import { useRouter } from "expo-router";
import { UI } from "@/constants/ui-colors";
import { gutterFor, size, space } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { AboveKeyboard } from "./above-keyboard";
import { IconButton } from "./button";
import { Heading } from "./heading";
import { Text } from "./text";

export interface HeaderProps {
  title?: string;
  /** Goes back, or Home when there is nothing to go back to. */
  back?: boolean;
  onBack?: () => void;
  backIcon?: "arrow-back" | "close";
  backLabel?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
}

/** The bar at the top of a screen. Its buttons sit in the layout, so they never cover content. */
export function Header({ title, back, onBack, backIcon = "arrow-back", backLabel = "Back", left, right }: HeaderProps) {
  const router = useRouter();
  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/(tabs)" as never)));
  return (
    <View style={{ flexDirection: "row", alignItems: "center", minHeight: size.target, gap: space.sm }}>
      {back ? (
        <View style={{ marginLeft: -space.md }}>
          <IconButton icon={backIcon} label={backLabel} onPress={goBack} />
        </View>
      ) : null}
      {left}
      {title ? <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={2} maxFontSizeMultiplier={1.5}>{title}</Text> : <View style={{ flex: 1 }} />}
      {right}
    </View>
  );
}

export interface ScreenProps {
  header?: React.ReactNode;
  /** Small line above the title. */
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  /** Stays in view under the content, for the screen's main button. */
  footer?: React.ReactNode;
  /** Scrolls down as content is added, as in a chat. */
  followEnd?: boolean;
  refreshControl?: ScrollViewProps["refreshControl"];
}

/** Standard scrolling screen: header, title, content, and an optional fixed footer. All of it stays above the keyboard. */
export function Screen({ header, eyebrow, title, subtitle, children, footer, followEnd, refreshControl }: ScreenProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollView>(null);
  const gutter = gutterFor(width);
  const aboveTabs = useContext(BottomTabBarHeightContext) !== undefined; // The tab bar already keeps clear of the bottom edge.
  const column = { width: "100%", maxWidth: size.readableWidth, alignSelf: "center", paddingHorizontal: gutter } as const;
  return (
    <SafeAreaView edges={footer && !aboveTabs ? ["top", "left", "right", "bottom"] : ["top", "left", "right"]} style={{ flex: 1, backgroundColor: UI.canvas }}>
      <AboveKeyboard>
        {header ? <View style={column}>{header}</View> : null}
        <ScrollView
          ref={scroller}
          onContentSizeChange={followEnd ? () => scroller.current?.scrollToEnd({ animated: true }) : undefined}
          contentContainerStyle={{ ...column, paddingTop: space.sm, paddingBottom: footer ? space.lg : space.xxxl, gap: space.lg }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        >
          {eyebrow || title ? (
            <View style={{ gap: space.xs }}>
              {eyebrow ? <Text variant="label" tone="muted">{eyebrow}</Text> : null}
              {title ? <Heading>{title}</Heading> : null}
              {subtitle ? <Text tone="muted">{subtitle}</Text> : null}
            </View>
          ) : null}
          {children}
        </ScrollView>
        {footer ? <View style={{ ...column, paddingTop: space.sm, paddingBottom: space.sm, gap: space.sm }}>{footer}</View> : null}
      </AboveKeyboard>
    </SafeAreaView>
  );
}

/** Heading above a group inside a Screen. */
export function SectionHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <View style={{ marginTop: space.sm }}>
      <Heading level="group" action={action}>{title}</Heading>
    </View>
  );
}
