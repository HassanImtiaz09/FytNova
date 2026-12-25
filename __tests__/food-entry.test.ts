import { describe, expect, it } from "vitest";
import { hasCalories, type Food, type MealEntry } from "../lib/nutrition/diary";
import {
  amountText,
  draftOf,
  emptyDraft,
  foodsToRepeat,
  mealOf,
  nameWithAmount,
  readFood,
  totalsOf,
  withAmount,
  withNumbers,
  withPer,
  withUnit,
  type FoodDraft,
} from "../lib/nutrition/food-entry";

const typed = (changes: Partial<FoodDraft>): FoodDraft => ({ ...emptyDraft("lunch"), name: "Rice", ...changes });
const rice: Food = { name: "Rice", amount: { value: 200, unit: "g" }, calories: 260, protein: 5.4, carbs: 56, fat: 0.6 };
const eaten = (food: Partial<Food>, mealType: string, loggedAt: string): MealEntry => ({ ...rice, ...food, id: loggedAt, mealType, loggedAt });

describe("how much was eaten", () => {
  it("reads naturally", () => {
    expect(amountText({ value: 150, unit: "g" })).toBe("150 g");
    expect(amountText({ value: 1, unit: "portion" })).toBe("1 portion");
    expect(amountText({ value: 2, unit: "piece" })).toBe("2 pieces");
    expect(nameWithAmount(rice)).toBe("Rice (200 g)");
    expect(nameWithAmount({ ...rice, amount: undefined })).toBe("Rice");
  });

  it("takes numbers for everything that was eaten as they are", () => {
    expect(totalsOf(typed({ amount: 150, unit: "g", calories: 248 }))?.calories).toBe(248);
  });

  it("works out the total from the numbers for 100 g, one portion or one piece", () => {
    expect(totalsOf(typed({ amount: 150, unit: "g", per: "one", calories: 130, protein: 2.7 }))).toMatchObject({ calories: 195, protein: 4.1 });
    expect(totalsOf(typed({ amount: 250, unit: "ml", per: "one", calories: 44 }))?.calories).toBe(110);
    expect(totalsOf(typed({ amount: 1.5, unit: "portion", per: "one", calories: 300 }))?.calories).toBe(450);
    expect(totalsOf(typed({ amount: 3, unit: "piece", per: "one", calories: 78 }))?.calories).toBe(234);
  });

  it("cannot work out a total without the amount", () => {
    const draft = typed({ amount: null, unit: "g", per: "one", calories: 130 });
    expect(totalsOf(draft)).toBeNull();
    expect(mealOf(draft)).toBeNull();
  });
});

describe("the meal that is saved", () => {
  it("needs a name or calories", () => {
    expect(mealOf(typed({ name: "  " }))).toBeNull();
    expect(mealOf(typed({ name: "", calories: 400 }))).toMatchObject({ name: "Lunch", calories: 400 });
  });

  it("knows the difference between no calories entered and 0 calories", () => {
    const unknown = mealOf(typed({}))!;
    const water = mealOf(typed({ name: "Water", calories: 0 }))!;
    expect(unknown).toMatchObject({ name: "Rice", calories: 0 });
    expect(hasCalories(unknown)).toBe(false);
    expect(hasCalories(water)).toBe(true);
  });

  it("keeps the amount, and leaves it out when it was cleared", () => {
    expect(mealOf(typed({ amount: 150, unit: "g", calories: 195 }))?.amount).toEqual({ value: 150, unit: "g" });
    expect(mealOf(typed({ amount: null, calories: 195 }))).not.toHaveProperty("amount");
  });

  it("stays marked as an estimate until someone enters their own numbers", () => {
    const draft = draftOf({ ...rice, estimated: true }, "lunch");
    expect(mealOf({ ...draft, name: "Fried rice" })?.estimated).toBe(true);
    expect(mealOf(withNumbers(draft, { calories: 300 }))?.estimated).toBeUndefined();
  });
});

describe("food from before", () => {
  it("fills everything in", () => {
    expect(draftOf(rice, "dinner")).toMatchObject({ name: "Rice", mealType: "dinner", amount: 200, unit: "g", per: "all", calories: 260, protein: 5.4 });
    expect(draftOf({ ...rice, amount: undefined }, "dinner")).toMatchObject({ amount: 1, unit: "portion", calories: 260 });
    expect(draftOf({ ...rice, calories: 0, fat: 0 }, "dinner")).toMatchObject({ calories: null, fat: null });
  });

  it("changes the numbers along with the amount", () => {
    const more = withAmount(draftOf(rice, "dinner"), 300);
    expect(totalsOf(more)).toMatchObject({ calories: 390, protein: 8.1 });
    expect(totalsOf(withAmount(withAmount(more, null), 200))).toMatchObject({ calories: 260 });
    expect(totalsOf(withAmount(withAmount(more, 3), 200))).toMatchObject({ calories: 260, protein: 5.4 }); // Typing "3" on the way to "300" loses nothing.
  });

  it("shows its numbers for 100 g without changing the total", () => {
    const hundred = withPer(draftOf(rice, "dinner"), "one");
    expect(hundred.calories).toBe(130);
    expect(totalsOf(hundred)).toMatchObject({ calories: 260, protein: 5.4 });
    const more = withAmount(hundred, 500);
    expect(more.calories).toBe(130);
    expect(totalsOf(more)?.calories).toBe(650);
    expect(withPer(more, "all").calories).toBe(650);
    const stew = withPer(draftOf({ ...rice, name: "Stew", amount: { value: 500, unit: "g" }, calories: 1228 }, "dinner"), "one");
    expect(totalsOf(stew)?.calories).toBe(1228); // 246 for 100 g would make it 1,230.
  });

  it("keeps typed numbers when they turn out to be for 100 g", () => {
    const label = withPer(typed({ amount: 150, unit: "g", calories: 130 }), "one");
    expect(label.calories).toBe(130);
    expect(totalsOf(label)?.calories).toBe(195);
  });

  it("leaves numbers alone that someone typed", () => {
    const own = withNumbers(draftOf(rice, "dinner"), { calories: 280 });
    expect(withAmount(own, 300)).toMatchObject({ calories: 280, protein: 5.4 });
  });

  it("asks for the amount again when it changes from portions to grams", () => {
    expect(withUnit(typed({ calories: 300 }), "g")).toMatchObject({ unit: "g", amount: null, calories: 300 });
    expect(withUnit(typed({ amount: 250, unit: "g" }), "ml")).toMatchObject({ unit: "ml", amount: 250 });
    expect(withUnit(typed({ amount: 250, unit: "g" }), "piece")).toMatchObject({ unit: "piece", amount: 1 });
  });

  it("offers what was eaten at this meal first, then the rest, the latest first and each once", () => {
    const meals = [
      eaten({ name: "Porridge" }, "breakfast", "2026-12-23T08:00:00Z"),
      eaten({ name: "Rice", calories: 100 }, "lunch", "2026-12-22T12:00:00Z"),
      eaten({ name: "rice" }, "lunch", "2026-12-24T12:00:00Z"),
      eaten({ name: "Curry" }, "dinner", "2026-12-24T19:00:00Z"),
      eaten({ name: "Sandwich", calories: 0 }, "lunch", "2026-12-24T13:00:00Z"),
    ];
    const saved = [{ ...rice, name: "Protein bar" }];
    const names = (name: string) => foodsToRepeat(meals, saved, { name, mealType: "lunch" }).map((food) => food.name);
    expect(names("")).toEqual(["rice", "Curry", "Porridge", "Protein bar"]);
    expect(names("PRO")).toEqual(["Protein bar"]);
    expect(names("sandwich")).toEqual([]); // Without calories it would save no typing.
  });
});

describe("food handed over by another page", () => {
  it("arrives complete", () => {
    expect(readFood(JSON.stringify(rice))).toEqual(rice);
  });

  it("is ignored or tidied up when it makes no sense", () => {
    for (const text of [undefined, "", "{broken", "null", "7", '{"calories":3}']) expect(readFood(text)).toBeNull();
    expect(readFood('{"name":"Soup","calories":-5,"protein":"a lot","amount":{"value":2,"unit":"buckets"}}')).toEqual({ name: "Soup", calories: 0, protein: 0, carbs: 0, fat: 0 });
  });
});
