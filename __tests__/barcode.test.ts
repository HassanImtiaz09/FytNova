import { beforeEach, describe, expect, it, vi } from "vitest";

const stored = vi.hoisted(() => new Map<string, string>());
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => stored.get(key) ?? null,
    setItem: async (key: string, value: string) => void stored.set(key, value),
  },
}));

import { findProduct, forgetAllScans, forgetScan, loadScans, readProduct, rememberScan } from "../lib/nutrition/barcode";
import { hasCalories } from "../lib/nutrition/diary";
import { addFavourite, isFavourite, loadFavourites } from "../lib/nutrition/favourites";

/** Shortened from real answers of the database, 25 December 2026. */
const nutella = {
  status: 1,
  product: {
    product_name: "Nutella",
    brands: "Ferrero, Nutella",
    quantity: "400 g e",
    product_quantity_unit: "g",
    serving_quantity_unit: "g",
    nutriments: { "energy-kcal_100g": 539, energy_100g: 2252, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9 },
  },
};
const cola = {
  status: 1,
  product: {
    product_name: "Coca-Cola Original",
    brands: "COCA-COLA SERVICES SA/NV",
    product_quantity_unit: "ml",
    serving_quantity: 330,
    serving_quantity_unit: "ml",
    nutriments: { "energy-kcal_100g": 44, "energy-kcal_serving": 145, proteins_100g: 0, carbohydrates_100g: 10.9, fat_100g: 0 },
  },
};
const water = {
  status: 1,
  product: { product_name: "Cristaline", brands: "Cristaline", product_quantity_unit: "ml", serving_quantity: 1500, serving_quantity_unit: "ml", nutriments: {} },
};

const change = (answer: { status: number; product: object }, product: object) => ({ status: 1, product: { ...answer.product, ...product } });

beforeEach(() => stored.clear());

describe("reading a product", () => {
  it("never puts the numbers for 100 g under the size of the whole pack", () => {
    expect(readProduct("3017620422003", nutella)?.food).toEqual({
      name: "Nutella (Ferrero)",
      amount: { value: 100, unit: "g" },
      calories: 539,
      protein: 6.3,
      carbs: 57.5,
      fat: 30.9,
    });
  });

  it("works the numbers out for one serving when its size is known", () => {
    const food = readProduct("5449000000996", cola)!.food;
    expect(food.amount).toEqual({ value: 330, unit: "ml" });
    expect(food.calories).toBeCloseTo(145.2);
    expect(food.carbs).toBeCloseTo(35.97);
  });

  it("does not show a serving of one ounce as 28.3495231 g", () => {
    const food = readProduct("1", change(nutella, { serving_quantity: 28.3495231 }))!.food;
    expect(food.amount).toEqual({ value: 28.3, unit: "g" });
    expect(food.calories).toBeCloseTo(28.3 * 5.39);
    expect(readProduct("1", change(nutella, { serving_quantity: 0 }))!.food.amount).toEqual({ value: 100, unit: "g" });
  });

  it("does not turn missing calories into 0", () => {
    expect(hasCalories(readProduct("1", water)!.food)).toBe(false);
    expect(hasCalories(readProduct("1", change(water, { nutriments: { "energy-kcal_100g": 0 } }))!.food)).toBe(true);
    expect(hasCalories(readProduct("1", change(nutella, { nutriments: { "energy-kcal_100g": 0, fat_100g: 12 } }))!.food)).toBe(false);
  });

  it("reads kilojoules, numbers written as text, and labels that only give a portion", () => {
    expect(readProduct("1", change(nutella, { nutriments: { energy_100g: 418.4 } }))!.food.calories).toBeCloseTo(100);
    expect(readProduct("1", change(nutella, { serving_quantity: "15", nutriments: { "energy-kcal_100g": "540" } }))!.food).toMatchObject({ amount: { value: 15, unit: "g" }, calories: 81 });
    expect(readProduct("1", change(nutella, { nutriments: { "energy-kcal_serving": 210, fat_serving: 9 } }))!.food).toMatchObject({ amount: { value: 1, unit: "portion" }, calories: 210, fat: 9 });
  });

  it("says when the database does not know it", () => {
    expect(readProduct("1", { status: 0, status_verbose: "product not found" })).toBeNull();
    expect(readProduct("1", null)).toBeNull();
    expect(readProduct("1", { status: 1, product: { nutriments: null } })?.food.name).toBe("Unnamed product");
  });
});

describe("asking the database", () => {
  it("tells no connection apart from an unknown product", async () => {
    vi.stubGlobal("fetch", async () => { throw new TypeError("Network request failed"); });
    expect(await findProduct("1")).toBe("failed");
    vi.stubGlobal("fetch", async () => ({ json: async () => ({ status: 0 }) }));
    expect(await findProduct("1")).toBe("unknown");
    vi.stubGlobal("fetch", async () => ({ json: async () => nutella }));
    expect(await findProduct("3017620422003")).toMatchObject({ barcode: "3017620422003", food: { calories: 539 } });
    vi.unstubAllGlobals();
  });
});

describe("the scan history", () => {
  const product = (barcode: string) => ({ ...readProduct(barcode, nutella)!, barcode });

  it("keeps each product once, the latest first, and no more than 50", async () => {
    for (const barcode of ["1", "2", "1"]) await rememberScan(product(barcode));
    expect((await loadScans()).map((scan) => scan.barcode)).toEqual(["1", "2"]);
    for (let i = 0; i < 60; i++) await rememberScan(product(`many-${i}`));
    expect(await loadScans()).toHaveLength(50);
    expect((await forgetScan("many-59"))[0].barcode).toBe("many-58");
    expect(await forgetAllScans()).toEqual([]);
  });

  it("still lists scans from earlier versions, without their unreliable numbers", async () => {
    stored.set("@barcode_scan_history", JSON.stringify([{ barcode: "7", name: "Old bar", calories: 539, servingSize: "400 g", scannedAt: 1 }, null]));
    const [old, ...rest] = await loadScans();
    expect(old).toMatchObject({ barcode: "7", name: "Old bar" });
    expect(old.food).toBeUndefined();
    expect(rest).toEqual([]);
    stored.set("@barcode_scan_history", "{broken");
    expect(await loadScans()).toEqual([]);
  });

  it("can log what was typed by hand in an earlier version", async () => {
    const typed = { barcode: "8", name: "Market soup", brand: "", calories: 210, protein: 9, carbs: 0, fat: 0, servingSize: "1 serving", imageUrl: null, scannedAt: 1 };
    stored.set("@barcode_scan_history", JSON.stringify([typed, { ...typed, barcode: "9", brand: "From the database" }]));
    const [soup, lookedUp] = await loadScans();
    expect(soup).toEqual({ barcode: "8", scannedAt: 1, food: { name: "Market soup", amount: { value: 1, unit: "portion" }, calories: 210, protein: 9, carbs: 0, fat: 0 } });
    expect(lookedUp.food).toBeUndefined();
  });
});

describe("favourites", () => {
  const bar = { ...readProduct("1", nutella)!.food, mealType: "snack", source: "barcode" as const, barcode: "1" };

  it("saves a food once, with its amount", async () => {
    await addFavourite(bar);
    const again = await addFavourite({ ...bar, name: ` ${bar.name.toUpperCase()}` });
    expect(again).toHaveLength(1);
    expect((await loadFavourites())[0]).toMatchObject({ name: "Nutella (Ferrero)", amount: { value: 100, unit: "g" }, source: "barcode", logCount: 0 });
    expect(isFavourite(again, "nutella (ferrero)")).toBe(true);
    expect(isFavourite(again, "Nutella")).toBe(false);
  });

  it("rounds the way a logged meal does", async () => {
    const [saved] = await addFavourite({ ...bar, calories: 168.396167214, protein: 6.2085455589, carbs: 0.04, fat: 11 });
    expect(saved).toMatchObject({ calories: 168, protein: 6.2, carbs: 0, fat: 11 });
  });

  it("copes with a damaged list", async () => {
    stored.set("@favourite_foods", "{broken");
    expect(await loadFavourites()).toEqual([]);
    expect(await addFavourite(bar)).toHaveLength(1);
  });
});
