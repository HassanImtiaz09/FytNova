/** Every exercise we have a guide for. */
import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Button, Chip, Empty, Header, Screen, TextField } from "@/components/ds";
import { ExerciseList } from "@/components/training/exercise-list";
import { space } from "@/design/tokens";
import { useRecentlyViewed } from "@/hooks/use-recently-viewed";
import { getAllExercises, getCategories, searchExercises, type ExerciseInfo } from "@/lib/exercise-data";
import { useFavorites } from "@/lib/favorites-context";
import { findCatalogueExercise } from "@/lib/training/exercise-identity";

type Filter = "all" | "saved" | "recent" | ExerciseInfo["category"];

const LABELS: Record<Filter, string> = {
  all: "All",
  saved: "Saved",
  recent: "Recent",
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  arms: "Arms",
  legs: "Legs",
  core: "Core",
  cardio: "Cardio",
  full_body: "Full body",
};

export default function ExerciseLibraryScreen() {
  const router = useRouter();
  const { isFavorite, count } = useFavorites();
  const { recentNames } = useRecentlyViewed();
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const recent = useMemo(() => recentNames.map(findCatalogueExercise).filter((ex) => ex !== null), [recentNames]);

  const matches = text.trim() ? searchExercises(text) : getAllExercises();
  const found =
    filter === "all" ? matches
    : filter === "saved" ? matches.filter((ex) => isFavorite(ex.name))
    : filter === "recent" ? recent.filter((ex) => matches.includes(ex))
    : matches.filter((ex) => ex.category === filter);
  const filters: Filter[] = ["all", ...(count > 0 ? ["saved" as const] : []), ...(recent.length > 0 ? ["recent" as const] : []), ...getCategories()];

  return (
    <Screen header={<Header back />} title="Exercises.">
      <TextField label="Search exercises" hideLabel icon="search" placeholder="Name, muscle or equipment" value={text} onChange={setText} autoCorrect={false} returnKeyType="done" />
      <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {filters.map((key) => (
          <Chip key={key} role="radio" label={LABELS[key]} selected={filter === key} onPress={() => setFilter(key)} />
        ))}
      </View>
      {found.length > 0 ? (
        <ExerciseList exercises={found} />
      ) : (
        <Empty icon="search" title="Nothing found" body="Try a muscle, such as chest, or what you have, such as dumbbells." action={{ label: "Show all", onPress: () => { setText(""); setFilter("all"); } }} />
      )}
      <Button label="Find by muscle" icon="accessibility-new" variant="ghost" onPress={() => router.push("/browse-by-muscle" as never)} fullWidth />
    </Screen>
  );
}
