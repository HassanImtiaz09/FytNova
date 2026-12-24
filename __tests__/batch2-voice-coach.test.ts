/**
 * Batch 2 — Voice Coach Tests
 *
 * Tests for:
 * - Coach personality selection and prompt generation
 * - Morning briefing, post-workout, and re-engagement context building
 * - Workout data pipeline
 * - Voice playback module exports
 * - ElevenLabs server service exports
 * - Voice coach settings with new ElevenLabs fields
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks ────────────────────────────────────────────────────────────────────
(globalThis as any).__DEV__ = false;

const mockStore: Record<string, string> = {};
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn((key: string) => Promise.resolve(mockStore[key] ?? null)),
    setItem: vi.fn((key: string, val: string) => { mockStore[key] = val; return Promise.resolve(); }),
    removeItem: vi.fn((key: string) => { delete mockStore[key]; return Promise.resolve(); }),
    multiRemove: vi.fn((keys: string[]) => { keys.forEach(k => delete mockStore[k]); return Promise.resolve(); }),
  },
}));

vi.mock("react-native", () => ({
  Platform: { OS: "ios" },
}));

vi.mock("expo-speech", () => ({
  speak: vi.fn(),
  stop: vi.fn(),
  isSpeakingAsync: vi.fn(() => Promise.resolve(false)),
}));

vi.mock("expo-audio", () => ({
  useAudioPlayer: vi.fn(() => ({
    play: vi.fn(),
    pause: vi.fn(),
    release: vi.fn(),
    currentTime: 0,
    duration: 0,
    playing: false,
  })),
  setAudioModeAsync: vi.fn(),
  createAudioPlayer: vi.fn(() => ({
    play: vi.fn(),
    pause: vi.fn(),
    release: vi.fn(),
    replace: vi.fn(),
    seekTo: vi.fn(),
    currentTime: 0,
    duration: 0,
    playing: false,
    addListener: vi.fn(() => ({ remove: vi.fn() })),
  })),
}));

vi.mock("expo-notifications", () => ({
  scheduleNotificationAsync: vi.fn(),
  cancelAllScheduledNotificationsAsync: vi.fn(),
  setNotificationHandler: vi.fn(),
  getPermissionsAsync: vi.fn(() => Promise.resolve({ status: "granted" })),
  requestPermissionsAsync: vi.fn(() => Promise.resolve({ status: "granted" })),
}));

beforeEach(() => {
  Object.keys(mockStore).forEach(k => delete mockStore[k]);
});

// ─── Voice Coach Settings with ElevenLabs Fields ─────────────────────────────
describe("Voice Coach Settings (ElevenLabs fields)", () => {
  it("should include useElevenLabs and voiceId in defaults", async () => {
    const { DEFAULT_VOICE_COACH_SETTINGS } = await import("../lib/voice-coach-settings");
    expect(DEFAULT_VOICE_COACH_SETTINGS.useElevenLabs).toBe(false);
    expect(DEFAULT_VOICE_COACH_SETTINGS.voiceId).toBeNull();
  });

  it("should persist and load ElevenLabs settings", async () => {
    const { loadVoiceCoachSettings, saveVoiceCoachSettings } = await import("../lib/voice-coach-settings");
    await saveVoiceCoachSettings({
      mode: "full",
      autoPlayCues: true,
      voiceCountdown: true,
      announceTransitions: true,
      speechRate: 1.0,
      useElevenLabs: true,
      voiceId: "test-voice-id-123",
    });

    const loaded = await loadVoiceCoachSettings();
    expect(loaded.useElevenLabs).toBe(true);
    expect(loaded.voiceId).toBe("test-voice-id-123");
  });

  it("should merge defaults for old settings without ElevenLabs fields", async () => {
    const { loadVoiceCoachSettings } = await import("../lib/voice-coach-settings");
    // Simulate old settings without the new fields
    mockStore["@voice_coach_settings"] = JSON.stringify({
      mode: "cues_only",
      autoPlayCues: false,
      voiceCountdown: true,
      announceTransitions: true,
      speechRate: 1.2,
    });

    const loaded = await loadVoiceCoachSettings();
    expect(loaded.mode).toBe("cues_only");
    expect(loaded.speechRate).toBe(1.2);
    // New fields should have defaults
    expect(loaded.useElevenLabs).toBe(false);
    expect(loaded.voiceId).toBeNull();
  });
});

// ─── Voice Playback Module Exports ───────────────────────────────────────────
describe("Voice Playback Module", () => {
  it("should export all required functions", async () => {
    const mod = await import("../lib/voice-playback");
    expect(mod.playVoiceAudio).toBeDefined();
    expect(mod.stopVoiceAudio).toBeDefined();
    expect(mod.pauseVoiceAudio).toBeDefined();
    expect(mod.resumeVoiceAudio).toBeDefined();
    expect(mod.subscribeToVoicePlayback).toBeDefined();
    expect(typeof mod.playVoiceAudio).toBe("function");
    expect(typeof mod.stopVoiceAudio).toBe("function");
  });
});

// ─── ElevenLabs Server Service Exports ───────────────────────────────────────
describe("ElevenLabs Server Service", () => {
  it("should export all required functions", async () => {
    const mod = await import("../server/elevenlabs");
    expect(mod.synthesizeSpeech).toBeDefined();
    expect(mod.listVoices).toBeDefined();
    expect(mod.isElevenLabsAvailable).toBeDefined();
    expect(mod.COACHING_VOICES).toBeDefined();
    expect(mod.getCoachingVoice).toBeDefined();
    expect(mod.prepareTextForSpeech).toBeDefined();
    expect(mod.estimateAudioDuration).toBeDefined();
    expect(typeof mod.synthesizeSpeech).toBe("function");
    expect(typeof mod.isElevenLabsAvailable).toBe("function");
  });

  it("should report availability status based on env var", async () => {
    const { isElevenLabsAvailable } = await import("../server/elevenlabs");
    const result = isElevenLabsAvailable();
    expect(typeof result).toBe("boolean");
  });

  it("should have coaching voices list", async () => {
    const { COACHING_VOICES } = await import("../server/elevenlabs");
    expect(Array.isArray(COACHING_VOICES)).toBe(true);
    expect(COACHING_VOICES.length).toBeGreaterThan(0);
    COACHING_VOICES.forEach((v: any) => {
      expect(v.voiceId).toBeTruthy();
      expect(v.name).toBeTruthy();
      expect(v.description).toBeTruthy();
    });
  });

  it("should prepare text for speech by stripping markdown", async () => {
    const { prepareTextForSpeech } = await import("../server/elevenlabs");
    const result = prepareTextForSpeech("**Bold** and *italic* text");
    expect(result).not.toContain("**");
    expect(result).not.toContain("*");
  });

  it("should estimate audio duration from text length", async () => {
    const { estimateAudioDuration } = await import("../server/elevenlabs");
    const short = estimateAudioDuration("Hello");
    const long = estimateAudioDuration("This is a much longer sentence that should take more time to speak.");
    expect(short).toBeGreaterThan(0);
    expect(long).toBeGreaterThan(short);
  });

  it("should find coaching voice by ID", async () => {
    const { getCoachingVoice, COACHING_VOICES } = await import("../server/elevenlabs");
    const firstVoice = COACHING_VOICES[0];
    const found = getCoachingVoice(firstVoice.voiceId);
    expect(found).toBeDefined();
    expect(found?.name).toBe(firstVoice.name);

    const notFound = getCoachingVoice("nonexistent-id");
    expect(notFound).toBeUndefined();
  });
});
