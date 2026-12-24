/** The first screen: start without an account, or sign in. Guests come back here to sign in. */
import React, { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { useRouter } from "expo-router";
import { CharacterStage, useStageHeight } from "@/components/character/character-stage";
import { Button, Header, Heading, Notice, Screen, Text, Wordmark } from "@/components/ds";
import { ScreenErrorBoundary } from "@/components/error-boundary";
import { gutterFor, space } from "@/design/tokens";
import { startSignIn } from "@/lib/account/sign-in";
import { useGuestAuth } from "@/lib/guest-auth";
import { useTraining } from "@/lib/training/training-provider";

export default function WelcomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const stageHeight = useStageHeight(0.42);
  const { isGuest, enterGuestMode } = useGuestAuth();
  const { session } = useTraining();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const startWithoutAccount = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await enterGuestMode();
      router.replace("/onboarding" as never);
    } catch {
      setProblem("Your phone could not save this. Free up some space and try again.");
    } finally {
      setBusy(false);
    }
  };
  const signIn = async () => {
    setProblem(null);
    try {
      await startSignIn();
    } catch {
      setProblem("The sign-in page could not be opened. You can start without an account and sign in later.");
    }
  };

  return (
    <ScreenErrorBoundary screenName="login">
      <Screen
        header={
          isGuest ? (
            <Header back />
          ) : (
            <View style={{ alignItems: "center", paddingVertical: space.md }}>
              <Wordmark />
            </View>
          )
        }
        footer={
          isGuest ? (
            <Button label="Sign in with Google" onPress={signIn} disabled={session !== null} fullWidth />
          ) : (
            <>
              <Button label="Get started" trailingIcon="chevron-right" onPress={startWithoutAccount} loading={busy} fullWidth />
              <Button label="Sign in with Google" variant="secondary" onPress={signIn} disabled={busy} fullWidth />
            </>
          )
        }
      >
        <CharacterStage moment="morning" height={stageHeight} bleed={gutterFor(width)} />
        <View style={{ gap: space.sm }}>
          <Heading level="hero">{isGuest ? "Back it up." : "Train smarter."}</Heading>
          <Text>{isGuest ? "With an account, your workouts are safe if you lose or change your phone." : "Workouts built around your goal, your equipment and your week."}</Text>
        </View>
        {isGuest && session ? (
          <Notice
            tone="warning"
            title="You have a workout open"
            body="Finish it first. Then you can take it with you."
            action={{ label: "Back to it", onPress: () => router.replace("/active-workout" as never) }}
          />
        ) : null}
        {problem ? <Notice tone="warning" title="That did not work" body={problem} /> : null}
        <Text variant="label" tone="muted">
          {isGuest ? "After signing in you can add the workouts already on this phone. Meals and photos stay on it." : "No account needed: your workouts and meals then stay on this phone. FytNova is for adults and does not give medical advice."}
        </Text>
      </Screen>
    </ScreenErrorBoundary>
  );
}
