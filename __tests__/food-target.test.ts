import { describe, expect, it } from "vitest";
import { NO_DETAILS, estimateTarget, withCalories, type BodyDetails } from "../lib/nutrition/food-target";

const someone: BodyDetails = { weightKg: 60, heightCm: 165, age: 30, sex: "female", activity: "moderate" };

describe("the daily calorie estimate", () => {
  it("waits until every detail is there", () => {
    expect(estimateTarget(NO_DETAILS, "maintain")).toBeNull();
    for (const missing of ["weightKg", "heightCm", "age", "sex"] as const) expect(estimateTarget({ ...someone, [missing]: null }, "maintain"), missing).toBeNull();
  });

  it("is only for adults", () => {
    expect(estimateTarget({ ...someone, age: 17 }, "maintain")).toBeNull();
    expect(estimateTarget({ ...someone, age: 18 }, "maintain")).not.toBeNull();
  });

  it("follows the formula and rounds to the nearest 50, because it is an estimate", () => {
    expect(estimateTarget(someone, "maintain")).toMatchObject({ atRest: 1320, withActivity: 2046, calories: 2050, change: 0 });
    expect(estimateTarget({ ...someone, sex: "male" }, "maintain")).toMatchObject({ atRest: 1486, calories: 2300 });
  });

  it("adds or takes away a little for the goal", () => {
    expect(estimateTarget(someone, "build_muscle")?.calories).toBe(2350);
    expect(estimateTarget(someone, "lose_fat")?.calories).toBe(1650);
    expect(estimateTarget(someone, "athletic")?.calories).toBe(2050);
  });

  it("never suggests eating less to someone whose weight is already low", () => {
    const light = { ...someone, weightKg: 48 };
    expect(estimateTarget(light, "lose_fat")).toMatchObject({ heldSteady: true, change: 0, calories: estimateTarget(light, "maintain")?.calories });
    expect(estimateTarget(light, "build_muscle")?.heldSteady).toBe(false);
  });

  it("never goes below the lowest target", () => {
    const small = { ...someone, weightKg: 50, heightCm: 150, age: 80, activity: "sedentary" } as const;
    expect(estimateTarget(small, "lose_fat")?.calories).toBe(1200);
  });

  it("splits the calories so that they add up", () => {
    for (const goal of ["maintain", "lose_fat", "build_muscle", "athletic"]) {
      const target = estimateTarget({ ...someone, weightKg: 140 }, goal)!;
      expect(Math.abs(target.protein * 4 + target.carbs * 4 + target.fat * 9 - target.calories)).toBeLessThanOrEqual(6);
      expect((target.protein * 4) / target.calories).toBeLessThanOrEqual(0.36);
    }
  });

  it("lets the person choose their own number", () => {
    const mine = withCalories(estimateTarget(someone, "maintain")!, 2400);
    expect(mine.calories).toBe(2400);
    expect(mine.protein * 4 + mine.carbs * 4 + mine.fat * 9).toBeGreaterThan(2390);
  });
});
