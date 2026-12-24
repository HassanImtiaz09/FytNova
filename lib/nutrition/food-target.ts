/**
 * A daily calorie estimate, with the steps behind it: the Mifflin-St Jeor
 * formula for energy at rest, times how active the person is, plus or minus a
 * little for their goal. It is a starting point that the person can change.
 */
export const ACTIVITIES = [
  { key: "sedentary", label: "Mostly sitting", detail: "Little or no exercise", factor: 1.2 },
  { key: "light", label: "Lightly active", detail: "Exercise 1 to 3 days a week", factor: 1.375 },
  { key: "moderate", label: "Active", detail: "Exercise 3 to 5 days a week", factor: 1.55 },
  { key: "very_active", label: "Very active", detail: "Exercise 6 or 7 days a week", factor: 1.725 },
  { key: "extra", label: "Physical job", detail: "Or training twice a day", factor: 1.9 },
] as const;

export type Activity = (typeof ACTIVITIES)[number]["key"];
export type Sex = "female" | "male";

export interface BodyDetails {
  weightKg: number | null;
  heightCm: number | null;
  age: number | null;
  /** The formula has two versions. */
  sex: Sex | null;
  activity: Activity;
}

export interface Macros {
  protein: number;
  carbs: number;
  fat: number;
}

export interface FoodTarget extends Macros {
  calories: number;
  atRest: number;
  withActivity: number;
  /** What the goal changes: -0.2 is a fifth less. */
  change: number;
  /** The goal asks for less food, but the person's weight is already low. */
  heldSteady: boolean;
  goal: string;
  details: BodyDetails;
}

export const NO_DETAILS: BodyDetails = { weightKg: null, heightCm: null, age: null, sex: null, activity: "light" };

/** No target goes below this, whatever the sums say. */
export const LOWEST_TARGET: Record<Sex, number> = { female: 1200, male: 1500 };

const CHANGE_FOR: Record<string, number> = { lose_fat: -0.2, build_muscle: 0.15 };
const PROTEIN_PER_KG: Record<string, number> = { lose_fat: 2.2, build_muscle: 2, athletic: 1.8 };
/** The formula was made for adults, and so is FytNova. */
export const ADULT_AGE = 18;
/** Below this body-mass index we never suggest eating less. */
const LOW_BMI = 18.5;

export function macrosFor(calories: number, weightKg: number, goal: string): Macros {
  const protein = Math.round(Math.min((PROTEIN_PER_KG[goal] ?? 1.6) * weightKg, (calories * 0.35) / 4));
  const fat = Math.round((calories * (goal in PROTEIN_PER_KG ? 0.25 : 0.3)) / 9);
  return { protein, fat, carbs: Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4)) };
}

/** Null until every detail is there, and for anyone under 18. */
export function estimateTarget(details: BodyDetails, goal: string): FoodTarget | null {
  const { weightKg, heightCm, age, sex, activity } = details;
  if (!weightKg || !heightCm || !age || !sex || age < ADULT_AGE) return null;
  const atRest = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
  const withActivity = atRest * (ACTIVITIES.find((a) => a.key === activity)?.factor ?? 1.375);
  const wanted = CHANGE_FOR[goal] ?? 0;
  const heldSteady = wanted < 0 && weightKg / (heightCm / 100) ** 2 < LOW_BMI;
  const change = heldSteady ? 0 : wanted;
  const calories = Math.max(LOWEST_TARGET[sex], Math.round((withActivity * (1 + change)) / 50) * 50);
  return {
    calories,
    ...macrosFor(calories, weightKg, goal),
    atRest: Math.round(atRest),
    withActivity: Math.round(withActivity),
    change,
    heldSteady,
    goal,
    details,
  };
}

/** What an AI request says about the daily target: nothing as long as the person has none. */
export function targetForAi({ hasTarget, calorieGoal, macroTargets }: { hasTarget: boolean; calorieGoal: number; macroTargets: Macros }) {
  const { protein, carbs, fat } = macroTargets;
  return hasTarget ? { calorieGoal, proteinGoal: protein, carbsGoal: carbs, fatGoal: fat } : {};
}

/** The same target with a number of the person's own. */
export function withCalories(target: FoodTarget, calories: number): FoodTarget {
  return { ...target, calories, ...macrosFor(calories, target.details.weightKg ?? 0, target.goal) };
}
