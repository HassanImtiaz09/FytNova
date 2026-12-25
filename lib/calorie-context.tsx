/**
 * Today's food for every screen: meals, totals, water and targets.
 * The diary itself lives in `lib/nutrition/diary.ts`.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useToday } from "@/hooks/use-today";
import { recordMealLogged } from "@/lib/feature-discovery";
import { localDateOf, shiftDate } from "@/lib/local-date";
import { diary, getHistoricalMeals, type MealEntry, type NewMeal } from "@/lib/nutrition/diary";
import { NO_DETAILS, type BodyDetails, type FoodTarget, type Macros } from "@/lib/nutrition/food-target";

export { getHistoricalMeals, type MealEntry } from "@/lib/nutrition/diary";

interface CalorieState {
  meals: MealEntry[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  calorieGoal: number;
  /** False until the person asks for a target. `calorieGoal` is then only a stand-in, so do not show it as theirs. */
  hasTarget: boolean;
  caloriesRemaining: number;
  macroTargets: Macros;
  waterMl: number;
  addMeal: (meal: NewMeal) => Promise<MealEntry>;
  /** Saves a change to a meal, or puts back one that was removed. */
  saveMeal: (meal: MealEntry) => Promise<void>;
  removeMeal: (id: string) => Promise<void>;
  /** The meal removed last, while it can still be put back. */
  removedMeal: MealEntry | null;
  addWater: (ml: number) => Promise<void>;
  /** Null removes the target. */
  saveTarget: (target: FoodTarget | null) => Promise<void>;
  refreshFromStorage: () => Promise<void>;
}

const CalorieContext = createContext<CalorieState | null>(null);

const GOAL_KEY = "@peakpulse_calorie_goal";
const MACRO_TARGETS_KEY = "@user_macro_targets";
const TARGET_KEY = "@nutrition/v1/target";
const NO_MACROS: Macros = { protein: 0, carbs: 0, fat: 0 };
/** Used by meal suggestions when the person has no target of their own. */
const TYPICAL_DAY = 2000;
const FAVOURITES_KEY = "@peakpulse_meal_favourites";
const ARCHIVE_DAYS = 7; // Auto-archive non-favourited photos after 7 days

export interface FavouriteMeal {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  mealType: string;
  photoUri?: string;
  savedAt: string; // ISO string
}

/** The saved target, or the details given to an earlier version, to start the form from. */
export async function loadTarget(): Promise<{ target: FoodTarget | null; details: BodyDetails | null }> {
  const read = async (key: string) => {
    try {
      return JSON.parse((await AsyncStorage.getItem(key)) ?? "null");
    } catch {
      return null;
    }
  };
  const target: FoodTarget | null = await read(TARGET_KEY);
  if (target) return { target, details: target.details };
  const earlier = (await read("@peakpulse_tdee_breakdown"))?.inputs;
  if (!earlier) return { target: null, details: null };
  const { weightKg, heightCm, age, gender, activityKey } = earlier;
  return { target: null, details: { ...NO_DETAILS, weightKg, heightCm, age, sex: gender, activity: activityKey ?? NO_DETAILS.activity } };
}

/** Load all favourited meals from storage */
export async function getFavouriteMeals(): Promise<FavouriteMeal[]> {
  try {
    const raw = await AsyncStorage.getItem(FAVOURITES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

/** Add a meal to favourites */
export async function addFavouriteMeal(meal: Omit<FavouriteMeal, "id" | "savedAt">): Promise<FavouriteMeal> {
  const favs = await getFavouriteMeals();
  const entry: FavouriteMeal = {
    ...meal,
    id: `fav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
  };
  favs.push(entry);
  await AsyncStorage.setItem(FAVOURITES_KEY, JSON.stringify(favs));
  return entry;
}

/** Remove a meal from favourites */
export async function removeFavouriteMeal(id: string): Promise<void> {
  const favs = await getFavouriteMeals();
  const updated = favs.filter(f => f.id !== id);
  await AsyncStorage.setItem(FAVOURITES_KEY, JSON.stringify(updated));
}

/** Check if a meal entry is favourited (by matching name + mealType) */
export async function isMealFavourited(name: string, mealType: string): Promise<boolean> {
  const favs = await getFavouriteMeals();
  return favs.some(f => f.name.toLowerCase() === name.toLowerCase() && f.mealType === mealType);
}

/** Search favourites by partial name match */
export async function searchFavouriteMeals(query: string): Promise<FavouriteMeal[]> {
  if (!query || query.length < 2) return [];
  const favs = await getFavouriteMeals();
  const q = query.toLowerCase();
  return favs.filter(f => f.name.toLowerCase().includes(q));
}

export function CalorieProvider({ children }: { children: React.ReactNode }) {
  const today = localDateOf(useToday());
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [waterMl, setWaterMl] = useState(0);
  const [goal, setGoal] = useState<number | null>(null);
  const [macroTargets, setMacroTargets] = useState<Macros>(NO_MACROS);
  const [removed, setRemoved] = useState<{ meal: MealEntry | null; day: string } | null>(null);
  const removedMeal = removed?.day === today ? removed.meal : null;

  const readDiary = useCallback(async () => {
    const [saved, water] = await Promise.all([diary.meals(today), diary.water(today)]);
    setMeals(saved);
    setWaterMl(water);
  }, [today]);

  const refreshFromStorage = useCallback(async () => {
    try {
      await readDiary();
      const [savedGoal, macros] = await Promise.all([AsyncStorage.getItem(GOAL_KEY), AsyncStorage.getItem(MACRO_TARGETS_KEY)]);
      setGoal(savedGoal ? parseInt(savedGoal, 10) || null : null);
      setMacroTargets(macros ? JSON.parse(macros) : NO_MACROS);
    } catch {} // Keep showing what was read last.
  }, [readDiary]);

  useEffect(() => {
    refreshFromStorage();
    return diary.subscribe(() => {
      readDiary().catch(() => {});
    });
  }, [refreshFromStorage, readDiary]);

  const addMeal = useCallback(async (meal: NewMeal) => {
    const entry = await diary.add(meal);
    setRemoved(null);
    recordMealLogged().catch(() => {});
    return entry;
  }, []);

  const saveMeal = useCallback(async (meal: MealEntry) => {
    await diary.put(meal);
    setRemoved(null);
  }, []);

  const removeMeal = useCallback(async (id: string) => {
    setRemoved({ meal: await diary.remove(id), day: today });
  }, [today]);

  const addWater = useCallback(async (ml: number) => {
    await diary.addWater(ml);
  }, []);

  const saveTarget = useCallback(async (target: FoodTarget | null) => {
    if (target) {
      const { calories, protein, carbs, fat } = target;
      await AsyncStorage.multiSet([
        [TARGET_KEY, JSON.stringify(target)],
        [GOAL_KEY, String(calories)],
        [MACRO_TARGETS_KEY, JSON.stringify({ protein, carbs, fat })],
      ]);
    } else {
      await AsyncStorage.multiRemove([TARGET_KEY, GOAL_KEY, MACRO_TARGETS_KEY]);
    }
    setGoal(target?.calories ?? null);
    setMacroTargets(target ?? NO_MACROS);
  }, []);

  const value = useMemo<CalorieState>(() => {
    const total = (pick: (meal: MealEntry) => number) => meals.reduce((sum, meal) => sum + (pick(meal) || 0), 0);
    const totalCalories = total((m) => m.calories);
    const calorieGoal = goal ?? TYPICAL_DAY;
    return {
      meals,
      totalCalories,
      totalProtein: total((m) => m.protein),
      totalCarbs: total((m) => m.carbs),
      totalFat: total((m) => m.fat),
      calorieGoal,
      hasTarget: goal !== null,
      caloriesRemaining: Math.max(0, calorieGoal - totalCalories),
      macroTargets,
      waterMl,
      addMeal,
      saveMeal,
      removeMeal,
      removedMeal,
      addWater,
      saveTarget,
      refreshFromStorage,
    };
  }, [meals, waterMl, goal, macroTargets, removedMeal, addMeal, saveMeal, removeMeal, addWater, saveTarget, refreshFromStorage]);

  return <CalorieContext.Provider value={value}>{children}</CalorieContext.Provider>;
}

export function useCalories(): CalorieState {
  const state = useContext(CalorieContext);
  if (!state) throw new Error("useCalories must be used inside CalorieProvider");
  return state;
}

/**
 * Get all meal entries that have a photoUri, across the last N days.
 * Returns entries sorted by loggedAt descending (newest first).
 * If archiveOld is true, entries older than ARCHIVE_DAYS are excluded
 * unless they are in the favourites list.
 */
export async function getMealPhotos(
  days: number,
  options?: { archiveOld?: boolean },
): Promise<(MealEntry & { date: string; isArchived: boolean; isFavourited: boolean })[]> {
  const history = await getHistoricalMeals(days);
  const favs = await getFavouriteMeals();
  const favNameSet = new Set(favs.map(f => `${f.name.toLowerCase()}|${f.mealType}`));

  const archiveCutoff = new Date();
  archiveCutoff.setDate(archiveCutoff.getDate() - ARCHIVE_DAYS);

  const photos: (MealEntry & { date: string; isArchived: boolean; isFavourited: boolean })[] = [];
  for (const [date, meals] of Object.entries(history)) {
    for (const m of meals) {
      if (m.photoUri) {
        const logDate = new Date(m.loggedAt);
        const isFav = favNameSet.has(`${m.name.toLowerCase()}|${m.mealType}`);
        const isOld = logDate < archiveCutoff;
        const isArchived = isOld && !isFav;

        // If archiveOld is true, skip archived entries
        if (options?.archiveOld && isArchived) continue;

        photos.push({ ...m, date, isArchived, isFavourited: isFav });
      }
    }
  }
  photos.sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());
  return photos;
}

/** Forgets photos older than a week unless the meal is a favourite. The meals stay. */
export async function purgeArchivedMealPhotos(): Promise<number> {
  const favourites = new Set((await getFavouriteMeals()).map((f) => `${f.name.toLowerCase()}|${f.mealType}`));
  const today = localDateOf(new Date());
  return diary.forgetPhotos(shiftDate(today, -60), shiftDate(today, -ARCHIVE_DAYS), (meal) =>
    favourites.has(`${meal.name.toLowerCase()}|${meal.mealType}`),
  );
}
