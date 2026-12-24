/** Your account: name and photo, what the app knows about you, signing in and out, and erasing. */
import React, { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Button, Chip, CutBox, Header, Notice, Screen, SectionHeader, Sheet, Text, TextField, counted, listed } from "@/components/ds";
import { ErrorBoundary } from "@/components/error-boundary";
import { LinkList } from "@/components/navigation/link-list";
import { UI } from "@/constants/ui-colors";
import { cut, space } from "@/design/tokens";
import { useAuth } from "@/hooks/use-auth";
import { erasePhone } from "@/lib/account/erase-phone";
import { useGuestAuth } from "@/lib/guest-auth";
import { useSaveProfile } from "@/lib/profile/use-save-profile";
import { useThemeScheme } from "@/lib/theme-provider";
import { waitsForBackup } from "@/lib/progress/body-log";
import { useBodyLog } from "@/lib/progress/use-body-log";
import { useTraining } from "@/lib/training/training-provider";
import { usePreferences } from "@/lib/training/use-preferences";
import { trpc } from "@/lib/trpc";
import { useUserProfile } from "@/lib/user-profile-context";

const DIETS = [
  { key: "omnivore", label: "Everything" },
  { key: "vegetarian", label: "Vegetarian" },
  { key: "vegan", label: "Vegan" },
  { key: "halal", label: "Halal" },
  { key: "keto", label: "Keto" },
  { key: "paleo", label: "Paleo" },
];

type Question = "photo" | "sign-out" | "erase" | "delete";

function AccountScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const [question, setQuestion] = useState<Question | null>(null);
  const close = () => setQuestion(null);

  return (
    <Screen header={<Header back />} title="Account.">
      <NameAndPhoto onPhoto={() => setQuestion("photo")} />
      <Diet />
      <LinkList
        rows={[
          { icon: "tune", title: "Goal and training days", subtitle: "Change them with your plan", route: "/plan-setup" },
          { icon: "calculate", title: "Body details and calorie target", subtitle: "Weight, height, age, sex and activity", route: "/food-target" },
        ]}
      />

      <SectionHeader title={isAuthenticated ? "Signed in" : "Guest on this phone"} />
      {isAuthenticated ? (
        <>
          {user?.email ? <Text tone="muted">{user.email}</Text> : null}
          <Button label="Sign out" icon="logout" variant="secondary" onPress={() => setQuestion("sign-out")} fullWidth />
          <Button label="Delete my account" icon="delete-outline" variant="ghost" destructive onPress={() => setQuestion("delete")} fullWidth />
        </>
      ) : (
        <>
          <Text tone="muted">What you log is only on this phone. With an account, your workouts are backed up, including the ones already here.</Text>
          <Button label="Sign in" icon="login" variant="secondary" onPress={() => router.push("/login" as never)} fullWidth />
          <Button label="Erase everything" icon="delete-outline" variant="ghost" destructive onPress={() => setQuestion("erase")} fullWidth />
        </>
      )}

      <PhotoSheet visible={question === "photo"} onClose={close} />
      <SignOutSheet visible={question === "sign-out"} onClose={close} />
      <EraseSheet visible={question === "erase"} onClose={close} />
      <DeleteSheet visible={question === "delete"} onClose={close} />
    </Screen>
  );
}

function NameAndPhoto({ onPhoto }: { onPhoto: () => void }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  const { user } = useAuth();
  const { guestProfile } = useGuestAuth();
  const { displayName, profilePhotoUri, setDisplayName } = useUserProfile();
  const saved = displayName ?? user?.name ?? guestProfile?.name ?? "";
  const [draft, setDraft] = useState<string | null>(null);
  const save = () => {
    const name = (draft ?? "").trim();
    if (name && name !== saved) setDisplayName(name);
    setDraft(null);
  };
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.lg }}>
      <View style={{ alignItems: "center" }}>
        {profilePhotoUri ? (
          <Image source={{ uri: profilePhotoUri }} accessibilityLabel="Your photo" style={{ width: 80, height: 80, borderRadius: 40, borderWidth: 2, borderColor: UI.selected }} />
        ) : (
          <CutBox cut={cut.control} fill={UI.surface} stroke={UI.selected} style={{ width: 80, height: 80, alignItems: "center", justifyContent: "center" }}>
            <MaterialIcons name="person-outline" size={40} color={UI.selected} />
          </CutBox>
        )}
        <Button label={profilePhotoUri ? "Change" : "Add photo"} variant="ghost" accessibilityLabel={profilePhotoUri ? "Change photo" : "Add photo"} onPress={onPhoto} />
      </View>
      <View style={{ flex: 1, paddingBottom: space.md }}>
        <TextField label="Name" value={draft ?? saved} onChange={setDraft} onBlur={save} onSubmitEditing={save} maxLength={40} autoComplete="name" returnKeyType="done" />
      </View>
    </View>
  );
}

function Diet() {
  const save = useSaveProfile();
  const preferences = usePreferences();
  const [picked, setPicked] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const diet = picked ?? preferences?.dietaryPreference ?? null;
  const choose = async (dietaryPreference: string) => {
    setPicked(dietaryPreference);
    setFailed(false);
    await save({ dietaryPreference }).catch(() => setFailed(true));
  };
  return (
    <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
      <Text variant="section">What you eat</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {DIETS.map(({ key, label }) => (
          <Chip key={key} role="radio" label={label} selected={diet === key} onPress={() => choose(key)} />
        ))}
      </View>
      {failed ? <Notice tone="warning" title="Saved on this phone only" body="Your account could not be reached. Choose again when you are online." /> : null}
    </View>
  );
}

interface QuestionProps {
  visible: boolean;
  onClose: () => void;
}

function PhotoSheet({ visible, onClose }: QuestionProps) {
  const { profilePhotoUri, setProfilePhoto } = useUserProfile();
  const [cameraOff, setCameraOff] = useState(false);
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
  const keep = async ({ canceled, assets }: ImagePicker.ImagePickerResult) => {
    if (canceled || !assets?.[0]) return;
    await setProfilePhoto(assets[0].uri);
    onClose();
  };
  const take = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    setCameraOff(!granted);
    if (granted) await keep(await ImagePicker.launchCameraAsync(options));
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Your photo">
      <Text tone="muted">It stays on this phone.</Text>
      {cameraOff ? <Notice tone="warning" title="The camera is not allowed" body="You can choose a picture instead, or allow the camera in your phone's settings." /> : null}
      <Button label="Take a photo" icon="photo-camera" variant="secondary" onPress={take} fullWidth />
      <Button label="Choose a picture" icon="photo-library" variant="secondary" onPress={async () => keep(await ImagePicker.launchImageLibraryAsync(options))} fullWidth />
      {profilePhotoUri ? <Button label="Remove photo" icon="delete-outline" variant="ghost" destructive onPress={() => setProfilePhoto(null).then(onClose)} fullWidth /> : null}
    </Sheet>
  );
}

function SignOutSheet({ visible, onClose }: QuestionProps) {
  const { logout } = useAuth();
  const { onlyHere, session, backUpNow } = useTraining();
  const { log } = useBodyLog();
  const { busy, failed, run } = useErase();
  useEffect(() => {
    if (visible) backUpNow();
  }, [visible, backUpNow]);
  const checkIns = log?.filter(waitsForBackup).length ?? 0;
  const missing = listed([session !== null && "a workout in progress", onlyHere > 0 && counted(onlyHere, "workout"), checkIns > 0 && counted(checkIns, "check-in")]);
  return (
    <Sheet visible={visible} onClose={onClose} title="Sign out?">
      <Text>What is backed up stays in your account. Your plan, meals, photos and settings are only on this phone.</Text>
      {missing ? <Notice tone="warning" title={`Not in your account: ${missing}`} body="Erasing this phone deletes this for good." /> : null}
      {failed ? <EraseFailed /> : null}
      <Button label="Sign out, keep my data here" onPress={() => { onClose(); logout(); }} disabled={busy} fullWidth />
      <Button label="Sign out and erase this phone" variant="secondary" destructive onPress={() => run(logout)} loading={busy} fullWidth />
    </Sheet>
  );
}

function EraseSheet({ visible, onClose }: QuestionProps) {
  const { busy, failed, run } = useErase();
  return (
    <Sheet visible={visible} onClose={onClose} title="Erase everything?">
      <Text>Your workouts, plan, meals, photos and settings are only on this phone. Erasing them cannot be undone.</Text>
      {failed ? <EraseFailed /> : null}
      <Button label="Erase everything" variant="secondary" destructive onPress={() => run()} loading={busy} fullWidth />
      <Button label="Keep my data" variant="ghost" onPress={onClose} disabled={busy} fullWidth />
    </Sheet>
  );
}

function DeleteSheet({ visible, onClose }: QuestionProps) {
  const { logout } = useAuth();
  const { mutateAsync } = trpc.auth.deleteAccount.useMutation();
  const { busy, failed, run } = useErase();
  // Without an answer nobody can tell whether the account still exists.
  const [maybeGone, setMaybeGone] = useState(false);
  const deleteAccount = async () => {
    try {
      await mutateAsync();
      setMaybeGone(true);
    } catch (error) {
      const status = (error as { data?: { httpStatus?: number } } | null)?.data?.httpStatus;
      if (status === 401 && maybeGone) return; // It is gone: nobody is signed in any more.
      if (status === undefined) setMaybeGone(true);
      throw error;
    }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Delete your account?">
      <Text>This deletes your account with its workouts, meals, scans and check-ins, and erases this phone. It cannot be undone.</Text>
      <Notice title="Uploaded photos" body="Photos you sent for scans, check-ins and meals stay in our storage. We cannot delete them from here yet." />
      <Notice title="Paying for a membership?" body="Cancel it first, under You, then Membership. Deleting your account does not stop the payments." />
      {failed && maybeGone ? (
        <Notice tone="warning" title="Not finished yet" body="Your account may already be gone, but this phone was not erased. Check your connection and try again." />
      ) : failed ? (
        <Notice tone="warning" title="Your account was not deleted" body="Please try again in a few minutes. Nothing on this phone has changed." />
      ) : null}
      <Button label="Delete for good" variant="secondary" destructive onPress={() => run(async () => { await deleteAccount(); await logout(); })} loading={busy} fullWidth />
      <Button label="Keep my account" variant="ghost" onPress={onClose} disabled={busy} fullWidth />
    </Sheet>
  );
}

const EraseFailed = () => <Notice tone="warning" title="Not everything was erased" body="Please try again. If it keeps happening, clear the app's storage in your phone's settings." />;

/** Runs a step that must succeed first, then erases this phone and restarts the app. */
function useErase() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = async (first?: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    try {
      await first?.();
      await erasePhone();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  return { busy, failed, run };
}

export default function Account() {
  return (
    <ErrorBoundary fallbackScreen="Account">
      <AccountScreen />
    </ErrorBoundary>
  );
}
