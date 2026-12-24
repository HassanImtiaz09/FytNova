import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import type { Place } from "./starter-plans";

export interface Preferences {
  goal?: string | null;
  workoutStyle?: string | null;
  daysPerWeek?: number | null;
  dietaryPreference?: string | null;
}

const PLACE_FOR: Record<string, Place> = { gym: "gym", mix: "gym", home: "dumbbells", calisthenics: "none" };

export const placeFrom = (preferences: Preferences | null): Place => PLACE_FOR[preferences?.workoutStyle ?? ""] ?? "gym";

/** What the person already told us, so they do not have to say it twice. */
export function usePreferences(): Preferences | null {
  const { isAuthenticated } = useAuth();
  const { data } = trpc.profile.get.useQuery(undefined, { enabled: isAuthenticated });
  const [guest, setGuest] = useState<Preferences | null>(null);
  useEffect(() => {
    if (isAuthenticated) return;
    AsyncStorage.getItem("@guest_profile").then(
      (raw) => {
        try {
          setGuest(raw ? JSON.parse(raw) : null);
        } catch {
          setGuest(null);
        }
      },
      () => {},
    );
  }, [isAuthenticated]);
  return isAuthenticated ? (data ?? null) : guest;
}
