/** Where the browser returns to after signing in. */
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { GuestMigrationModal } from "@/components/guest-migration-modal";
import { Button, Notice, Screen, Text, Wordmark } from "@/components/ds";
import { UI } from "@/constants/ui-colors";
import { space } from "@/design/tokens";
import { finishSignIn } from "@/lib/account/sign-in";
import { hasGuestDataToMigrate } from "@/lib/guest-data-migration";
import { trpc } from "@/lib/trpc";

/** How long to wait for the address that opened this screen to be read. */
const WAIT_MS = 5000;

export default function SignInCallback() {
  const router = useRouter();
  const { code, state, error } = useLocalSearchParams<{ code?: string; state?: string; error?: string }>();
  const { mutateAsync: importItem } = trpc.mealSwapWithPantry.migrateGuestData.useMutation();
  const [failed, setFailed] = useState(false);
  const [offerImport, setOfferImport] = useState(false);
  const started = useRef(false);
  const goHome = () => router.replace("/(tabs)" as never);

  useEffect(() => {
    if (started.current) return;
    if (error) return setFailed(true);
    if (!code || !state) {
      const timer = setTimeout(() => setFailed(true), WAIT_MS);
      return () => clearTimeout(timer);
    }
    started.current = true;
    (async () => {
      try {
        await finishSignIn({ code, state });
        if (await hasGuestDataToMigrate()) setOfferImport(true);
        else router.replace("/(tabs)" as never);
      } catch {
        setFailed(true);
      }
    })();
  }, [code, state, error, router]);

  return (
    <Screen
      header={<View style={{ alignItems: "center", paddingVertical: space.md }}><Wordmark /></View>}
      footer={failed ? <Button label="Back to the start" onPress={() => router.replace("/login" as never)} fullWidth /> : null}
    >
      {failed ? (
        <Notice tone="warning" title="Sign-in did not finish" body="Nothing on this phone has changed. Check your connection and try again." />
      ) : (
        <View accessibilityLiveRegion="polite" style={{ alignItems: "center", gap: space.lg, paddingVertical: space.huge }}>
          <ActivityIndicator size="large" color={UI.selected} />
          <Text variant="section">Signing you in</Text>
        </View>
      )}
      <GuestMigrationModal
        visible={offerImport}
        onClose={() => {
          setOfferImport(false);
          goHome();
        }}
        uploadFn={(item) => importItem(item)}
      />
    </Screen>
  );
}
