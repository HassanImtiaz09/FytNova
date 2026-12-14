import type { NextFunction, Request, Response } from "express";

// Browsers attach the session cookie (SameSite=None) to requests from any site,
// so the API must decide which web origins may use it. Native apps send no
// Origin header and are unaffected by these rules.

const DEV_ORIGINS = [
  "http://localhost:8081",
  "http://127.0.0.1:8081",
  "http://localhost:8083",
  "http://127.0.0.1:8083",
  "http://localhost:19006",
];

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function toOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function getAllowedOrigins(env: NodeJS.ProcessEnv = process.env): Set<string> {
  const origins = new Set<string>();
  for (const entry of (env.CORS_ALLOWED_ORIGINS ?? "").split(",")) {
    const origin = toOrigin(entry);
    if (origin) origins.add(origin);
  }
  for (const key of ["EXPO_WEB_PREVIEW_URL", "EXPO_PACKAGER_PROXY_URL"] as const) {
    const origin = toOrigin(env[key]);
    if (origin) origins.add(origin);
  }
  if (env.NODE_ENV !== "production") {
    DEV_ORIGINS.forEach((origin) => origins.add(origin));
  }
  return origins;
}

export function createCorsMiddleware(allowed: Set<string> = getAllowedOrigins()) {
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    res.vary("Origin");

    if (!origin) {
      // Same-origin navigation, native apps, server-to-server (e.g. Stripe).
      if (req.method === "OPTIONS") {
        res.sendStatus(204);
        return;
      }
      next();
      return;
    }

    if (!allowed.has(origin)) {
      // No CORS headers, so the browser cannot read the response. Also refuse
      // state-changing requests outright: simple cross-site POSTs (forms,
      // text/plain fetches) skip preflight and would otherwise carry the cookie.
      if (!SAFE_METHODS.has(req.method)) {
        res.status(403).json({ error: "Origin not allowed" });
        return;
      }
      if (req.method === "OPTIONS") {
        res.sendStatus(204);
        return;
      }
      next();
      return;
    }

    res.header("Access-Control-Allow-Origin", origin);
    res.header("Access-Control-Allow-Credentials", "true");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header(
      "Access-Control-Allow-Headers",
      "Origin, X-Requested-With, Content-Type, Accept, Authorization",
    );
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  };
}
