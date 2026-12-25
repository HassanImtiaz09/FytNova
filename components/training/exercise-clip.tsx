import React, { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Button, Chip, Notice, Spinner, Text } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { radius, space } from "@/design/tokens";
import { useOnline } from "@/hooks/use-online";
import type { ExerciseInfo } from "@/lib/exercise-data";
import { useThemeScheme } from "@/lib/theme-provider";

/**
 * The exercise from each side we have. It streams every time: we may show these
 * clips, not keep copies. Nothing is loaded until someone asks for the clip, so
 * the written steps never depend on it.
 */
export function ExerciseClip({ exercise }: { exercise: ExerciseInfo }) {
  const online = useOnline();
  const [wanted, setWanted] = useState(false);
  const [side, setSide] = useState(0);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const clip = exercise.angleViews[side];
  if (!clip) return null;
  if (!wanted) {
    return online ? (
      <Button label="Watch the clip" icon="play-circle-outline" variant="secondary" onPress={() => setWanted(true)} fullWidth />
    ) : (
      <Text variant="label" tone="muted">There is also a clip. It needs a connection.</Text>
    );
  }
  return (
    <View style={{ gap: space.md }}>
      <Clip key={`${clip.gifUrl}-${attempt}`} url={clip.gifUrl} name={exercise.name} slow={slow} onRetry={() => setAttempt(attempt + 1)} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {exercise.angleViews.map((view, i) => (
          <Chip key={view.label} role="radio" label={view.label.replace(" View", "")} selected={side === i} onPress={() => setSide(i)} />
        ))}
        <Chip label="Slow" selected={slow} onPress={() => setSlow(!slow)} />
      </View>
      {exercise.shownWith ? <Text variant="label" tone="muted">{`Shown with ${exercise.shownWith}.`}</Text> : null}
    </View>
  );
}

const cover = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 } as const;

function Clip({ url, name, slow, onRetry }: { url: string; name: string; slow: boolean; onRetry: () => void }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const still = useReducedMotion();
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = true; // Without sound it leaves the person's own music alone.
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
  // The video view only appears once there is a picture to show. In a browser, that view does the loading.
  const ready = status === "readyToPlay" || process.env.EXPO_OS === "web";
  return (
    <View style={{ aspectRatio: 16 / 9, borderRadius: radius.md, overflow: "hidden", backgroundColor: UI.raised, alignItems: "center", justifyContent: "center" }}>
      {ready ? <VideoView player={player} nativeControls={false} contentFit="cover" style={{ ...cover, width: "100%", height: "100%" }} /> : <Spinner size="large" label="The clip is loading" />}
      {ready ? (
        <Pressable
          onPress={() => (isPlaying ? player.pause() : player.play())}
          accessibilityRole="button"
          accessibilityLabel={`${isPlaying ? "Pause" : "Play"} the ${name} clip`}
          style={{ ...cover, alignItems: "center", justifyContent: "center" }}
        >
          {isPlaying ? null : (
            <View style={{ padding: space.md, borderRadius: radius.pill, backgroundColor: UI.sceneTextPlate }}>
              <MaterialIcons name="play-arrow" size={36} color="#FFFFFF" />
            </View>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}
