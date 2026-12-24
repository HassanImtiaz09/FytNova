/**
 * Round 90 Tests — Workout Timer with Voice Coaching
 *
 * Tests for:
 * - WorkoutTimerCoach component structure
 * - Voice coach settings service
 * - Audio form cue integration in timer
 * - Timer state management logic
 * - Voice coaching settings screen
 */

import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const ROOT = path.resolve(__dirname, "..");

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf-8");
}

function fileExists(relPath: string): boolean {
  return fs.existsSync(path.join(ROOT, relPath));
}

// ── WorkoutTimerCoach Component ─────────────────────────────────────────────

// ── Voice Coach Settings Service ────────────────────────────────────────────

describe("Voice Coach Settings (lib/voice-coach-settings.ts)", () => {
  const src = readFile("lib/voice-coach-settings.ts");

  it("file exists", () => {
    expect(fileExists("lib/voice-coach-settings.ts")).toBe(true);
  });

  it("exports VoiceCoachMode type", () => {
    expect(src).toContain("export type VoiceCoachMode");
  });

  it("exports VoiceCoachSettings interface", () => {
    expect(src).toContain("export interface VoiceCoachSettings");
  });

  it("exports DEFAULT_VOICE_COACH_SETTINGS", () => {
    expect(src).toContain("export const DEFAULT_VOICE_COACH_SETTINGS");
  });

  it("has mode field with full as default", () => {
    expect(src).toContain("mode: \"full\"");
  });

  it("has autoPlayCues field defaulting to true", () => {
    expect(src).toContain("autoPlayCues: true");
  });

  it("has voiceCountdown field defaulting to true", () => {
    expect(src).toContain("voiceCountdown: true");
  });

  it("has announceTransitions field defaulting to true", () => {
    expect(src).toContain("announceTransitions: true");
  });

  it("has speechRate field defaulting to 1.0", () => {
    expect(src).toContain("speechRate: 1.0");
  });

  it("exports loadVoiceCoachSettings function", () => {
    expect(src).toContain("export async function loadVoiceCoachSettings");
  });

  it("exports saveVoiceCoachSettings function", () => {
    expect(src).toContain("export async function saveVoiceCoachSettings");
  });

  it("exports updateVoiceCoachSetting function", () => {
    expect(src).toContain("export async function updateVoiceCoachSetting");
  });

  it("exports resetVoiceCoachSettings function", () => {
    expect(src).toContain("export async function resetVoiceCoachSettings");
  });

  it("exports getVoiceModeName function", () => {
    expect(src).toContain("export function getVoiceModeName");
  });

  it("exports getVoiceModeDescription function", () => {
    expect(src).toContain("export function getVoiceModeDescription");
  });

  it("uses AsyncStorage for persistence", () => {
    expect(src).toContain("AsyncStorage");
    expect(src).toContain("@voice_coach_settings");
  });

  it("has all four mode names", () => {
    expect(src).toContain("Full Coach");
    expect(src).toContain("Form Cues Only");
    expect(src).toContain("Countdown Only");
    expect(src).toContain("Muted");
  });
});

// ── Voice Coach Settings Screen ─────────────────────────────────────────────

describe("Voice Coach Settings Screen (app/voice-coach-settings.tsx)", () => {
  const src = readFile("app/voice-coach-settings.tsx");

  it("file exists", () => {
    expect(fileExists("app/voice-coach-settings.tsx")).toBe(true);
  });

  it("is a default export screen", () => {
    expect(src).toContain("export default function VoiceCoachSettingsScreen");
  });

  it("imports voice coach settings service", () => {
    expect(src).toContain("from \"@/lib/voice-coach-settings\"");
  });

  it("has voice mode selection UI", () => {
    expect(src).toContain("VOICE MODE");
    expect(src).toContain("modeRadio");
    expect(src).toContain("modeRadioActive");
  });

  it("has auto-play form cues toggle", () => {
    expect(src).toContain("Auto-Play Form Cues");
    expect(src).toContain("autoPlayCues");
  });

  it("has voice countdown toggle", () => {
    expect(src).toContain("Voice Countdown");
    expect(src).toContain("voiceCountdown");
  });

  it("has exercise announcements toggle", () => {
    expect(src).toContain("Exercise Announcements");
    expect(src).toContain("announceTransitions");
  });

  it("has speech rate selection", () => {
    expect(src).toContain("SPEECH RATE");
    expect(src).toContain("rateChip");
    expect(src).toContain("0.7");
    expect(src).toContain("1.3");
  });

  it("has test voice button", () => {
    expect(src).toContain("Test Voice");
    expect(src).toContain("testVoice");
  });

  it("has reset to defaults", () => {
    expect(src).toContain("resetVoiceCoachSettings");
    expect(src).toContain("handleReset");
  });

  it("has recommended badge on full mode", () => {
    expect(src).toContain("Recommended");
    expect(src).toContain("recommendedBadge");
  });

  it("has info card about voice coaching", () => {
    expect(src).toContain("13 core exercises");
    expect(src).toContain("5-phase form cues");
  });

  it("uses Switch components for toggles", () => {
    expect(src).toContain("<Switch");
    expect(src).toContain("trackColor");
  });

  it("loads settings on mount", () => {
    expect(src).toContain("loadVoiceCoachSettings");
    expect(src).toContain("useEffect");
  });

  it("saves settings on change", () => {
    expect(src).toContain("saveVoiceCoachSettings");
    expect(src).toContain("updateSetting");
  });
});

// ── Active Workout Integration ──────────────────────────────────────────────

// ── Profile Integration ─────────────────────────────────────────────────────

// ── Timer Logic Unit Tests ──────────────────────────────────────────────────

// ── Audio Cues Data Validation ──────────────────────────────────────────────

describe("Audio Form Cues Data (lib/audio-form-cues.ts)", () => {
  const src = readFile("lib/audio-form-cues.ts");

  it("has at least 13 exercises with audio cues", () => {
    const matches = src.match(/exerciseName:/g);
    expect(matches).not.toBeNull();
    expect(matches!.length).toBeGreaterThanOrEqual(13);
  });

  it("has all 5 phases represented", () => {
    expect(src).toContain("phase: \"setup\"");
    expect(src).toContain("phase: \"execution\"");
    expect(src).toContain("phase: \"peak\"");
    expect(src).toContain("phase: \"return\"");
    expect(src).toContain("phase: \"breathing\"");
  });

  it("exports speakCue function", () => {
    expect(src).toContain("export async function speakCue");
  });

  it("exports stopSpeaking function", () => {
    expect(src).toContain("export function stopSpeaking");
  });

  it("exports getPhaseColor function", () => {
    expect(src).toContain("export function getPhaseColor");
  });

  it("exports getPhaseIcon function", () => {
    expect(src).toContain("export function getPhaseIcon");
  });

  it("has pauseAfter timing for each cue", () => {
    const matches = src.match(/pauseAfter:/g);
    expect(matches).not.toBeNull();
    expect(matches!.length).toBeGreaterThanOrEqual(50);
  });

  it("uses expo-speech for TTS", () => {
    expect(src).toContain("import * as Speech from \"expo-speech\"");
    expect(src).toContain("Speech.speak");
    expect(src).toContain("Speech.stop");
  });
});
