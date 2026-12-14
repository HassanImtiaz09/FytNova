import express from "express";
import type { AddressInfo } from "net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createCorsMiddleware, getAllowedOrigins } from "../server/_core/cors";

const TRUSTED = "https://app.fytnova.example";
const EVIL = "https://evil.example";

let base = "";
let close: () => void;

beforeAll(async () => {
  const app = express();
  app.use(createCorsMiddleware(new Set([TRUSTED])));
  app.use(express.json());
  app.all("/api/thing", (_req, res) => res.json({ secret: "user-data" }));
  const server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => server.close();
});
afterAll(() => close());

describe("getAllowedOrigins", () => {
  it("allows nothing by default in production", () => {
    expect([...getAllowedOrigins({ NODE_ENV: "production" })]).toEqual([]);
  });

  it("reads the explicit list and preview URL, normalised to origins", () => {
    const origins = getAllowedOrigins({
      NODE_ENV: "production",
      CORS_ALLOWED_ORIGINS: " https://a.example/path , not a url, javascript:alert(1)",
      EXPO_WEB_PREVIEW_URL: "https://b.example:8443/x",
    });
    expect([...origins].sort()).toEqual(["https://a.example", "https://b.example:8443"]);
  });

  it("allows local Metro origins outside production", () => {
    expect(getAllowedOrigins({ NODE_ENV: "development" }).has("http://localhost:8081")).toBe(true);
  });
});

describe("cors middleware", () => {
  it("lets native apps (no Origin) through unchanged", async () => {
    const res = await fetch(`${base}/api/thing`, { method: "POST" });
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("grants credentials to a trusted origin", async () => {
    const res = await fetch(`${base}/api/thing`, { headers: { Origin: TRUSTED } });
    expect(res.headers.get("access-control-allow-origin")).toBe(TRUSTED);
    expect(res.headers.get("access-control-allow-credentials")).toBe("true");
  });

  it("answers a trusted preflight", async () => {
    const res = await fetch(`${base}/api/thing`, { method: "OPTIONS", headers: { Origin: TRUSTED } });
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe(TRUSTED);
  });

  it("does not reflect an untrusted origin on reads", async () => {
    const res = await fetch(`${base}/api/thing`, { headers: { Origin: EVIL } });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    expect(res.headers.get("access-control-allow-credentials")).toBeNull();
  });

  it("gives an untrusted preflight no CORS headers", async () => {
    const res = await fetch(`${base}/api/thing`, { method: "OPTIONS", headers: { Origin: EVIL } });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("refuses state-changing requests from an untrusted origin", async () => {
    for (const origin of [EVIL, "null"]) {
      const res = await fetch(`${base}/api/thing`, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "text/plain" },
        body: "{}",
      });
      expect(res.status).toBe(403);
    }
  });
});
