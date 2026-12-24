/** Explains why the AI will not answer now. */
import React, { createContext, useContext, useMemo, useState } from "react";
import { Button, Sheet, Text } from "@/components/ds";

type Reason = "month" | "busy";

const WORDS: Record<Reason, { title: string; body: string }> = {
  month: { title: "This month's AI answers are used up", body: "You get new ones on the first of next month. Everything you do without AI still works." },
  busy: { title: "The AI is busy", body: "Please try again in a few minutes." },
};

const AiLimitContext = createContext({ showLimitModal: (_error?: string) => {} });

/** `showLimitModal(error.message)` from the place where an AI request failed. */
export const useAiLimit = () => useContext(AiLimitContext);

export function AiLimitProvider({ children }: { children: React.ReactNode }) {
  const [reason, setReason] = useState<Reason>("month");
  const [visible, setVisible] = useState(false);
  const value = useMemo(
    () => ({
      showLimitModal: (error?: string) => {
        setReason(error?.includes("AI_LIMIT_EXCEEDED") ? "month" : "busy");
        setVisible(true);
      },
    }),
    [],
  );
  const close = () => setVisible(false);
  return (
    <AiLimitContext.Provider value={value}>
      {children}
      <Sheet visible={visible} onClose={close} title={WORDS[reason].title}>
        <Text tone="muted">{WORDS[reason].body}</Text>
        <Button label="OK" onPress={close} />
      </Sheet>
    </AiLimitContext.Provider>
  );
}
