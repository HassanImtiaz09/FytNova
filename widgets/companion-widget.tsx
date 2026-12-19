"use no memo";
// Placeholder companion widget for the foundation APK. The real creature
// poses (eat / train / rest / sleep) replace the icon after the 3D test.
import React from "react";
import { FlexWidget, ImageWidget, TextWidget } from "react-native-android-widget";

export function CompanionWidget({ headline, detail }: { headline: string; detail: string }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: "match_parent",
        width: "match_parent",
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#0B1410",
        borderRadius: 24,
        padding: 14,
      }}
    >
      <ImageWidget image={require("../assets/images/icon.png")} imageWidth={64} imageHeight={64} radius={16} />
      <FlexWidget style={{ marginLeft: 12, flex: 1 }}>
        <TextWidget text={headline} style={{ fontSize: 16, color: "#F2F7F4", fontWeight: "700" }} />
        <TextWidget text={detail} style={{ fontSize: 13, color: "#9FB5A9", marginTop: 4 }} />
      </FlexWidget>
    </FlexWidget>
  );
}
