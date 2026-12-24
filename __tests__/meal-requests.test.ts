import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ invokeLLM: vi.fn() }));
vi.mock("../server/_core/llm", () => ({ invokeLLM: mocks.invokeLLM, uploadVideoToGeminiFileAPI: vi.fn() }));
vi.mock("../server/storage", () => ({ storagePut: vi.fn() }));
vi.mock("../server/_core/imageGeneration", () => ({ generateImage: vi.fn() }));

import { targetForAi } from "../lib/nutrition/food-target";
import { appRouter } from "../server/routers";

const guest = appRouter.createCaller({ user: null, req: {}, res: {} } as never);
const answerWith = (content: object) => mocks.invokeLLM.mockResolvedValue({ choices: [{ message: { content: JSON.stringify(content) } }] });
/** Everything the AI was told. */
const asked = () => mocks.invokeLLM.mock.calls.flatMap(([{ messages }]) => messages.map((m: { content: string }) => m.content)).join("\n");

const macroTargets = { protein: 140, carbs: 260, fat: 70 };
const pantry = { pantryItems: "Lentils, Spinach", dietaryPreference: "vegan", fitnessGoal: "maintain" };

beforeEach(() => vi.clearAllMocks());

describe("what the AI is told about the daily target", () => {
  const theirs = targetForAi({ hasTarget: true, calorieGoal: 2350, macroTargets });
  const none = targetForAi({ hasTarget: false, calorieGoal: 2000, macroTargets: { protein: 0, carbs: 0, fat: 0 } });
  const requests = [
    ["meals", (target: object) => guest.pantry.suggestMeals({ ...pantry, ...target }), { meals: [{ name: "Dal" }] }],
    ["shopping", (target: object) => guest.pantry.suggestShopping({ ...pantry, ...target }), { suggestions: [{ name: "Rice" }] }],
    ["a day of food", (target: object) => guest.pantry.generateDailyPlan({ ...pantry, ...target }), { dailyPlan: { meals: [] } }],
  ] as const;

  it.each(requests)("is the person's own when asking for %s", async (_, ask, answer) => {
    answerWith(answer);
    await ask(theirs);
    expect(asked()).toContain("2350 kcal, 140g protein, 260g carbs, 70g fat");
    expect(asked()).toContain("vegan");
  });

  it.each(requests)("is never made up when asking for %s", async (_, ask, answer) => {
    answerWith(answer);
    await ask(none);
    expect(asked()).toContain("have not set a daily target");
    expect(asked()).not.toContain("2000");
  });
});

describe("meals from the pantry", () => {
  it("use up first what goes off soon", async () => {
    answerWith({ meals: [{ name: "Dal" }] });
    await guest.pantry.suggestMeals({ ...pantry, prioritizeItems: "Spinach" });
    expect(asked()).toContain("Use these first, because they go off soon: Spinach.");
  });
});

describe("the calories a weekly plan is written for", () => {
  const plan = { days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => ({ day, meals: [{ name: `Soup for ${day}` }] })) };
  const caloriesFor = async (person: object) => {
    answerWith(plan);
    await guest.mealPlan.generate({ goal: "lose_fat", dietaryPreference: "omnivore", ...person });
    return Number(/Daily Calorie Target: ~(\d+) kcal/.exec(asked())?.[1]);
  };
  const adult = { weightKg: 80, heightCm: 175, age: 30, gender: "male", activityLevel: "moderate" };

  it("are the person's own target when there is one", async () => {
    expect(await caloriesFor({ ...adult, dailyCalories: 2350 })).toBe(2350);
  });

  it("are otherwise estimated the way the app does it", async () => {
    expect(await caloriesFor(adult)).toBe(2150);
  });

  it("are never cut for someone under 18 or already light", async () => {
    expect(await caloriesFor({ ...adult, age: 16 })).toBe(2000);
    vi.clearAllMocks();
    const light = { weightKg: 50, heightCm: 175, age: 25, gender: "female", activityLevel: "light" };
    expect(await caloriesFor(light)).toBeGreaterThan(1750);
  });

  it("assume nothing about a person who did not say", async () => {
    expect(await caloriesFor({ weightKg: 80, heightCm: 175, age: 30 })).toBe(2000);
  });
});
