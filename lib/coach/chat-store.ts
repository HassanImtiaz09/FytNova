/** The coach chat of each account, kept on the phone. */
import { insist, type KeyValueStorage } from "@/lib/training/store";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const KEPT = 60;
/** The coach remembers this much of the chat. */
const SENT = 12;

const keyFor = (owner: string) => `@coach/v1/${owner}/chat`;

/** Rejects when it cannot be read, so that a new question is never saved over the old chat. */
export async function loadChat(storage: KeyValueStorage, owner: string): Promise<ChatMessage[]> {
  const saved = await insist(() => storage.getItem(keyFor(owner)));
  try {
    const messages = JSON.parse(saved ?? "[]");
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
