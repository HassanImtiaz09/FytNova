import React, { useEffect, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { UI } from "@/constants/ui-colors";
import { radius, size, space } from "@/design/tokens";
import { useThemeScheme } from "@/lib/theme-provider";
import { AboveKeyboard } from "./above-keyboard";
import { IconButton } from "./button";
import { Text } from "./text";

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

const IOS_SLIDE_MS = 400;
let lastClosed = 0;

/** iOS drops a sheet that opens while another is still sliding away, so there it waits its turn. */
function useTurn(wanted: boolean) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "ios" || !wanted) return;
    const timer = setTimeout(() => setOpen(true), Math.max(0, lastClosed + IOS_SLIDE_MS - Date.now()));
    return () => {
      clearTimeout(timer);
      setOpen(false);
      lastClosed = Date.now();
    };
  }, [wanted]);
  return Platform.OS === "ios" ? wanted && open : wanted;
}

/** A panel that slides up over the screen. Tapping outside or going back closes it. */
export function Sheet({ visible, onClose, title, children }: SheetProps) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const insets = useSafeAreaInsets();
  const open = useTurn(visible);
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <AboveKeyboard style={{ justifyContent: "flex-end" }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: "rgba(4,9,20,0.7)" }}
        />
        <View
          accessibilityViewIsModal
          style={{
            width: "100%",
            maxWidth: size.readableWidth,
            maxHeight: "88%",
            alignSelf: "center",
            backgroundColor: UI.surface,
            borderTopLeftRadius: radius.xxl,
            borderTopRightRadius: radius.xxl,
            paddingBottom: Math.max(insets.bottom, space.lg),
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: space.xl, paddingRight: space.sm, paddingTop: space.md }}>
            <Text variant="section" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={{ padding: space.xl, paddingTop: space.sm, gap: space.md }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </AboveKeyboard>
    </Modal>
  );
}
