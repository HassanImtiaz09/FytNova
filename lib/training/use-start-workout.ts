import { useCallback } from "react";
import { useRouter } from "expo-router";
import type { PlannedSession } from "./plan-parser";
import type { WorkoutSession } from "./session";
import { useTraining } from "./training-provider";

/**
 * Starts a workout and opens it. If another one is still open, the workout
 * screen asks what to do with it first.
 */
export function useStartWorkout() {
  const router = useRouter();
  const { begin } = useTraining();
  return useCallback(
    async (plan: PlannedSession, options: { kind?: WorkoutSession["source"]["kind"]; replace?: boolean } = {}) => {
      await begin(plan, options.kind);
      if (options.replace) router.replace("/active-workout" as never);
      else router.push("/active-workout" as never);
    },
    [begin, router],
  );
}
