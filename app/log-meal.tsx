/** Log food by hand, or correct something logged today. */
import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Button, ButtonRow, Chip, Empty, Header, Notice, NumberField, Screen, Stepper, Text, TextField } from "@/components/ds";
import { space } from "@/design/tokens";
import { useAuth } from "@/hooks/use-auth";
import { getHistoricalMeals, useCalories } from "@/lib/calorie-context";
import type { MealEntry } from "@/lib/nutrition/diary";
import { addFavourite, isFavourite, loadFavourites, type FavouriteFood } from "@/lib/nutrition/favourites";
import {
  MEAL_TYPES,
  UNITS,
  amountText,
  capitalised,
  draftOf,
  emptyDraft,
  foodsToRepeat,
  isMeasured,
  mealOf,
  nameWithAmount,
  oneOf,
  readFood,
  totalsOf,
  withAmount,
  withNumbers,
  withPer,
  withUnit,
  type FoodDraft,
} from "@/lib/nutrition/food-entry";
import { mealWindow } from "@/lib/nutrition/meal-window";
import { trpc } from "@/lib/trpc";

const DAYS_BACK = 30;
const kcal = (value: number) => Math.round(value).toLocaleString("en-GB");

export default function LogMealScreen() {
  const router = useRouter();
  const { id, food } = useLocalSearchParams<{ id?: string; food?: string }>();
  const { meals } = useCalories();
  const [editing, setEditing] = useState<MealEntry | null>(null);
  const found = meals.find((meal) => meal.id === id);
  if (found && !editing) setEditing(found); // Kept, so the page stays as it is while a removed meal slides away.

  if (id && !editing) {
    return (
      <Screen header={<Header back />}>
        <Empty icon="restaurant" title="Not in today's list" action={{ label: "Log a meal", onPress: () => router.replace("/log-meal" as never) }} />
      </Screen>
    );
  }
  if (editing) return <MealForm key={editing.id} start={draftOf(editing, editing.mealType)} editing={editing} />;
  const mealType = mealWindow(new Date()) ?? "snack";
  const given = readFood(food);
  return <MealForm start={given ? draftOf(given, mealType) : emptyDraft(mealType)} />;
}

function MealForm({ start, editing }: { start: FoodDraft; editing?: MealEntry }) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { totalCalories, hasTarget, calorieGoal, addMeal, saveMeal, removeMeal } = useCalories();
  const accountCopy = trpc.mealLog.log.useMutation();
  const [draft, setDraft] = useState(start);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const [before, setBefore] = useState<MealEntry[]>([]);
  const [favourites, setFavourites] = useState<FavouriteFood[]>([]);

  useEffect(() => {
    let current = true;
    loadFavourites().then((saved) => current && setFavourites(saved));
    getHistoricalMeals(DAYS_BACK).then((days) => current && setBefore(Object.values(days).flat()), () => {});
    return () => {
      current = false;
    };
  }, []);

  const totals = totalsOf(draft);
  const meal = mealOf(draft);
  const saved = meal !== null && isFavourite(favourites, meal.name);
  const others = totalCalories - (editing?.calories ?? 0);
  const today = `${kcal(others + (totals?.calories ?? 0))}${hasTarget ? ` of ${kcal(calorieGoal)}` : ""} kcal today`;
  const verb = editing ? "Save" : "Log";
  const one = oneOf(draft.unit);
  const repeats = editing ? [] : foodsToRepeat(before, favourites, draft);

  /** Runs once at a time, and leaves the page only when the phone really saved it. */
  const thenLeave = async (work: () => Promise<unknown>) => {
    if (busy.current) return;
    busy.current = true;
    setFailed(false);
    try {
      await work();
      if (router.canGoBack()) router.back();
      else router.replace("/(tabs)/meals" as never);
    } catch {
      busy.current = false;
      setFailed(true);
    }
  };

  const save = () =>
    thenLeave(async () => {
      if (!meal) return;
      if (editing) return saveMeal({ ...meal, id: editing.id, loggedAt: editing.loggedAt, photoUri: editing.photoUri });
      await addMeal(meal);
      const { mealType, calories, protein, carbs, fat } = meal;
      if (isAuthenticated) accountCopy.mutate({ name: nameWithAmount(meal), mealType, calories, protein, carbs, fat });
    });

  return (
    <Screen
      header={<Header back />}
      title={editing ? "Change this meal." : "Log a meal."}
      footer={
        <>
          <Text variant="label" tone="muted" align="center">{totals?.calories == null ? `${today} so far` : `${today} with this`}</Text>
          <Button
            label={!totals ? "Enter the amount" : !meal ? "Log meal" : totals.calories === null ? `${verb} without calories` : `${verb} ${kcal(totals.calories)} kcal`}
            disabled={!meal}
            onPress={save}
            fullWidth
          />
        </>
      }
    >
      {failed ? <Notice tone="warning" title="Not saved" body="Your phone could not save this. Please try again." /> : null}

      <TextField label="What did you eat?" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} placeholder="For example, rice" maxLength={80} returnKeyType="done" />
      {repeats.length > 0 ? (
        <Choices label="Had before">
          {repeats.map((food) => (
            <Chip key={food.name} label={food.name} selected={draft.from?.name === food.name} onPress={() => setDraft(draftOf(food, draft.mealType))} />
          ))}
        </Choices>
      ) : null}

      <View style={{ gap: space.sm }}>
        <Stepper
          label="Amount"
          value={draft.amount}
          onChange={(amount) => setDraft(withAmount(draft, amount))}
          {...(isMeasured(draft.unit) ? { min: 1, max: 5000, step: 10, startAt: 100, decimals: 1 } : { min: 0.25, max: 50, step: 0.5, startAt: 1, decimals: 2 })}
        />
        <Choices radio>
          {UNITS.map(({ key, label }) => (
            <Chip key={key} role="radio" label={label} selected={draft.unit === key} onPress={() => setDraft(withUnit(draft, key))} />
          ))}
        </Choices>
      </View>

      {draft.per === "one" || (draft.amount !== null && draft.amount !== one.value) ? (
        <Choices label="The numbers below are for" radio>
          <Chip role="radio" label={draft.amount === null ? "All of it" : `All ${amountText({ value: draft.amount, unit: draft.unit })}`} selected={draft.per === "all"} onPress={() => setDraft(withPer(draft, "all"))} />
          <Chip role="radio" label={amountText(one)} selected={draft.per === "one"} onPress={() => setDraft(withPer(draft, "one"))} />
        </Choices>
      ) : null}

      <View style={{ gap: space.md }}>
        <NumberField label="Calories (kcal)" value={draft.calories} onChange={(calories) => setDraft(withNumbers(draft, { calories }))} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {(["protein", "carbs", "fat"] as const).map((key) => (
            <View key={key} style={{ flexGrow: 1, flexBasis: 88 }}>
              <NumberField label={`${capitalised(key)} (g)`} placeholder="Optional" value={draft[key]} onChange={(value) => setDraft(withNumbers(draft, { [key]: value }))} max={999} decimals={1} />
            </View>
          ))}
        </View>
      </View>

      <Choices label="Which meal?" radio>
        {MEAL_TYPES.map((mealType) => (
          <Chip key={mealType} role="radio" label={capitalised(mealType)} selected={draft.mealType === mealType} onPress={() => setDraft({ ...draft, mealType })} />
        ))}
      </Choices>

      {editing && meal ? (
        <ButtonRow>
          <Button
            label="Favourite"
            accessibilityLabel={saved ? "In your favourites" : "Add to your favourites"}
            icon={saved ? "star" : "star-outline"}
            variant="ghost"
            disabled={saved}
            onPress={() => addFavourite({ ...meal, source: "manual" }).then(setFavourites, () => setFailed(true))}
            fullWidth
          />
          <Button label="Remove" icon="delete-outline" variant="ghost" destructive onPress={() => thenLeave(() => removeMeal(editing.id))} fullWidth />
        </ButtonRow>
      ) : null}
    </Screen>
  );
}

function Choices({ label, radio, children }: { label?: string; radio?: boolean; children: React.ReactNode }) {
  return (
    <View accessibilityRole={radio ? "radiogroup" : undefined} accessibilityLabel={label} style={{ gap: space.xs }}>
      {label ? <Text variant="label" tone="muted">{label}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>{children}</View>
    </View>
  );
}
