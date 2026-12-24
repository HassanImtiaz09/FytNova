import { describe, expect, it } from "vitest";
import { resolveHome, type HomeFacts } from "../lib/home/home-view";
import { mealWindow } from "../lib/nutrition/meal-window";

const at = (hour: number, minute = 0) => new Date(2026, 11, 24, hour, minute);
const push = { title: "Push", minutes: 35, exercises: 5 };
const base: HomeFacts = {
  now: at(16),
  openWorkout: null,
  building: false,
  hasPlan: true,
  today: push,
  trained: false,
  energy: undefined,
  next: { ...push, title: "Pull", day: "Friday" },
  usesFuel: true,
  lastMealAt: null,
};
const home = (facts: Partial<HomeFacts>) => resolveHome({ ...base, ...facts });

describe("what Home suggests", () => {
  it("always puts an open workout first", () => {
    for (const hour of [6, 12, 19, 23]) {
      const view = home({ now: at(hour), openWorkout: { title: "Push", logged: 4, total: 12 }, trained: true });
      expect(view.primary).toEqual({ label: "Continue workout", action: "resume" });
      expect(view.card.detail).toBe("4 of 12 sets logged");
    }
  });

  it("asks how they feel in the morning, once", () => {
    expect(home({ now: at(7) })).toMatchObject({ moment: "morning", headline: "Good morning.", primary: { action: "checkIn" } });
    expect(home({ now: at(7), energy: "low" })).toMatchObject({ moment: "training", line: "A lighter session today.", primary: { action: "startWorkout" } });
  });

  it("lets them start straight away without checking in", () => {
    expect(home({ now: at(7) }).secondary.map((s) => s.action)).toContain("startWorkout");
  });

  it("offers today's session through the day", () => {
    expect(home({ now: at(13) })).toMatchObject({ headline: "Let's move.", card: { title: "Push", detail: "About 35 min · 5 exercises" } });
  });

  it("does not push a workout late at night, and blames nobody", () => {
    const view = home({ now: at(23) });
    expect(view.moment).toBe("recovery");
    expect(view.primary.action).not.toBe("startWorkout");
    expect(JSON.stringify(view)).not.toMatch(/miss|skip|fail|behind|streak/i);
  });

  it("suggests food only to people who log it, at mealtimes, when they have not just eaten", () => {
    const done = { trained: true, now: at(13) };
    expect(home(done)).toMatchObject({ moment: "fuel", card: { title: "Log your lunch" } });
    expect(home({ ...done, usesFuel: false }).moment).toBe("recovery");
    expect(home({ ...done, lastMealAt: at(12) }).moment).toBe("recovery");
    expect(home({ ...done, now: at(16) }).moment).toBe("recovery");
  });

  it("treats a rest day as part of the plan", () => {
    expect(home({ today: null, now: at(8) })).toMatchObject({ headline: "Good morning.", card: { title: "Friday · Pull" } });
    expect(home({ today: null, now: at(21) })).toMatchObject({ moment: "recovery", line: "Recovery is part of progress." });
  });

  it("starts with a plan, or with one exercise", () => {
    expect(home({ hasPlan: false, today: null, next: null })).toMatchObject({ primary: { action: "createPlan" } });
    expect(home({ hasPlan: false, today: null, next: null }).secondary[0].action).toBe("quickExercise");
    expect(home({ building: true, hasPlan: false, today: null, next: null }).headline).toBe("Almost ready.");
  });

  it("knows the usual mealtimes", () => {
    expect([at(5), at(8), at(11), at(12), at(15), at(18), at(21)].map(mealWindow)).toEqual([null, "breakfast", null, "lunch", null, "dinner", null]);
  });
});
