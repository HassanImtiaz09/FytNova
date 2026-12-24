/** `month` when the month's answers are used up, `busy` when there were too many requests at once. */
export type AiTrouble = "month" | "busy" | "failed";

/** Why an AI request gave nothing. The server's own words can be technical, so they are read here and never shown. */
export function aiTrouble(error: unknown): AiTrouble {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("AI_LIMIT_EXCEEDED")) return "month";
  return message.includes("rate limit") ? "busy" : "failed";
}

export const AI_TROUBLE: Record<AiTrouble, { title: string; body: string }> = {
  month: { title: "This month's AI answers are used up", body: "You get new ones on the first of next month. Everything you do without AI still works." },
  busy: { title: "The AI is busy", body: "Please try again in a few minutes." },
  failed: { title: "The AI did not answer", body: "Nothing was changed. Check your connection, or try again in a few minutes." },
};
