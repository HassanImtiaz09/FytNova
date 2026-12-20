/** What the companion says at a given hour. Shared by the Home card and the Android widget. */
export type CompanionMood = "resting" | "morning" | "fuel" | "train" | "evening";

export function companionMessage(hour: number): { mood: CompanionMood; headline: string; detail: string } {
  if (hour < 6 || hour >= 22) return { mood: "resting", headline: "Resting", detail: "Recovery counts too. Sleep well." };
  if (hour < 11) return { mood: "morning", headline: "Good morning", detail: "Ready when you are." };
  if (hour < 14) return { mood: "fuel", headline: "Lunch time?", detail: "Fuel up for later." };
  if (hour < 19) return { mood: "train", headline: "Training window", detail: "A good time for today's session." };
  return { mood: "evening", headline: "Winding down", detail: "Log dinner and rest up." };
}
