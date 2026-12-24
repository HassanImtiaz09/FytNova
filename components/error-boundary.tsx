import React, { Component, type ErrorInfo, type ReactNode } from "react";
import { View } from "react-native";
import { Empty } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { captureError } from "@/lib/sentry";

interface Props {
  children: ReactNode;
  fallbackScreen?: string;
  screenName?: string;
}

/** Shows a page with a way on instead of nothing when something inside it breaks. */
export class ErrorBoundary extends Component<Props, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const { screenName, fallbackScreen = "root" } = this.props;
    captureError(error, { componentStack: info.componentStack ?? "unknown", screen: screenName ?? fallbackScreen });
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <View style={{ flex: 1, justifyContent: "center", backgroundColor: UI.canvas }}>
        <Empty
          icon="refresh"
          title="This page could not be shown"
          body="What you have saved is still there."
          action={{ label: "Try again", onPress: () => this.setState({ broken: false }) }}
        />
      </View>
    );
  }
}

/** Alias for backward compatibility with screens that import ScreenErrorBoundary */
export const ScreenErrorBoundary = ErrorBoundary;
