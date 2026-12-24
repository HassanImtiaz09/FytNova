import { TRPCError } from "@trpc/server";

export const UNREADABLE_ANSWER = "The AI's answer could not be read, so nothing was saved. Please try again.";

interface AiResponse {
  choices?: { message?: { content?: unknown } }[];
}

export const unreadableAnswer = () => new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: UNREADABLE_ANSWER });

/** Models sometimes wrap JSON in a code fence. */
const withoutFence = (text: string) => text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");

/**
 * The JSON an AI was asked for. `has` says what makes the answer usable.
 * An answer that can't be used is an error the person sees: results are never made up to fill the gap.
 */
export function readAiJson(response: AiResponse, has: (answer: any) => boolean): any {
  const content = response.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw unreadableAnswer();
  let answer: unknown;
  try {
    answer = JSON.parse(withoutFence(content));
  } catch {
    throw unreadableAnswer();
  }
  if (typeof answer !== "object" || answer === null || !has(answer)) throw unreadableAnswer();
  return answer;
}

export const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
export const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
export const isFilledList = (value: unknown): value is unknown[] => Array.isArray(value) && value.length > 0;
