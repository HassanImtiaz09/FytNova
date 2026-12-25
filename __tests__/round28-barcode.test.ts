import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

describe("Round 28 — Barcode Scanner for Meal Log", () => {
  const projectRoot = path.resolve(__dirname, "..");

  // 1. Barcode scanner screen exists
  it("barcode-scanner.tsx screen exists", () => {
    const filePath = path.join(projectRoot, "app/barcode-scanner.tsx");
    expect(fs.existsSync(filePath)).toBe(true);
  });

  // 2. Scanner uses expo-camera with barcode scanning
  it("barcode scanner uses CameraView with barcodeScannerSettings", () => {
    const content = fs.readFileSync(
      path.join(projectRoot, "app/barcode-scanner.tsx"),
      "utf-8"
    );
    expect(content).toContain("CameraView");
    expect(content).toContain("barcodeScannerSettings");
    expect(content).toContain("onBarcodeScanned");
    expect(content).toContain("useCameraPermissions");
  });

  // 3. Scanner supports common barcode types (EAN, UPC)
  it("scanner supports EAN-13, EAN-8, UPC-A, and UPC-E barcode types", () => {
    const content = fs.readFileSync(
      path.join(projectRoot, "app/barcode-scanner.tsx"),
      "utf-8"
    );
    expect(content).toContain("ean13");
    expect(content).toContain("ean8");
    expect(content).toContain("upc_a");
    expect(content).toContain("upc_e");
  });

  // 7. Meals tab has Barcode button in tab bar
  it("meals tab has a Barcode button that navigates to scanner", () => {
    const content = fs.readFileSync(
      path.join(projectRoot, "app/(tabs)/meals.tsx"),
      "utf-8"
    );
    expect(content).toContain("barcode-scanner");
    expect(content).toContain("Barcode");
  });

  // 9. Scanner has torch/flashlight toggle
  it("scanner has torch toggle for low-light scanning", () => {
    const content = fs.readFileSync(
      path.join(projectRoot, "app/barcode-scanner.tsx"),
      "utf-8"
    );
    expect(content).toContain("enableTorch");
    expect(content).toContain("torchOn");
    expect(content).toContain("flash-on");
  });

  // 11. expo-camera plugin added to app.config.ts
  it("expo-camera plugin is configured in app.config.ts", () => {
    const content = fs.readFileSync(
      path.join(projectRoot, "app.config.ts"),
      "utf-8"
    );
    expect(content).toContain("expo-camera");
    expect(content).toContain("cameraPermission");
  });

});
