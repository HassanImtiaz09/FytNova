import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { localDateOf } from "@/lib/local-date";

/** Today, updated when the day changes while the app is open. */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const check = () => setToday((before) => (localDateOf(before) === localDateOf(new Date()) ? before : new Date()));
    const timer = setInterval(check, 30_000);
    const appState = AppState.addEventListener("change", check);
    return () => {
      clearInterval(timer);
      appState.remove();
    };
  }, []);
  return today;
}
