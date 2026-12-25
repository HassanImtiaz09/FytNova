import React, { useEffect, useState } from "react";
import { Keyboard, Platform, View, type ViewStyle } from "react-native";

/**
 * Keeps what is inside it above the keyboard. It has to start at the top of the
 * window. React Native's KeyboardAvoidingView leaves a gap on Android after the
 * keyboard has gone, because that event reports a height without the status bar.
 */
export function AboveKeyboard({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const [keyboardTop, setKeyboardTop] = useState<number | null>(null);
  const [bottom, setBottom] = useState(0);
  useEffect(() => {
    const when = Platform.OS === "ios" ? "Will" : "Did";
    const listeners = [
      Keyboard.addListener(`keyboard${when}Show`, (event) => setKeyboardTop(event.endCoordinates.screenY)),
      Keyboard.addListener(`keyboard${when}Hide`, () => setKeyboardTop(null)),
    ];
    return () => listeners.forEach((listener) => listener.remove());
  }, []);
  return (
    <View
      onLayout={({ nativeEvent: { layout } }) => setBottom(layout.y + layout.height)}
      style={{ flex: 1, ...style, paddingBottom: keyboardTop === null ? 0 : Math.max(0, bottom - keyboardTop) }}
    >
      {children}
    </View>
  );
}
