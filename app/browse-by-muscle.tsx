/** Choose a muscle and see what trains it. */
import React, { useState } from "react";
import type { MuscleGroup } from "@/components/body-diagram";
import { Header, Screen, SectionHeader } from "@/components/ds";
import { ExerciseList } from "@/components/training/exercise-list";
import { MusclePicker } from "@/components/training/muscle-map";
import { getAllExercises } from "@/lib/exercise-data";
import { muscleName } from "@/lib/training/muscles";

export default function ByMuscleScreen() {
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const main = getAllExercises().filter((ex) => muscle && ex.primaryMuscles.includes(muscle));
  const helping = getAllExercises().filter((ex) => muscle && !main.includes(ex) && ex.secondaryMuscles.includes(muscle));
  return (
    <Screen header={<Header back />} title="By muscle." subtitle="Pick one to see what trains it.">
      <MusclePicker value={muscle} onChange={setMuscle} />
      {muscle && main.length > 0 ? (
        <>
          <SectionHeader title={muscleName(muscle)} />
          <ExerciseList exercises={main} />
        </>
      ) : null}
      {muscle && helping.length > 0 ? (
        <>
          <SectionHeader title={`Also uses ${muscleName(muscle)}`} />
          <ExerciseList exercises={helping} />
        </>
      ) : null}
    </Screen>
  );
}
