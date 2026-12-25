/** Food someone saved, to log again without typing it. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Food } from "./diary";

const KEY = "@favourite_foods";

export interface FavouriteFood extends Food {
  id: string;
  mealType: string;
  source: "manual" | "barcode" | "ai";
  barcode?: string;
  addedAt: number;
  logCount: number;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

async function read(): Promise<FavouriteFood[]> {
  const raw = await AsyncStorage.getItem(KEY);
  try {
    const list: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(list) ? list.filter((food) => typeof food?.name === "string") : [];
  } catch {
    return [];
  }
}

export const loadFavourites = (): Promise<FavouriteFood[]> => read().catch(() => []);

export const isFavourite = (favourites: FavouriteFood[], name: string) => favourites.some((food) => sameName(food.name, name));

/** Returns the list with the food in it. One that was there already stays as it was. */
export async function addFavourite(food: Food & Pick<FavouriteFood, "mealType" | "source" | "barcode">): Promise<FavouriteFood[]> {
  const saved = await read();
  if (isFavourite(saved, food.name)) return saved;
  const id = `fav_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const next = [{ ...food, id, addedAt: Date.now(), logCount: 0 }, ...saved];
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}
