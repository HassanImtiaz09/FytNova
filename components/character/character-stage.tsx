/**
 * Where the character stands. Screens ask for a moment, not for artwork, so
 * approved art can replace the egg here without touching them.
 */
import React from "react";
import { useWindowDimensions, View } from "react-native";
import { CompanionEgg } from "@/components/companion/companion-egg";
import { Scene, type Moment } from "./scene";

export interface CharacterStageProps {
  moment: Moment;
  height: number;
  /** Fill the screen's width, past its side margins. */
  bleed?: number;
}

export function CharacterStage({ moment, height, bleed = 0 }: CharacterStageProps) {
  return (
    <View style={{ height, marginHorizontal: -bleed, overflow: "hidden", alignItems: "center", justifyContent: "flex-end" }}>
      <Scene moment={moment} />
      <View style={{ marginBottom: height * 0.1 }}>
        <CompanionEgg size={height * 0.56} />
      </View>
    </View>
  );
}

/** About two fifths of the screen, giving way first when space is short or text is large. */
export function useStageHeight(share = 0.36): number {
  const { height, fontScale } = useWindowDimensions();
  const scaled = height * share * Math.min(1, 1.15 / Math.max(1, fontScale));
  return Math.round(Math.max(150, Math.min(340, scaled)));
}
