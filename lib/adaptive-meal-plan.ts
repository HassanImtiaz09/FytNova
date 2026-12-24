/**
 * Notices patterns in the last week of logged meals and offers ideas.
 *
 * It never changes a calorie target, never suggests eating less to make up for
 * a bigger day, and says nothing about days without logs. Logged food is only
 * ever an estimate, and not logging is fine.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { MealEntry } from "@/lib/calorie-context";
import { localDateOf } from "@/lib/local-date";

// ── Types ────────────────────────────────────────────────────────────────

export type InsightSeverity = "info" | "warning" | "success";

export interface MealInsight {
  id: string;
  type:
    | "under_eating"
    | "over_eating"
    | "low_protein"
    | "on_track";
  severity: InsightSeverity;
  title: string;
  message: string;
  suggestion: string;
  /** Number of days that triggered this insight */
  triggerDays: number;
}

export interface DaySummary {
  date: string;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  mealCount: number;
}

export interface AdaptiveAnalysis {
  /** All insights found, sorted by severity (warning > info > success) */
  insights: MealInsight[];
  /** Per-day summaries for the analysis window */
  daySummaries: DaySummary[];
  /** Average daily intake over the window */
  averageDailyCalories: number;
  /** Average daily protein over the window */
  averageDailyProtein: number;
  /** Days with logged meals / total days */
  loggingConsistency: number;
}

// ── Constants ────────────────────────────────────────────────────────────

export const ANALYSIS_WINDOW_DAYS = 7;
export const UNDER_EATING_THRESHOLD = 0.80; // below 80% of target
export const OVER_EATING_THRESHOLD = 1.20;  // above 120% of target
export const LOW_PROTEIN_THRESHOLD = 0.70;  // below 70% of protein target
export const MIN_TRIGGER_DAYS = 3;          // need 3+ days to trigger
export const DISMISS_STORAGE_KEY = "@peakpulse_meal_insight_dismissed";

// ── Severity ordering ────────────────────────────────────────────────────

const SEVERITY_ORDER: Record<InsightSeverity, number> = {
  warning: 0,
  info: 1,
  success: 2,
};

// ── Helpers ──────────────────────────────────────────────────────────────

/**
 * Build per-day summaries from historical meal data.
 */
export function buildDaySummaries(
  historicalMeals: Record<string, MealEntry[]>,
): DaySummary[] {
  const summaries: DaySummary[] = [];

  for (const [date, meals] of Object.entries(historicalMeals)) {
    summaries.push({
      date,
      totalCalories: meals.reduce((s, m) => s + (m.calories || 0), 0),
      totalProtein: meals.reduce((s, m) => s + (m.protein || 0), 0),
      totalCarbs: meals.reduce((s, m) => s + (m.carbs || 0), 0),
      totalFat: meals.reduce((s, m) => s + (m.fat || 0), 0),
      mealCount: meals.length,
    });
  }

  // Sort by date ascending
  summaries.sort((a, b) => a.date.localeCompare(b.date));
  return summaries;
}

/**
 * Analyse meal logging patterns and produce insights.
 */
export function analyseMealPatterns(
  daySummaries: DaySummary[],
  calorieGoal: number,
  proteinTarget: number,
): AdaptiveAnalysis {
  const insights: MealInsight[] = [];

  if (daySummaries.length === 0 || calorieGoal <= 0) {
    return {
      insights: [],
      daySummaries,
      averageDailyCalories: 0,
      averageDailyProtein: 0,
      loggingConsistency: 0,
    };
  }

  // Only consider days that are not today (today is still in progress)
  const today = localDateOf(new Date());
  const pastDays = daySummaries.filter((d) => d.date < today);

  if (pastDays.length === 0) {
    return {
      insights: [],
      daySummaries,
      averageDailyCalories: 0,
      averageDailyProtein: 0,
      loggingConsistency: 0,
    };
  }

  // Calculate averages
  const daysWithMeals = pastDays.filter((d) => d.mealCount > 0);
  const totalCals = daysWithMeals.reduce((s, d) => s + d.totalCalories, 0);
  const totalProt = daysWithMeals.reduce((s, d) => s + d.totalProtein, 0);
  const avgCalories = daysWithMeals.length > 0 ? Math.round(totalCals / daysWithMeals.length) : 0;
  const avgProtein = daysWithMeals.length > 0 ? Math.round(totalProt / daysWithMeals.length) : 0;
  const loggingConsistency = pastDays.length > 0 ? daysWithMeals.length / pastDays.length : 0;

  // 1. Under-eating detection
  const underEatingDays = daysWithMeals.filter(
    (d) => d.totalCalories < calorieGoal * UNDER_EATING_THRESHOLD,
  );
  if (underEatingDays.length >= MIN_TRIGGER_DAYS) {
    insights.push({
      id: "under_eating",
      type: "under_eating",
      severity: "info",
      title: "Lighter days than planned",
      message: `On ${underEatingDays.length} of the last ${daysWithMeals.length} logged days, the meals logged came to less than your plan.`,
      suggestion: "Not everything gets logged, and that's fine. If you're often short on time, these quick ideas may help.",
      triggerDays: underEatingDays.length,
    });
  }

  // 2. Over-eating detection
  const overEatingDays = daysWithMeals.filter(
    (d) => d.totalCalories > calorieGoal * OVER_EATING_THRESHOLD,
  );
  if (overEatingDays.length >= MIN_TRIGGER_DAYS) {
    insights.push({
      id: "over_eating",
      type: "over_eating",
      severity: "info",
      title: "Bigger days than planned",
      message: `On ${overEatingDays.length} of the last ${daysWithMeals.length} logged days, the meals logged came to more than your plan.`,
      suggestion: "Nothing to make up for. Your target is an estimate, and you can change it in Settings if it doesn't fit.",
      triggerDays: overEatingDays.length,
    });
  }

  // 3. Low protein detection
  if (proteinTarget > 0) {
    const lowProteinDays = daysWithMeals.filter(
      (d) => d.totalProtein < proteinTarget * LOW_PROTEIN_THRESHOLD,
    );
    if (lowProteinDays.length >= MIN_TRIGGER_DAYS) {
      insights.push({
        id: "low_protein",
        type: "low_protein",
        severity: "info",
        title: "Less protein than planned",
        message: `On ${lowProteinDays.length} of the last ${daysWithMeals.length} logged days, protein came to less than your plan.`,
        suggestion: "If you want more, try adding eggs, beans, tofu, fish, chicken or yogurt to a meal you already have.",
        triggerDays: lowProteinDays.length,
      });
    }
  }

  // 4. Close to plan
  if (insights.length === 0) {
    const onTrackDays = daysWithMeals.filter(
      (d) =>
        d.totalCalories >= calorieGoal * UNDER_EATING_THRESHOLD &&
        d.totalCalories <= calorieGoal * OVER_EATING_THRESHOLD,
    );
    if (onTrackDays.length >= MIN_TRIGGER_DAYS) {
      insights.push({
        id: "on_track",
        type: "on_track",
        severity: "success",
        title: "Close to your plan",
        message: `${onTrackDays.length} of the last ${daysWithMeals.length} logged days were near your target.`,
        suggestion: "Your plan seems to fit. No changes needed.",
        triggerDays: onTrackDays.length,
      });
    }
  }

  // Sort by severity
  insights.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  return {
    insights,
    daySummaries,
    averageDailyCalories: avgCalories,
    averageDailyProtein: avgProtein,
    loggingConsistency,
  };
}

// ── Simpler meal suggestions ─────────────────────────────────────────────

export interface SimpleMealSuggestion {
  name: string;
  calories: number;
  protein: number;
  prepTime: string;
  icon: string;
}

/** Quick things to eat for someone who is short on time. */
export function getSimpleMealSuggestions(
  calorieGap: number,
  dietaryPref?: string,
): SimpleMealSuggestion[] {
  const base: SimpleMealSuggestion[] = [
    { name: "Protein Smoothie", calories: 350, protein: 30, prepTime: "3 min", icon: "local-cafe" },
    { name: "Nut Butter Toast", calories: 280, protein: 12, prepTime: "2 min", icon: "breakfast-dining" },
    { name: "Greek Yogurt + Granola", calories: 300, protein: 20, prepTime: "1 min", icon: "icecream" },
    { name: "Trail Mix (50g)", calories: 260, protein: 8, prepTime: "0 min", icon: "spa" },
    { name: "Banana + Peanut Butter", calories: 290, protein: 10, prepTime: "1 min", icon: "nutrition" },
    { name: "Overnight Oats", calories: 380, protein: 15, prepTime: "5 min (night before)", icon: "dark-mode" },
  ];

  const veganOptions: SimpleMealSuggestion[] = [
    { name: "Avocado Toast + Seeds", calories: 320, protein: 10, prepTime: "3 min", icon: "eco" },
    { name: "Hummus + Veggie Wrap", calories: 340, protein: 14, prepTime: "4 min", icon: "lunch-dining" },
  ];

  const highProtein: SimpleMealSuggestion[] = [
    { name: "Cottage Cheese + Fruit", calories: 220, protein: 24, prepTime: "1 min", icon: "restaurant" },
    { name: "Hard-Boiled Eggs (3)", calories: 210, protein: 18, prepTime: "0 min (pre-made)", icon: "egg" },
  ];

  let suggestions = [...base];
  if (dietaryPref === "vegan" || dietaryPref === "vegetarian") {
    suggestions = [...suggestions, ...veganOptions];
  } else {
    suggestions = [...suggestions, ...highProtein];
  }

  // Sort by how well they fill the gap
  suggestions.sort((a, b) => {
    const aDiff = Math.abs(a.calories - calorieGap / 2);
    const bDiff = Math.abs(b.calories - calorieGap / 2);
    return aDiff - bDiff;
  });

  return suggestions.slice(0, 4);
}

// ── Dismiss persistence ──────────────────────────────────────────────────

/**
 * Get the current week ID for dismiss tracking.
 */
export function getWeekId(): string {
  const now = new Date();
  const year = now.getFullYear();
  const startOfYear = new Date(year, 0, 1);
  const daysSinceStart = Math.floor((now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
  const weekNum = Math.ceil((daysSinceStart + startOfYear.getDay() + 1) / 7);
  return `${year}-W${weekNum}`;
}

/**
 * Check if a specific insight has been dismissed this week.
 */
export async function isInsightDismissed(insightId: string): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (data.weekId !== getWeekId()) return false;
    return (data.dismissed ?? []).includes(insightId);
  } catch {
    return false;
  }
}

/**
 * Dismiss an insight for the current week.
 */
export async function dismissInsight(insightId: string): Promise<void> {
  try {
    const weekId = getWeekId();
    const raw = await AsyncStorage.getItem(DISMISS_STORAGE_KEY);
    let data = { weekId, dismissed: [] as string[] };
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.weekId === weekId) {
        data = parsed;
      }
    }
    if (!data.dismissed.includes(insightId)) {
      data.dismissed.push(insightId);
    }
    data.weekId = weekId;
    await AsyncStorage.setItem(DISMISS_STORAGE_KEY, JSON.stringify(data));
  } catch {}
}
