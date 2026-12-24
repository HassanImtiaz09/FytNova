/** What each part of the app does, in a few plain sentences. */
import React from "react";
import { useRouter } from "expo-router";
import { Button, Header, Heading, Screen, Surface, Text } from "@/components/ds";
import { space } from "@/design/tokens";

const PARTS = [
  {
    title: "Train",
    body: "Take a ready-made plan, ask an AI to write one, or build your own workout. During a workout every set is saved the moment you tick it, so closing the app loses nothing.",
    action: { label: "Open Train", route: "/(tabs)/plans" },
  },
  {
    title: "Fuel",
    body: "Log a meal from a photo, a barcode or by typing it in. A photo gives an estimate, and you can correct it. A daily target is optional.",
    action: { label: "Open Fuel", route: "/(tabs)/meals" },
  },
  {
    title: "Progress",
    body: "Your workouts week by week and your personal bests. You can also keep your weight, photos and notes here, if you want to.",
    action: { label: "Open Progress", route: "/(tabs)/progress" },
  },
  {
    title: "The coach",
    body: "An AI you can ask about training. It sees your plan and your last workouts. It is not a doctor, and it can't change anything for you.",
    action: { label: "Ask the coach", route: "/ai-coach" },
  },
  {
    title: "Reminders",
    body: "All of them are off until you switch them on.",
    action: { label: "Choose reminders", route: "/reminders" },
  },
  {
    title: "Your data",
    body: "Without an account, everything stays on this phone. With one, finished workouts and the numbers from your check-ins are also saved online. Photos you add to a check-in stay on this phone.",
    action: { label: "Account and privacy", route: "/(tabs)/profile" },
  },
];

export default function UserGuideScreen() {
  const router = useRouter();
  return (
    <Screen header={<Header back />} title="How it works." subtitle="Looking for something? The search at the top of Home finds every page.">
      {PARTS.map(({ title, body, action }) => (
        <Surface key={title} style={{ gap: space.md }}>
          <Heading level="group">{title}</Heading>
          <Text tone="muted">{body}</Text>
          <Button label={action.label} variant="secondary" onPress={() => router.push(action.route as never)} />
        </Surface>
      ))}
    </Screen>
  );
}
