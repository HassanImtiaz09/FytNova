/** Finds food by its barcode in Open Food Facts, a free public database, and remembers what was scanned. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { roundTo } from "@/components/ds/format";
import type { Amount, Food } from "./diary";

const DATABASE = "https://world.openfoodfacts.org/api/v2/product";
const FIELDS = "product_name,product_name_en,brands,product_quantity_unit,serving_quantity,serving_quantity_unit,nutriments";
const LONGEST_WAIT_MS = 15_000;
const KJ_PER_KCAL = 4.184;

export interface Product {
  barcode: string;
  food: Food & { amount: Amount };
}

type Fields = Record<string, unknown>;

const textIn = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const numberIn = (value: unknown): number | undefined => {
  const number = typeof value === "string" ? parseFloat(value) : value;
  return typeof number === "number" && Number.isFinite(number) && number >= 0 ? number : undefined;
};

/**
 * Reads what the database says about a product, or null if it does not know it.
 * Its numbers are for 100 g or 100 ml. They are worked out for one serving when
 * the size of a serving is known. A pack of 400 g is not a serving.
 */
export function readProduct(barcode: string, answer: unknown): Product | null {
  const { status, product } = (answer ?? {}) as { status?: unknown; product?: Fields };
  if (status !== 1 || !product) return null;

  const values = (product.nutriments ?? {}) as Fields;
  const numbersPer = (basis: "100g" | "serving") => {
    const kilojoules = numberIn(values[`energy_${basis}`]);
    return {
      calories: numberIn(values[`energy-kcal_${basis}`]) ?? (kilojoules === undefined ? undefined : kilojoules / KJ_PER_KCAL),
      protein: numberIn(values[`proteins_${basis}`]) ?? 0,
      carbs: numberIn(values[`carbohydrates_${basis}`]) ?? 0,
      fat: numberIn(values[`fat_${basis}`]) ?? 0,
    };
  };

  const serving = roundTo(numberIn(product.serving_quantity) ?? 0, 1) || undefined;
  const unit = (serving ? product.serving_quantity_unit : product.product_quantity_unit) === "ml" ? "ml" : "g";
  const hundred = numbersPer("100g");
  const portion = numbersPer("serving");
  const onlyPerPortion = hundred.calories === undefined && portion.calories !== undefined;
  const amount: Amount = onlyPerPortion ? { value: 1, unit: "portion" } : { value: serving ?? 100, unit };
  const { calories, protein, carbs, fat } = onlyPerPortion ? portion : hundred;
  const share = onlyPerPortion ? 1 : amount.value / 100;

  const name = textIn(product.product_name) || textIn(product.product_name_en) || "Unnamed product";
  const brand = textIn(product.brands).split(",")[0].trim();
  return {
    barcode,
    food: {
      name: !brand || name.toLowerCase().includes(brand.toLowerCase()) ? name : `${name} (${brand})`,
      amount,
      calories: (calories ?? 0) * share,
      protein: protein * share,
      carbs: carbs * share,
      fat: fat * share,
      // 0 calories next to 12 g of fat is a gap in the database, not a fact.
      ...(calories === 0 && protein + carbs + fat === 0 && { calorieFree: true }),
    },
  };
}

/** "unknown" is a product the database does not have. "failed" is no answer, as in flight mode. */
export async function findProduct(barcode: string): Promise<Product | "unknown" | "failed"> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LONGEST_WAIT_MS);
  try {
    const response = await fetch(`${DATABASE}/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`, {
      headers: { "User-Agent": "FytNovaAI/1.0 (contact@peakpulse.app)" },
      signal: controller.signal,
    });
    return readProduct(barcode, await response.json()) ?? "unknown";
  } catch {
    return "failed";
  } finally {
    clearTimeout(timer);
  }
}

const HISTORY_KEY = "@barcode_scan_history";
const MAX_HISTORY = 50;

export interface Scan {
  barcode: string;
  scannedAt: number;
  /** Missing in scans from earlier versions. Their numbers could be for 100 g under the size of the whole pack. */
  food?: Product["food"];
  /** Only in scans from earlier versions. */
  name?: string;
}

/** Earlier versions also kept what was typed in by hand. Those numbers are for what was eaten, so they can be used again. */
function readScan(scan: Scan & Partial<Food> & { servingSize?: string; brand?: string; imageUrl?: string | null }): Scan {
  const { barcode, scannedAt, name } = scan;
  const typedByHand = scan.servingSize === "1 serving" && !scan.brand && !scan.imageUrl;
  if (scan.food || !name || !typedByHand) return scan;
  const [calories, protein, carbs, fat] = [scan.calories, scan.protein, scan.carbs, scan.fat].map((value) => numberIn(value) ?? 0);
  return { barcode, scannedAt, food: { name, amount: { value: 1, unit: "portion" }, calories, protein, carbs, fat } };
}

export async function loadScans(): Promise<Scan[]> {
  try {
    const list: unknown = JSON.parse((await AsyncStorage.getItem(HISTORY_KEY)) ?? "[]");
    return Array.isArray(list) ? list.filter((scan) => typeof scan?.barcode === "string").map(readScan) : [];
  } catch {
    return [];
  }
}

const saveScans = async (scans: Scan[]) => {
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(scans));
  return scans;
};

/** The latest scan first, and each product once. */
export async function rememberScan({ barcode, food }: Product): Promise<Scan[]> {
  const others = (await loadScans()).filter((scan) => scan.barcode !== barcode);
  return saveScans([{ barcode, food, scannedAt: Date.now() }, ...others].slice(0, MAX_HISTORY));
}

export const forgetScan = async (barcode: string): Promise<Scan[]> => saveScans((await loadScans()).filter((scan) => scan.barcode !== barcode));

export const forgetAllScans = (): Promise<Scan[]> => saveScans([]);
