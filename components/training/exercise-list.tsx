import React from "react";
import { useRouter } from "expo-router";
import { Divider, ListRow, Surface } from "@/components/ds";
import type { ExerciseInfo } from "@/lib/exercise-data";
import { listMuscles } from "@/lib/training/muscles";

/** Exercises in a card. Each opens its own page. */
export function ExerciseList({ exercises }: { exercises: ExerciseInfo[] }) {
  const router = useRouter();
  return (
    <Surface padding="md">
      {exercises.map((ex, i) => (
        <React.Fragment key={ex.key}>
          {i > 0 ? <Divider /> : null}
          <ListRow
            title={ex.name}
            subtitle={`${listMuscles(ex.primaryMuscles)} · ${ex.equipment}`}
            onPress={() => router.push({ pathname: "/exercise-detail", params: { name: ex.name } } as never)}
          />
        </React.Fragment>
      ))}
    </Surface>
  );
}
