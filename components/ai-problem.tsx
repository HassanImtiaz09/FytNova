/** Says why an AI request gave nothing, in the app's own words. */
import React, { createContext, useCallback, useContext, useState } from "react";
import { Button, Sheet, Text } from "@/components/ds";
import { AI_TROUBLE, aiTrouble, type AiTrouble } from "@/lib/ai-trouble";

const AiProblemContext = createContext<(error: unknown) => void>(() => {});

/** Call the result with the error of an AI request that failed. */
export const useAiProblem = () => useContext(AiProblemContext);

export function AiProblemProvider({ children }: { children: React.ReactNode }) {
  const [trouble, setTrouble] = useState<AiTrouble>("failed");
  const [visible, setVisible] = useState(false);
  const show = useCallback((error: unknown) => {
    setTrouble(aiTrouble(error));
    setVisible(true);
  }, []);
  const close = () => setVisible(false);
  return (
    <AiProblemContext.Provider value={show}>
      {children}
      <Sheet visible={visible} onClose={close} title={AI_TROUBLE[trouble].title}>
        <Text tone="muted">{AI_TROUBLE[trouble].body}</Text>
        <Button label="OK" onPress={close} fullWidth />
      </Sheet>
    </AiProblemContext.Provider>
  );
}
