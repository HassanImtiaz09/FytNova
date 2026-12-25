import React from "react";
import { Image } from "react-native";
import type MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Divider, ListRow, Surface, Text } from "@/components/ds";
import { hasCalories, type MealEntry } from "@/lib/nutrition/diary";
import { amountText, capitalised } from "@/lib/nutrition/food-entry";

const ICONS: Record<string, keyof typeof MaterialIcons.glyphMap> = {
  breakfast: "free-breakfast",
  lunch: "lunch-dining",
  dinner: "dinner-dining",
  snack: "cookie",
};

/** "Lunch · 150 g" */
const describe = ({ mealType, amount, estimated }: MealEntry) =>
  [capitalised(mealType), amount && amountText(amount), estimated && "estimate"].filter(Boolean).join(" · ");

/** What was eaten today. Each meal opens, to correct or remove it. */
export function MealList({ meals, onOpen }: { meals: MealEntry[]; onOpen: (meal: MealEntry) => void }) {
  return (
    <Surface padding="md">
      {meals.map((meal, i) => (
        <React.Fragment key={meal.id}>
          {i > 0 ? <Divider /> : null}
          <ListRow
            icon={ICONS[meal.mealType] ?? "restaurant"}
            leading={meal.photoUri ? <Image source={{ uri: meal.photoUri }} style={{ width: 40, height: 40 }} /> : undefined}
            title={meal.name}
            subtitle={describe(meal)}
            value={hasCalories(meal) ? `${Math.round(meal.calories).toLocaleString("en-GB")} kcal` : undefined}
            trailing={hasCalories(meal) ? undefined : <Text variant="label" tone="selected">Add calories</Text>}
            onPress={() => onOpen(meal)}
          />
        </React.Fragment>
      ))}
    </Surface>
  );
}
