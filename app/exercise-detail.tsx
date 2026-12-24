/** One exercise: how to do it, what it works, and what to do instead. */
import React, { useEffect } from "react";
import { useLocalSearchParams } from "expo-router";
import { Header, IconButton, Screen, SectionHeader } from "@/components/ds";
import { ExerciseClip } from "@/components/training/exercise-clip";
import { ExerciseList } from "@/components/training/exercise-list";
import { ExerciseSteps } from "@/components/training/exercise-steps";
import { MuscleMap } from "@/components/training/muscle-map";
import { useRecentlyViewed } from "@/hooks/use-recently-viewed";
import { useFavorites } from "@/lib/favorites-context";
import { alternativesFor } from "@/lib/training/alternatives";
import { findCatalogueExercise } from "@/lib/training/exercise-identity";
import { musclesFor } from "@/lib/training/muscles";

export default function ExerciseScreen() {
  const { name = "" } = useLocalSearchParams<{ name: string }>();
  const exercise = findCatalogueExercise(name);
  const { isFavorite, toggleFavorite } = useFavorites();
  const { addRecent, loaded } = useRecentlyViewed();
  const known = exercise?.name;

  useEffect(() => {
    if (loaded && known) addRecent(known);
  }, [loaded, known, addRecent]);

  if (!exercise) {
    return (
      <Screen header={<Header back />} title={`${name || "Exercise"}.`}>
        <ExerciseSteps name={name} />
      </Screen>
    );
  }

  const saved = isFavorite(exercise.name);
  const alternatives = alternativesFor(exercise, 5);
  return (
    <Screen
      header={<Header back right={<IconButton icon={saved ? "favorite" : "favorite-border"} tone={saved ? "selected" : "default"} label={saved ? `Remove ${exercise.name} from saved` : `Save ${exercise.name}`} onPress={() => toggleFavorite(exercise.name)} />} />}
      title={`${exercise.name}.`}
      subtitle={exercise.equipment}
    >
      <ExerciseClip exercise={exercise} />
      <SectionHeader title="How to do it" />
      <ExerciseSteps name={exercise.name} />
      <SectionHeader title="What it works" />
      <MuscleMap muscles={musclesFor([exercise.name])} />
      {alternatives.length > 0 ? (
        <>
          <SectionHeader title="Do this instead" />
          <ExerciseList exercises={alternatives} />
        </>
      ) : null}
    </Screen>
  );
}
