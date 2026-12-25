/** Logging food by hand: what is typed, and what it adds up to. Nothing here makes up a number. */
import { counted, roundTo } from "@/components/ds/format";
import { hasCalories, type Amount, type Food, type MealEntry, type NewMeal, type Unit } from "./diary";

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"];

export const UNITS: { key: Unit; label: string }[] = [
  { key: "portion", label: "Portions" },
  { key: "piece", label: "Pieces" },
  { key: "g", label: "g" },
  { key: "ml", label: "ml" },
];

export const isMeasured = (unit: Unit) => unit === "g" || unit === "ml";

/** "150 g", "1 portion", "2 pieces" */
export const amountText = ({ value, unit }: Amount) => (isMeasured(unit) ? `${value} ${unit}` : counted(value, unit));

/** What the numbers on a label are for: "100 g", "1 portion" */
export const oneOf = (unit: Unit): Amount => ({ value: isMeasured(unit) ? 100 : 1, unit });

export const capitalised = (word: string) => word.slice(0, 1).toUpperCase() + word.slice(1);

/** Null is unknown, which is not the same as 0. */
export type Nutrition = Record<"calories" | "protein" | "carbs" | "fat", number | null>;

export interface FoodDraft extends Nutrition {
  name: string;
  mealType: string;
  amount: number | null;
  unit: Unit;
  /** Whether the numbers are for all that was eaten, or for 100 g, 100 ml, one portion or one piece of it. */
  per: "all" | "one";
  /** The saved food the numbers came from. They follow the amount until someone types over them. */
  from?: Food & { amount: Amount };
}

const NOTHING: Nutrition = { calories: null, protein: null, carbs: null, fat: null };

export const emptyDraft = (mealType: string): FoodDraft => ({ ...NOTHING, name: "", mealType, amount: 1, unit: "portion", per: "all" });

const known = (value: number) => (value > 0 ? value : null);

const each = ({ calories, protein, carbs, fat }: Nutrition, change: (value: number, decimals: number) => number): Nutrition => {
  const changed = (value: number | null, decimals: number) => (value === null ? null : change(value, decimals));
  return { calories: changed(calories, 0), protein: changed(protein, 1), carbs: changed(carbs, 1), fat: changed(fat, 1) };
};

const numbersOf = (food: Food): Nutrition => ({
  calories: hasCalories(food) ? food.calories : null,
  protein: known(food.protein),
  carbs: known(food.carbs),
  fat: known(food.fat),
});

/** Fills everything in from a saved food. One without an amount counts as a portion. */
export function draftOf(food: Food, mealType: string): FoodDraft {
  const amount = food.amount ?? oneOf("portion");
  return { ...numbersOf(food), name: food.name, mealType, amount: amount.value, unit: amount.unit, per: "all", from: { ...food, amount } };
}

/** Works the numbers of a saved food out again, for the amount or for what they are now shown for. */
function followed(draft: FoodDraft): FoodDraft {
  const { from, per, amount, unit } = draft;
  const shownFor = per === "one" ? oneOf(unit).value : amount;
  if (!from || shownFor === null) return draft;
  return { ...draft, ...each(numbersOf(from), (value) => (value * shownFor) / from.amount.value) };
}

export const withAmount = (draft: FoodDraft, amount: number | null): FoodDraft => followed({ ...draft, amount });

/** Numbers that someone typed stay as they are: the label says 130, and only then do they see it says "per 100 g". */
export const withPer = (draft: FoodDraft, per: FoodDraft["per"]): FoodDraft => followed({ ...draft, per });

/** Going from portions to grams, the amount has to be entered again. */
export function withUnit(draft: FoodDraft, unit: Unit): FoodDraft {
  if (isMeasured(unit) === isMeasured(draft.unit)) return { ...draft, unit };
  return { ...draft, unit, amount: isMeasured(unit) ? null : 1, per: "all", from: undefined };
}

export const withNumbers = (draft: FoodDraft, numbers: Partial<Nutrition>): FoodDraft => ({ ...draft, ...numbers, from: undefined });

/** What was eaten in all, or null when the amount is needed to work that out. */
export function totalsOf(draft: FoodDraft): Nutrition | null {
  const share = draft.per === "all" ? 1 : draft.amount === null ? null : draft.amount / oneOf(draft.unit).value;
  return share === null ? null : each(draft, (value, decimals) => roundTo(value * share, decimals));
}

/** The meal to save, or null while there is nothing to save. A name is enough, and so are calories. */
export function mealOf(draft: FoodDraft): NewMeal | null {
  const totals = totalsOf(draft);
  const name = draft.name.trim();
  if (!totals || (!name && totals.calories === null)) return null;
  return {
    name: name || capitalised(draft.mealType),
    mealType: draft.mealType,
    ...(draft.amount === null ? null : { amount: { value: draft.amount, unit: draft.unit } }),
    calories: totals.calories ?? 0,
    protein: totals.protein ?? 0,
    carbs: totals.carbs ?? 0,
    fat: totals.fat ?? 0,
    ...(totals.calories === 0 ? { calorieFree: true } : null),
    ...(draft.from?.estimated ? { estimated: true } : null),
  };
}

/** For the account's copy, which has no place for the amount. */
export const nameWithAmount = ({ name, amount }: Food) => (amount ? `${name} (${amountText(amount)})` : name);

/**
 * Food to pick again instead of typing it: what was eaten at this meal first,
 * then the rest, the latest first. Food without calories would save no typing.
 */
export function foodsToRepeat(meals: MealEntry[], saved: Food[], { name, mealType }: Pick<FoodDraft, "name" | "mealType">, limit = 4): Food[] {
  const typed = name.trim().toLowerCase();
  const latest = [...meals].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));
  const inOrder: Food[] = [...latest.filter((meal) => meal.mealType === mealType), ...latest.filter((meal) => meal.mealType !== mealType), ...saved];
  const seen = new Set<string>();
  return inOrder
    .filter((food) => {
      const key = food.name.trim().toLowerCase();
      if (!hasCalories(food) || !key.includes(typed) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}

/** Reads a food that another page passed along. Null if it makes no sense. */
export function readFood(text: string | undefined): Food | null {
  let raw: Partial<Food> | null;
  try {
    raw = JSON.parse(text ?? "null");
  } catch {
    return null;
  }
  if (!raw || typeof raw.name !== "string") return null;
  const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0);
  const amount = raw.amount && UNITS.some(({ key }) => key === raw.amount?.unit) && number(raw.amount.value) > 0 ? raw.amount : undefined;
  return {
    name: raw.name,
    ...(amount && { amount }),
    calories: number(raw.calories),
    protein: number(raw.protein),
    carbs: number(raw.carbs),
    fat: number(raw.fat),
    ...(raw.calorieFree === true && { calorieFree: true }),
  };
}
