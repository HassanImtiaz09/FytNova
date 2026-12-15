#!/usr/bin/env node
// Start Metro for the FytNova Dev client behind a Cloudflare quick tunnel, so a
// phone on any network (including mobile data) can load it. Prints the URL to
// type into FytNova Dev; it changes every run. Needs: brew install cloudflared
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const metroPort = process.env.METRO_PORT || "8083";

const tunnel = spawn(
  "cloudflared",
  // http2 instead of the default QUIC: works on networks that block UDP.
  ["tunnel", "--no-autoupdate", "--protocol", "http2", "--url", `http://localhost:${metroPort}`],
  { stdio: ["ignore", "pipe", "pipe"] },
);
let metro;
const shutdown = (code = 0) => {
  tunnel.kill();
  metro?.kill();
  process.exit(code);
};
process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());
tunnel.on("exit", (code) => {
  console.error(`[tunnel] cloudflared exited (${code})`);
  shutdown(1);
});

const url = await new Promise((resolve, reject) => {
  let output = "";
  const timer = setTimeout(() => reject(new Error(`no tunnel URL after 60s:\n${output}`)), 60_000);
  const onData = (chunk) => {
    output += chunk;
    const match = output.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (match) {
      clearTimeout(timer);
      resolve(match[0]);
    }
  };
  tunnel.stdout.on("data", onData);
  tunnel.stderr.on("data", onData);
  // Keep showing cloudflared's connection status (registered, errors).
  tunnel.stderr.on("data", (chunk) => {
    for (const line of String(chunk).split("\n")) {
      if (/Registered tunnel|ERR|error/i.test(line)) console.log(`[tunnel] ${line.trim()}`);
    }
  });
}).catch((err) => {
  console.error(`[tunnel] ${err.message}`);
  shutdown(1);
});

mkdirSync(join(root, ".expo"), { recursive: true });
writeFileSync(join(root, ".expo", "phone-tunnel-url"), `${url}\n`);
console.log("==================================================");
console.log(` FytNova Dev URL: ${url}`);
console.log("==================================================");

const env = {
  ...process.env,
  APP_VARIANT: "development",
  EXPO_PUBLIC_ENV: "development",
  EXPO_PUBLIC_API_BASE_URL:
    process.env.EXPO_PUBLIC_API_BASE_URL || "https://fytnova-api-production.up.railway.app",
  EXPO_PACKAGER_PROXY_URL: url,
};
delete env.PORT;
metro = spawn("pnpm", ["exec", "expo", "start", "--dev-client", "--port", metroPort], {
  cwd: root,
  env,
  stdio: "inherit",
});
metro.on("exit", (code) => shutdown(code ?? 0));
