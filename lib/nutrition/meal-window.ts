/** The meal someone is probably about to have, or null between meals. */
export function mealWindow(now: Date): "breakfast" | "lunch" | "dinner" | null {
  const time = now.getHours() + now.getMinutes() / 60;
  if (time >= 6 && time < 10.5) return "breakfast";
  if (time >= 11.5 && time < 14.5) return "lunch";
  if (time >= 17.5 && time < 20.5) return "dinner";
  return null;
}
