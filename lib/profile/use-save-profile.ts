import { useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/hooks/use-auth";
import type { BodyDetails } from "@/lib/nutrition/food-target";
import { trpc } from "@/lib/trpc";

export interface ProfileAnswers {
  goal?: string;
  workoutStyle?: string;
  daysPerWeek?: number;
  dietaryPreference?: string;
  body?: BodyDetails;
  calorieTarget?: number;
}

const PROFILE_KEY = "@guest_profile";

/** What was answered on this phone before, also as a guest. Without the body details. */
export async function earlierAnswers(): Promise<ProfileAnswers> {
  const { goal, workoutStyle, daysPerWeek, dietaryPreference } = JSON.parse((await AsyncStorage.getItem(PROFILE_KEY)) ?? "{}");
  return { goal, workoutStyle, daysPerWeek, dietaryPreference };
}

/** Keeps what the person told us: on the phone, and in their account when they have one. */
export function useSaveProfile() {
  const { isAuthenticated } = useAuth();
  const { mutateAsync } = trpc.profile.upsert.useMutation();
  const utils = trpc.useUtils();
  return useCallback(
    async ({ body, calorieTarget, ...answers }: ProfileAnswers) => {
      const details = body && {
        weightKg: body.weightKg ?? undefined,
        heightCm: body.heightCm ?? undefined,
        age: body.age ?? undefined,
        gender: body.sex ?? undefined,
      };
      const earlier = JSON.parse((await AsyncStorage.getItem(PROFILE_KEY)) ?? "{}");
      await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify({ ...earlier, ...answers, ...details, ...(calorieTarget ? { calorieTarget } : null) }));
      if (!isAuthenticated) return;
      await mutateAsync({ ...answers, ...details });
      await utils.profile.get.refetch();
    },
    [isAuthenticated, mutateAsync, utils],
  );
}
