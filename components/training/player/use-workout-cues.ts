import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { speakCue, stopSpeaking } from "@/lib/audio-form-cues";
import { isRestTimerSoundEnabled, playRestTimerChime, releaseRestTimerAudio } from "@/lib/rest-timer-audio";
import type { RestPhase } from "@/lib/training/session";
import { loadVoiceCoachSettings } from "@/lib/voice-coach-settings";

const KEEP_AWAKE = "workout";

/** Keeps the screen on while a workout is running in front of the person. */
export function useScreenStaysOn(active: boolean): void {
  useEffect(() => {
    if (!active || Platform.OS === "web") return;
    activateKeepAwakeAsync(KEEP_AWAKE).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE).catch(() => {});
    };
  }, [active]);

  useEffect(
    () => () => {
      stopSpeaking();
      releaseRestTimerAudio();
    },
    [],
  );
}

async function sayRestIsOver(): Promise<void> {
  if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  if (await isRestTimerSoundEnabled()) await playRestTimerChime();
  const { mode, voiceCountdown } = await loadVoiceCoachSettings();
  if (voiceCountdown && (mode === "full" || mode === "countdown_only")) await speakCue("Ready for your next set.");
}

/** A buzz, a chime and a word when the countdown ends while the person is looking. */
export function useRestOverCue(phase: RestPhase): void {
  const before = useRef(phase);
  useEffect(() => {
    if (before.current === "resting" && phase === "ready") sayRestIsOver().catch(() => {});
    before.current = phase;
  }, [phase]);
}

/** Reads out the exercise's main tip as a set begins, for people who have that on. */
export async function speakExerciseCue(cue: string | undefined): Promise<void> {
  const { mode, autoPlayCues } = await loadVoiceCoachSettings();
  if (cue && autoPlayCues && (mode === "full" || mode === "cues_only")) await speakCue(cue);
}
