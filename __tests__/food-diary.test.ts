import { beforeEach, describe, expect, it } from "vitest";
import { shiftDate } from "../lib/local-date";
import { Diary, type MealEntry } from "../lib/nutrition/diary";

/** A slow stand-in for phone storage, so overlapping changes really overlap. */
class SlowStorage {
  data = new Map<string, string>();
  failing = false;
  private async wait() {
    await new Promise((resolve) => setTimeout(resolve, 1));
    if (this.failing) throw new Error("storage unavailable");
  }
  async getItem(key: string) {
    await this.wait();
    return this.data.get(key) ?? null;
  }
  async setItem(key: string, value: string) {
    await this.wait();
    this.data.set(key, value);
  }
}

const toast = { name: "Toast", mealType: "breakfast", calories: 180, protein: 6, carbs: 30, fat: 3 };
const at = (id: string, loggedAt: string): MealEntry => ({ ...toast, id, loggedAt });
const names = (meals: MealEntry[]) => meals.map((m) => m.name);

let storage: SlowStorage;
let now: Date;
let diary: Diary;

beforeEach(() => {
  storage = new SlowStorage();
  now = new Date(2026, 11, 24, 9, 0);
  diary = new Diary(storage as never, () => now);
});

describe("logging meals", () => {
  it("keeps every meal when several are logged at once", async () => {
    await Promise.all(["Toast", "Eggs", "Coffee"].map((name) => diary.add({ ...toast, name })));
    expect(names(await diary.meals("2026-12-24"))).toEqual(["Toast", "Eggs", "Coffee"]);
  });

  it("keeps meals another screen has logged since this one was opened", async () => {
    const otherScreen = new Diary(storage as never, () => now);
    await diary.add({ ...toast, name: "Breakfast" });
    await otherScreen.add({ ...toast, name: "Scanned bar" });
    expect(names(await diary.meals("2026-12-24"))).toEqual(["Breakfast", "Scanned bar"]);
  });

  it("starts an empty day at midnight without copying yesterday into it", async () => {
    now = new Date(2026, 11, 24, 23, 50);
    await diary.add({ ...toast, name: "Late snack" });
    now = new Date(2026, 11, 25, 0, 10);
    expect(await diary.meals("2026-12-25")).toEqual([]);
    await diary.add({ ...toast, name: "Water biscuit" });
    expect(names(await diary.meals("2026-12-25"))).toEqual(["Water biscuit"]);
    expect(names(await diary.meals("2026-12-24"))).toEqual(["Late snack"]);
  });

  it("can undo a removal", async () => {
    const meal = await diary.add(toast);
    expect(await diary.remove(meal.id)).toEqual(meal);
    expect(await diary.meals("2026-12-24")).toEqual([]);
    await diary.put(meal);
    expect(await diary.meals("2026-12-24")).toEqual([meal]);
  });

  it("replaces a meal that was corrected, also where earlier versions kept a copy", async () => {
    const meal = at("a", new Date(2026, 11, 24, 8).toISOString());
    storage.data.set("@peakpulse_today_meals_2026-12-23", JSON.stringify([meal]));
    storage.data.set("@peakpulse_today_meals_2026-12-24", JSON.stringify([meal, at("b", now.toISOString())]));
    await diary.put({ ...meal, calories: 250, amount: { value: 2, unit: "piece" } });
    const meals = await diary.meals("2026-12-24");
    expect(meals.map((m) => [m.id, m.calories])).toEqual([["a", 250], ["b", 180]]);
    expect(meals[0].amount).toEqual({ value: 2, unit: "piece" });
  });

  it("tells screens when something changed", async () => {
    let calls = 0;
    const stop = diary.subscribe(() => calls++);
    await diary.add(toast);
    stop();
    await diary.add(toast);
    expect(calls).toBe(1);
  });
});

describe("days saved by earlier versions", () => {
  const key = (date: string) => `@peakpulse_today_meals_${date}`;

  it("finds a meal saved under the UTC day, and only once", async () => {
    const justAfterMidnight = new Date(2026, 6, 10, 0, 20).toISOString(); // 00:20 on 10 July on the phone
    storage.data.set(key("2026-07-09"), JSON.stringify([at("a", justAfterMidnight)]));
    storage.data.set(key("2026-07-10"), JSON.stringify([at("a", justAfterMidnight), at("b", new Date(2026, 6, 10, 8).toISOString())]));
    const days = await diary.mealsByDay(["2026-07-09", "2026-07-10"]);
    expect(days["2026-07-09"]).toEqual([]);
    expect(days["2026-07-10"].map((m) => m.id)).toEqual(["a", "b"]);
  });

  it("puts meals that were copied into the wrong day back where they belong", async () => {
    const yesterday = at("y", new Date(2026, 11, 23, 13).toISOString());
    storage.data.set(key("2026-12-23"), JSON.stringify([yesterday]));
    storage.data.set(key("2026-12-24"), JSON.stringify([yesterday]));
    expect(await diary.meals("2026-12-24")).toEqual([]);
    expect(await diary.meals("2026-12-23")).toEqual([yesterday]);
  });

  it("removes every copy", async () => {
    const meal = at("a", new Date(2026, 11, 24, 8).toISOString());
    storage.data.set(key("2026-12-23"), JSON.stringify([meal]));
    storage.data.set(key("2026-12-24"), JSON.stringify([meal]));
    await diary.remove("a");
    expect(await diary.meals("2026-12-24")).toEqual([]);
  });
});

describe("when storage goes wrong", () => {
  it("fails out loud instead of saving over a day it could not read", async () => {
    await diary.add(toast);
    storage.failing = true;
    await expect(diary.add({ ...toast, name: "Eggs" })).rejects.toThrow();
    storage.failing = false;
    await diary.add({ ...toast, name: "Coffee" });
    expect(names(await diary.meals("2026-12-24"))).toEqual(["Toast", "Coffee"]);
  });

  it("keeps a copy of a day it cannot make sense of", async () => {
    storage.data.set("@peakpulse_today_meals_2026-12-24", "[{broken");
    await diary.add(toast);
    expect(storage.data.get("@peakpulse_today_meals_2026-12-24_unreadable")).toBe("[{broken");
    expect(names(await diary.meals("2026-12-24"))).toEqual(["Toast"]);
  });
});

describe("a meal that is not complete", () => {
  it("still lets the day add up", async () => {
    const unfinished = { id: "a", name: "Soup", mealType: "lunch", calories: 320 };
    storage.data.set("@peakpulse_today_meals_2026-12-24", JSON.stringify([unfinished, at("b", now.toISOString())]));
    const meals = await diary.meals("2026-12-24");
    expect(names(meals)).toEqual(["Soup", "Toast"]);
    expect(meals.reduce((sum, meal) => sum + meal.protein, 0)).toBe(6);
  });
});

describe("photos and water", () => {
  it("forgets old photos but keeps the meals", async () => {
    storage.data.set("@peakpulse_today_meals_2026-12-01", JSON.stringify([
      { ...at("a", new Date(2026, 11, 1, 8).toISOString()), photoUri: "file:a" },
      { ...at("b", new Date(2026, 11, 1, 9).toISOString()), photoUri: "file:b" },
    ]));
    expect(await diary.forgetPhotos("2026-11-01", "2026-12-10", (meal) => meal.id === "b")).toBe(1);
    expect((await diary.meals("2026-12-01")).map((m) => m.photoUri)).toEqual([undefined, "file:b"]);
  });

  it("adds water without losing a quick second tap, and never goes below zero", async () => {
    await Promise.all([diary.addWater(250), diary.addWater(250)]);
    expect(await diary.water("2026-12-24")).toBe(500);
    expect(await diary.addWater(-900)).toBe(0);
    expect(await diary.water(shiftDate("2026-12-24", 1))).toBe(0);
  });
});
