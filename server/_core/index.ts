import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { parseServerPort, validateProductionConfig } from "./deployment";
import { databaseIsReady } from "./readiness";
import { createCorsMiddleware } from "./cors";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  validateProductionConfig();
  const app = express();
  const server = createServer(app);

  // CORS: only trusted web origins may use the session cookie (see cors.ts).
  app.use(createCorsMiddleware());

  // Stripe webhook endpoint — MUST be before express.json() to receive raw body
  app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), async (req, res) => {
    try {
      const { constructWebhookEvent, processWebhookEvent } = await import("../stripe");
      const sig = req.headers["stripe-signature"] as string;
      if (!sig) { res.status(400).json({ error: "Missing stripe-signature header" }); return; }
      const event = constructWebhookEvent(req.body, sig);
      if (!event) { res.status(400).json({ error: "Webhook verification failed" }); return; }
      await processWebhookEvent(event);
      res.json({ received: true });
    } catch (err: any) {
      console.error("[Stripe Webhook] Error:", err.message);
      res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  registerOAuthRoutes(app);

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.get("/api/ready", async (_req, res) => {
    const ready = await databaseIsReady();
    res.status(ready ? 200 : 503).json({ ok: ready });
  });

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );

  const preferredPort = parseServerPort(process.env.PORT);
  // Managed hosts route to their assigned PORT. A fallback port would make
  // a deployment appear running while every external request fails.
  const port = process.env.NODE_ENV === "production"
    ? preferredPort
    : await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "0.0.0.0", resolve);
  });
  console.log(`[api] server listening on port ${port}`);
}

startServer().catch((error: Error) => {
  console.error("[api] Startup failed:", error.message);
  process.exitCode = 1;
});
