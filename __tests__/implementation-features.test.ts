import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

describe("Body visualization with fal.ai", () => {
  describe("fal.ai Service (server/fal-ai.ts)", () => {
    it("should export generateBodyVisualization function", () => {
      const falPath = path.resolve("server/fal-ai.ts");
      const content = fs.readFileSync(falPath, "utf-8");
      expect(content).toContain("export async function generateBodyVisualization");
    });

    it("should use fal-ai client with flux-schnell model", () => {
      const falPath = path.resolve("server/fal-ai.ts");
      const content = fs.readFileSync(falPath, "utf-8");
      expect(content).toContain("@fal-ai/client");
      expect(content).toMatch(/flux.*schnell|fal-ai\/flux/i);
    });

    it("should have fallback to built-in image generation", () => {
      const falPath = path.resolve("server/fal-ai.ts");
      const content = fs.readFileSync(falPath, "utf-8");
      expect(content).toMatch(/fallback|generateImage|catch/i);
    });

    it("should accept body composition parameters", () => {
      const falPath = path.resolve("server/fal-ai.ts");
      const content = fs.readFileSync(falPath, "utf-8");
      expect(content).toMatch(/bodyFat|muscleMass|weight|height|gender/i);
    });
  });

  describe("Body Visualization tRPC Routes (server/scan.router.ts)", () => {
    it("should have enhanced body visualization route with fal.ai", () => {
      const routerPath = path.resolve("server/scan.router.ts");
      const content = fs.readFileSync(routerPath, "utf-8");
      expect(content).toContain("generateBodyVisualization");
    });
  });

  describe("Scan Tab UI (app/(tabs)/scan.tsx)", () => {
    it("should have enhanced preview button for fal.ai HD generation", () => {
      const scanPath = path.resolve("app/(tabs)/scan.tsx");
      const content = fs.readFileSync(scanPath, "utf-8");
      expect(content).toMatch(/enhance|HD|fal\.ai|enhancedPreview|enhanceTransformation/i);
    });

    it("should have fal.ai mutation for body visualization", () => {
      const scanPath = path.resolve("app/(tabs)/scan.tsx");
      const content = fs.readFileSync(scanPath, "utf-8");
      expect(content).toMatch(/bodyVisualization\.generate|enhancedGenerate/i);
    });
  });
});

describe("Cross-Feature Integration", () => {
  it("should have Anthropic SDK in package.json dependencies", () => {
    const pkgPath = path.resolve("package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    expect(pkg.dependencies["@anthropic-ai/sdk"]).toBeDefined();
  });

  it("should have fal-ai client in package.json dependencies", () => {
    const pkgPath = path.resolve("package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    expect(pkg.dependencies["@fal-ai/client"]).toBeDefined();
  });

  it("should have both API keys referenced in server code", () => {
    const claudePath = path.resolve("server/claude.ts");
    const falPath = path.resolve("server/fal-ai.ts");
    const claudeContent = fs.readFileSync(claudePath, "utf-8");
    const falContent = fs.readFileSync(falPath, "utf-8");
    expect(claudeContent).toMatch(/ANTHROPIC_API_KEY/);
    expect(falContent).toMatch(/FAL_KEY/);
  });

});
