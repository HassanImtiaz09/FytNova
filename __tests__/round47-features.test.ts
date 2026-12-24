import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Test 2: Wearable Context ──
describe("wearable-context", () => {
  it("exports WearableProvider and useWearable", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./lib/wearable-context.tsx", "utf-8");
    expect(content).toContain("export function WearableProvider");
    expect(content).toContain("export function useWearable");
  });
});

// ── Test 3: Pantry Context types ──
describe("pantry-context exports", () => {
  it("exports PantryProvider and usePantry", async () => {
    const mod = await import("../lib/pantry-context");
    expect(mod.PantryProvider).toBeDefined();
    expect(mod.usePantry).toBeDefined();
  });
});
