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

// ── UserProfileContext ────────────────────────────────────────────────────
describe("UserProfileContext", () => {
  it("user-profile-context.tsx exists", () => {
    expect(fileExists("lib/user-profile-context.tsx")).toBe(true);
  });

  it("exports UserProfileProvider and useUserProfile", () => {
    const src = readFile("lib/user-profile-context.tsx");
    expect(src).toContain("export function UserProfileProvider");
    expect(src).toContain("export function useUserProfile");
  });

  it("stores profile photo URI in AsyncStorage", () => {
    const src = readFile("lib/user-profile-context.tsx");
    expect(src).toContain("@peakpulse_profile_photo");
    expect(src).toContain("AsyncStorage.setItem");
    expect(src).toContain("AsyncStorage.removeItem");
  });

  it("stores display name in AsyncStorage", () => {
    const src = readFile("lib/user-profile-context.tsx");
    expect(src).toContain("@peakpulse_display_name");
    expect(src).toContain("setDisplayName");
  });

  it("provides clearProfile function", () => {
    const src = readFile("lib/user-profile-context.tsx");
    expect(src).toContain("clearProfile");
  });

  it("loads profile data on mount", () => {
    const src = readFile("lib/user-profile-context.tsx");
    expect(src).toContain("loadProfile");
    expect(src).toContain("useEffect");
  });
});

// ── Profile Photo Upload ──────────────────────────────────────────────────
describe("Profile Photo Upload", () => {
  it("profile.tsx imports expo-image-picker", () => {
    const src = readFile("app/(tabs)/profile.tsx");
    expect(src).toContain("expo-image-picker");
  });

  it("profile.tsx imports useUserProfile", () => {
    const src = readFile("app/(tabs)/profile.tsx");
    expect(src).toContain("useUserProfile");
    expect(src).toContain("user-profile-context");
  });

  it("profile has photo picker with library and camera options", () => {
    const src = readFile("app/(tabs)/profile.tsx");
    expect(src).toContain("launchImageLibraryAsync");
    expect(src).toContain("launchCameraAsync");
  });

  it("profile photo picker uses 1:1 aspect ratio", () => {
    const src = readFile("app/(tabs)/profile.tsx");
    expect(src).toContain("aspect: [1, 1]");
  });

});

// ── Root Layout Integration ───────────────────────────────────────────────
describe("Root Layout Integration", () => {
  it("_layout.tsx wraps app with UserProfileProvider", () => {
    const src = readFile("app/_layout.tsx");
    expect(src).toContain("UserProfileProvider");
    expect(src).toContain("user-profile-context");
  });
});
