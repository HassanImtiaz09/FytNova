/**
 * The food and water diary on this phone.
 *
 * Every change reads the latest saved day, changes that and saves it, one at a
 * time. Screens never save the copy they happen to be showing: that is how a
 * barcode scan used to wipe the day's other meals.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { localDateOf, shiftDate } from "@/lib/local-date";

export type Unit = "portion" | "piece" | "g" | "ml";

export interface Amount {
  value: number;
  unit: Unit;
}

/** Something to eat, with the numbers for that amount of it. */
export interface Food {
  name: string;
  /** Missing in meals from earlier versions. */
  amount?: Amount;
  /** 0 when nobody entered any, so that a day still adds up. Ask `hasCalories` before showing it. */
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Really 0 calories, such as water. */
  calorieFree?: boolean;
  /** Worked out from a photo, not read from a label. */
  estimated?: boolean;
}

export interface MealEntry extends Food {
  id: string;
  mealType: string;
  photoUri?: string;
  /** ISO time. */
  loggedAt: string;
}

export type NewMeal = Omit<MealEntry, "id" | "loggedAt">;

export const hasCalories = (food: Pick<Food, "calories" | "calorieFree">) => food.calories > 0 || !!food.calorieFree;

type Storage = Pick<typeof AsyncStorage, "getItem" | "setItem">;

const mealsKey = (date: string) => `@peakpulse_today_meals_${date}`;
const waterKey = (date: string) => `@water_intake_${date}`;

/** Earlier versions named days by UTC, so a day's meals can sit under the day before or after. */
const keysAround = (date: string) => [shiftDate(date, -1), date, shiftDate(date, 1)];

/** Fills in what an AI or an earlier version left out, so that a day still adds up. */
const whole = (meal: MealEntry): MealEntry => ({
  ...meal,
  calories: Number(meal.calories) || 0,
  protein: Number(meal.protein) || 0,
  carbs: Number(meal.carbs) || 0,
  fat: Number(meal.fat) || 0,
  loggedAt: String(meal.loggedAt ?? ""),
});

/** Which day a meal belongs to. One without a usable time belongs to the day it was saved under. */
function dayOf(meal: MealEntry, savedUnder: string): string {
  const time = new Date(meal.loggedAt);
  return Number.isNaN(time.getTime()) ? savedUnder : localDateOf(time);
}

export class Diary {
  private queue: Promise<unknown> = Promise.resolve();
  private listeners = new Set<() => void>();

  constructor(
    private readonly storage: Storage = AsyncStorage,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /** Calls back after every change. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  async meals(date: string): Promise<MealEntry[]> {
    return (await this.mealsByDay([date]))[date];
  }

  /** Meals for each of the days asked for, oldest first within a day. */
  async mealsByDay(dates: string[]): Promise<Record<string, MealEntry[]>> {
    const result: Record<string, MealEntry[]> = Object.fromEntries(dates.map((date) => [date, []]));
    const seen = new Set<string>();
    for (const key of [...new Set(dates.flatMap(keysAround))].sort()) {
      for (const meal of await this.read(key)) {
        const day = dayOf(meal, key);
        if (!result[day] || seen.has(meal.id)) continue;
        seen.add(meal.id);
        result[day].push(meal);
      }
    }
    for (const day of Object.values(result)) day.sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
    return result;
  }

  add(meal: NewMeal): Promise<MealEntry> {
    const now = this.clock();
    const id = `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`;
    return this.put({ ...meal, id, loggedAt: now.toISOString() });
  }

  /** Puts a meal in the diary as it is, instead of any earlier version of it. */
  put(entry: MealEntry): Promise<MealEntry> {
    return this.change(async () => {
      const day = dayOf(entry, localDateOf(this.clock()));
      for (const key of keysAround(day)) {
        const saved = await this.read(key);
        const others = saved.filter((meal) => meal.id !== entry.id);
        if (key === day) await this.write(key, [...others, entry]);
        else if (others.length < saved.length) await this.write(key, others);
      }
      return entry;
    });
  }

  /** Takes a meal out of a day and returns it, so the removal can be undone. */
  remove(id: string, date = localDateOf(this.clock())): Promise<MealEntry | null> {
    return this.change(async () => {
      let removed: MealEntry | null = null;
      for (const key of keysAround(date)) {
        const saved = await this.read(key);
        const found = saved.find((meal) => meal.id === id);
        if (!found) continue;
        await this.write(key, saved.filter((meal) => meal.id !== id));
        removed = found;
      }
      return removed;
    });
  }

  /** Forgets photos of older meals. The meals themselves stay. */
  forgetPhotos(from: string, to: string, keep: (meal: MealEntry) => boolean): Promise<number> {
    return this.change(async () => {
      let forgotten = 0;
      for (let key = from; key <= to; key = shiftDate(key, 1)) {
        const saved = await this.read(key);
        const next = saved.map((meal) => (meal.photoUri && !keep(meal) ? { ...meal, photoUri: undefined } : meal));
        const changed = next.filter((meal, i) => meal !== saved[i]).length;
        if (changed > 0) await this.write(key, next);
        forgotten += changed;
      }
      return forgotten;
    });
  }

  async water(date: string): Promise<number> {
    const ml = Number(await this.storage.getItem(waterKey(date)));
    return Number.isFinite(ml) && ml > 0 ? ml : 0;
  }

  /** Adds (or with a negative amount, takes back) water and returns the day's total. */
  addWater(ml: number, date = localDateOf(this.clock())): Promise<number> {
    return this.change(async () => {
      const total = Math.max(0, (await this.water(date)) + ml);
      await this.storage.setItem(waterKey(date), JSON.stringify(total));
      return total;
    });
  }

  private change<T>(job: () => Promise<T>): Promise<T> {
    const result = this.queue.then(job);
    this.queue = result.then(
      () => this.listeners.forEach((listener) => listener()),
      () => {},
    );
    return result;
  }

  /** A failed read throws rather than looking like an empty day, so nothing is saved over it. */
  private async read(date: string): Promise<MealEntry[]> {
    const raw = await this.storage.getItem(mealsKey(date));
    if (!raw) return [];
    try {
      const list: unknown = JSON.parse(raw);
      if (Array.isArray(list)) return list.filter((meal) => meal && typeof meal === "object" && typeof meal.id === "string").map(whole);
    } catch {}
    // Unreadable. Keep a copy, so writing a new day does not destroy it.
    await this.storage.setItem(`${mealsKey(date)}_unreadable`, raw);
    return [];
  }

  private write(date: string, meals: MealEntry[]): Promise<void> {
    return this.storage.setItem(mealsKey(date), JSON.stringify(meals));
  }
}

export const diary = new Diary();

/** Meals of the last few days, today included, by local date. */
export function getHistoricalMeals(days: number): Promise<Record<string, MealEntry[]>> {
  const today = localDateOf(new Date());
  return diary.mealsByDay(Array.from({ length: days }, (_, i) => shiftDate(today, -i)));
}
