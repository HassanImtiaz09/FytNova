import { useCallback, useEffect, useRef, useState } from "react";
import { useToday } from "@/hooks/use-today";
import { aiTrouble } from "@/lib/ai-trouble";
import { trainingStorage } from "@/lib/training/runtime";
import { usePlan, useTraining } from "@/lib/training/training-provider";
import { usePreferences } from "@/lib/training/use-preferences";
import { trpc } from "@/lib/trpc";
import { loadChat, recentMessages, saveChat, type ChatMessage } from "./chat-store";
import { trainingSummary } from "./training-summary";

/** `limit` when this month's answers are used up. */
export type Trouble = "limit" | "failed";

interface Chat {
  owner: string;
  messages: ChatMessage[];
}

export function useCoachChat() {
  const { owner, past } = useTraining();
  const { plan, todaySession, view } = usePlan();
  const today = useToday();
  const goal = usePreferences()?.goal ?? undefined;
  const { mutateAsync: ask } = trpc.aiCoach.chat.useMutation();
  const [chat, setChat] = useState<Chat | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const current = useRef(owner);
  current.current = owner;

  const load = useCallback(() => {
    if (!owner) return;
    setTrouble(null);
    loadChat(trainingStorage, owner).then(
      (messages) => current.current === owner && setChat({ owner, messages }),
      () => current.current === owner && setTrouble("failed"),
    );
  }, [owner]);
  useEffect(load, [load]);

  const messages = chat && chat.owner === owner ? chat.messages : null;
  /** Also after the app was closed before the answer came. */
  const unanswered = !waiting && messages?.[messages.length - 1]?.role === "user";

  const show = useCallback((next: Chat) => {
    setChat(next);
    saveChat(trainingStorage, next.owner, next.messages).catch(() => {}); // The chat still works; it just won't be there next time.
  }, []);

  const answer = async (asker: string, asked: ChatMessage[]) => {
    setTrouble(null);
    setWaiting(true);
    try {
      const training = trainingSummary({ today, hasPlan: plan !== null, session: todaySession, week: view, past: past ?? [] });
      const { reply, source } = await ask({
        message: asked[asked.length - 1].content,
        history: recentMessages(asked.slice(0, -1)),
        profile: { goal, training },
      });
      if (current.current !== asker) return; // Someone else is signed in by now.
      // Servers from before December 2026 send a ready-made reply when no AI answered.
      if ((source as string) === "template") setTrouble("failed");
      else show({ owner: asker, messages: [...asked, { role: "assistant", content: reply }] });
    } catch (error) {
      if (current.current === asker) setTrouble(aiTrouble(error) === "month" ? "limit" : "failed");
    } finally {
      setWaiting(false);
    }
  };

  const send = (text: string) => {
    if (!owner || !messages || waiting) return;
    const asked: ChatMessage[] = [...messages, { role: "user", content: text }];
    show({ owner, messages: asked });
    answer(owner, asked);
  };

  return {
    /** Null until it has been read. */
    messages,
    waiting,
    trouble: trouble ?? (unanswered ? ("failed" as const) : null),
    todayTitle: todaySession?.title ?? null,
    send,
    retry: () => (owner && messages ? answer(owner, messages) : load()),
    clear: () => {
      setTrouble(null);
      if (owner) show({ owner, messages: [] });
    },
  };
}
