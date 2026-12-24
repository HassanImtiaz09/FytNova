/** Every food tool in one place. */
import React from "react";
import { useRouter } from "expo-router";
import { Button, Header, Screen, SectionHeader, Surface, Text } from "@/components/ds";
import { LinkList, type LinkRow } from "@/components/navigation/link-list";
import { useCalories } from "@/lib/calorie-context";

const SECTIONS: { title: string; rows: LinkRow[] }[] = [
  {
    title: "Log",
    rows: [
      { icon: "restaurant", title: "Log a meal", subtitle: "By hand, from a photo or from a label", route: "/(tabs)/meals" },
      { icon: "qr-code-scanner", title: "Scan a barcode", route: "/barcode-scanner" },
      { icon: "receipt-long", title: "Scan a receipt", subtitle: "Puts groceries in your pantry", route: "/scan-receipt" },
    ],
  },
  {
    title: "Plan",
    rows: [
      { icon: "calculate", title: "Calorie target", subtitle: "Work one out, change it or use none", route: "/food-target" },
      { icon: "outdoor-grill", title: "Meal prep", route: "/meal-prep" },
      { icon: "kitchen", title: "Pantry", subtitle: "What you have at home", route: "/pantry" },
    ],
  },
  {
    title: "Look back",
    rows: [
      { icon: "schedule", title: "Today's meals in order", route: "/meal-timeline" },
      { icon: "bar-chart", title: "Nutrition charts", route: "/nutrition-charts" },
      { icon: "photo-library", title: "Meal photos", route: "/meal-photo-gallery" },
    ],
  },
];

export default function FoodToolsScreen() {
  const router = useRouter();
  const { totalCalories, meals, calorieGoal, hasTarget } = useCalories();
  const eaten = Math.round(totalCalories).toLocaleString("en-GB");
  return (
    <Screen header={<Header back />} title="Food tools.">
      <Surface>
        <Text variant="section">{hasTarget ? `${eaten} of ${calorieGoal.toLocaleString("en-GB")} kcal today` : `${eaten} kcal today`}</Text>
        <Text tone="muted">{meals.length === 0 ? "Nothing logged yet." : `${meals.length} ${meals.length === 1 ? "meal" : "meals"} logged.`}</Text>
      </Surface>
      <Button label="Open Fuel" variant="secondary" onPress={() => router.push("/(tabs)/meals" as never)} fullWidth />
      {SECTIONS.map(({ title, rows }) => (
        <React.Fragment key={title}>
          <SectionHeader title={title} />
          <LinkList rows={rows} />
        </React.Fragment>
      ))}
    </Screen>
  );
}
