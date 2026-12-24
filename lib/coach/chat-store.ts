/** The coach chat of each account, kept on the phone. */
import type { KeyValueStorage } from "@/lib/training/store";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const KEPT = 60;
/** The coach remembers this much of the chat. */
const SENT = 12;

const keyFor = (owner: string) => `@coach/v1/${owner}/chat`;

export async function loadChat(storage: KeyValueStorage, owner: string): Promise<ChatMessage[]> {
  try {
    const messages = JSON.parse((await storage.getItem(keyFor(owner))) ?? "[]");
    return Array.isArray(messages) ? messages : [];
  } catch {
    return [];
  }
}

export const saveChat = (storage: KeyValueStorage, owner: string, messages: ChatMessage[]): Promise<void> =>
  messages.length ? storage.setItem(keyFor(owner), JSON.stringify(messages.slice(-KEPT))) : storage.removeItem(keyFor(owner));

/** The last few messages, starting with something the person said. */
export function recentMessages(messages: ChatMessage[]): ChatMessage[] {
  const recent = messages.slice(-SENT);
  const start = recent.findIndex(({ role }) => role === "user");
  return start === -1 ? [] : recent.slice(start);
}
