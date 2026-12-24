import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Chip, Notice, PressableScale, Text } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { radius, space } from "@/design/tokens";
import type { ExerciseInfo } from "@/lib/exercise-data";
import { useThemeScheme } from "@/lib/theme-provider";

/** The exercise from each side we have. It streams every time: we may show these clips, not keep copies. */
export function ExerciseClip({ exercise }: { exercise: ExerciseInfo }) {
  const [side, setSide] = useState(0);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const clip = exercise.angleViews[side];
  if (!clip) return null;
  return (
    <View style={{ gap: space.md }}>
      <Clip key={`${clip.gifUrl}-${attempt}`} url={clip.gifUrl} name={exercise.name} slow={slow} onRetry={() => setAttempt(attempt + 1)} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {exercise.angleViews.map((view, i) => (
          <Chip key={view.label} role="radio" label={view.label.replace(" View", "")} selected={side === i} onPress={() => setSide(i)} />
        ))}
        <Chip role="checkbox" label="Slow" selected={slow} onPress={() => setSlow(!slow)} />
      </View>
      {exercise.shownWith ? <Text variant="label" tone="muted">{`Shown with ${exercise.shownWith}.`}</Text> : null}
    </View>
  );
}

function Clip({ url, name, slow, onRetry }: { url: string; name: string; slow: boolean; onRetry: () => void }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const still = useReducedMotion();
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = "mixWithOthers"; // The person's own music keeps playing.
  });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const speed = slow ? 0.5 : 1;
  useEffect(() => {
    player.playbackRate = speed;
  }, [player, speed]);
  useEffect(() => {
    if (!still) player.play();
  }, [player, still]);

  if (status === "error") {
    return <Notice icon="wifi-off" title="The clip did not load" body="The steps below still apply." action={{ label: "Try again", onPress: onRetry }} />;
  }
  const waiting = status !== "readyToPlay";
  return (
    <PressableScale
      onPress={() => (isPlaying ? player.pause() : player.play())}
      disabled={waiting}
      accessibilityRole="button"
      accessibilityLabel={`${isPlaying ? "Pause" : "Play"} the ${name} clip`}
      style={{ aspectRatio: 16 / 9, borderRadius: radius.md, overflow: "hidden", backgroundColor: UI.raised, alignItems: "center", justifyContent: "center" }}
    >
      <VideoView player={player} nativeControls={false} contentFit="cover" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, width: "100%", height: "100%" }} />
      {waiting ? <ActivityIndicator color={UI.selected} size="large" /> : null}
      {!waiting && !isPlaying ? (
        <View style={{ padding: space.md, borderRadius: radius.pill, backgroundColor: UI.sceneTextPlate }}>
          <MaterialIcons name="play-arrow" size={36} color="#FFFFFF" />
        </View>
      ) : null}
    </PressableScale>
  );
}
