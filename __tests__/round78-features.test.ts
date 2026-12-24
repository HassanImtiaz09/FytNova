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

// ── MP4 Video Player Architecture ──────────────────────────────────────────────
describe("MP4 Video Player Architecture", () => {
  it("exercise-gif-registry.ts exports getExerciseVideoUrl function", () => {
    const src = readFile("lib/exercise-gif-registry.ts");
    expect(src).toContain("getExerciseVideoUrl");
    expect(src).toContain("export function");
  });

  it("exercise-gif-registry contains MP4 video URLs from musclewiki", () => {
    const src = readFile("lib/exercise-gif-registry.ts");
    expect(src).toContain("musclewiki.com");
    expect(src).toContain(".mp4");
    // Should not contain old CDN links
    expect(src).not.toContain("manuscdn.com");
  });

  it("exercise-gif-registry has approximately 149 video entries", () => {
    const src = readFile("lib/exercise-gif-registry.ts");
    const matches = src.match(/mw\(/g) || [];
    expect(matches.length).toBeGreaterThanOrEqual(149);
  });

});

// ── In-App Feedback Mechanism ──────────────────────────────────────────────
describe("In-App Feedback Screen", () => {
  it("feedback.tsx exists as a screen", () => {
    expect(fileExists("app/feedback.tsx")).toBe(true);
  });

  it("feedback screen has four feedback types", () => {
    const src = readFile("app/feedback.tsx");
    expect(src).toContain("Report Bug");
    expect(src).toContain("Suggestion");
    expect(src).toContain("Question");
    expect(src).toContain("Compliment");
  });

  it("feedback screen has category selection per type", () => {
    const src = readFile("app/feedback.tsx");
    expect(src).toContain("CATEGORIES");
    expect(src).toContain("Workout Plans");
    expect(src).toContain("New Feature");
    expect(src).toContain("UI/UX Design");
    expect(src).toContain("Getting Started");
    expect(src).toContain("Subscription");
  });

  it("feedback screen has subject and description fields", () => {
    const src = readFile("app/feedback.tsx");
    expect(src).toContain("Subject");
    expect(src).toContain("Description");
    expect(src).toContain("maxLength");
    expect(src).toContain("multiline");
  });

  it("feedback screen saves to AsyncStorage history", () => {
    const src = readFile("app/feedback.tsx");
    expect(src).toContain("FEEDBACK_STORAGE_KEY");
    expect(src).toContain("AsyncStorage");
    expect(src).toContain("history");
  });

  it("feedback screen has success confirmation", () => {
    const src = readFile("app/feedback.tsx");
    expect(src).toContain("Thank You");
    expect(src).toContain("Submit Another");
    expect(src).toContain("Back to Profile");
  });

  it("feedback screen has history view", () => {
    const src = readFile("app/feedback.tsx");
    expect(src).toContain("Feedback History");
    expect(src).toContain("No feedback submitted yet");
    expect(src).toContain("submitted");
    expect(src).toContain("acknowledged");
  });

  it("feedback screen includes device info note", () => {
    const src = readFile("app/feedback.tsx");
    expect(src).toContain("Device info");
    expect(src).toContain("app version");
  });

  it("feedback screen has character count indicators", () => {
    const src = readFile("app/feedback.tsx");
    expect(src).toContain("/100");
    expect(src).toContain("/1000");
  });
});

