import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DESTINATIONS, searchDestinations } from "../lib/navigation/destinations";

const APP = path.join(__dirname, "..", "app");

function screens(dir = APP, base = ""): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return screens(path.join(dir, entry.name), `${base}/${entry.name}`);
    if (!entry.name.endsWith(".tsx") || entry.name === "_layout.tsx") return [];
    return [`${base}/${entry.name.replace(/\.tsx$/, "")}`.replace(/\/index$/, "")];
  });
}

/** Screens people only reach from somewhere else, and why they are not in search. */
const NOT_LISTED: Record<string, string> = {
  "/+not-found": "where an unknown address ends up",
  "/active-workout": "opened by starting a workout",
  "/exercise-detail": "needs an exercise",
  "/form-compare": "its reference picture does not load",
  "/offline-cache": "describes a cache nothing uses: plans and workouts are always kept on the phone",
  "/onboarding": "first run only",
  "/onboarding-summary": "first run only",
  "/login": "signed-out people are sent there",
  "/logout": "from the profile",
  "/oauth/callback": "end of signing in",
  "/subscription-plans": "old address of membership",
  "/subscription-manage": "old address of membership",
  "/subscription-success": "old address of membership",
  "/daily-checkin": "old address of the check-in",
  "/body-scan-compare": "old address of progress photos",
  "/feedback": "sends nothing: waiting for an address to send it to",
  "/referral": "promises rewards nobody pays: waiting for a decision",
  "/(tabs)/companion": "old address of You",
  "/transformation-reminder": "from a reminder",
  "/notification-preferences": "replaced by /reminders",
  "/notification-settings": "replaced by /reminders",
  "/smart-reminders": "replaced by /reminders",
  "/digest-settings": "replaced by /reminders",
  "/weekly-summary": "reads data the app never saved, replaced by /weekly-report",
  // Made-up members and results: waiting for the owner's decision on social features.
  "/challenge": "waiting for a decision",
  "/challenge-onboarding": "waiting for a decision",
  "/chat": "waiting for a decision",
  "/group-goals": "waiting for a decision",
  "/social-circle": "waiting for a decision",
  "/social-feed": "waiting for a decision",
  "/xp-leaderboard": "waiting for a decision",
};

describe("search", () => {
  it("only offers screens that exist", () => {
    const all = screens();
    for (const { route } of DESTINATIONS) expect(all, route).toContain(route);
    expect(new Set(DESTINATIONS.map((d) => d.route)).size).toBe(DESTINATIONS.length);
  });

  it("covers every screen, or says why not", () => {
    const listed = new Set(DESTINATIONS.map((d) => d.route));
    const missing = screens().filter((route) => !listed.has(route) && !NOT_LISTED[route] && !route.startsWith("/dev/"));
    expect(missing).toEqual([]);
  });

  it("finds screens by name, by other words and by several words", () => {
    expect(searchDestinations("fuel")[0].route).toBe("/(tabs)/meals");
    expect(searchDestinations("rest")[0].route).toBe("/rest-timer-settings");
    expect(searchDestinations("weight").map((d) => d.route)).toContain("/progress-dashboard");
    expect(searchDestinations("scan bar")[0].route).toBe("/barcode-scanner");
    expect(searchDestinations("dark")[0].route).toBe("/settings");
    expect(searchDestinations("zzz")).toEqual([]);
    expect(searchDestinations("  ")).toHaveLength(DESTINATIONS.length);
  });
});
