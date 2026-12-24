/** Add a check-in: weight, body fat, a note or a photo. Nothing is required, and no AI looks at it. */
import React, { useState } from "react";
import { Image, View } from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Button, ButtonRow, Header, IconButton, Notice, Screen, Surface, Text, TextField } from "@/components/ds";
import { radius } from "@/design/tokens";
import { useToday } from "@/hooks/use-today";
import { localDateOf, shiftDate } from "@/lib/local-date";
import { keepPhoto } from "@/lib/progress/photo-files";
import { amountText, typedAmount } from "@/lib/progress/trend";
import { useBodyLog } from "@/lib/progress/use-body-log";

const PICTURE: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.8 };

const nameOfDay = (day: string, today: string) => {
  if (day === today) return "Today";
  if (day === shiftDate(today, -1)) return "Yesterday";
  return new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};

export default function CheckInScreen() {
  const router = useRouter();
  const today = localDateOf(useToday());
  const { log, add } = useBodyLog();
  const [day, setDay] = useState(today);
  const [weight, setWeight] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [trouble, setTrouble] = useState<{ title: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const lastWeight = log?.find((entry) => entry.weightKg !== undefined)?.weightKg;

  const pick = async (camera: boolean) => {
    setTrouble(null);
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        return setTrouble({ title: "The camera is off for FytNova", body: "You can allow it in your phone's settings, or choose a photo you already have." });
      }
      const picked = camera ? await ImagePicker.launchCameraAsync(PICTURE) : await ImagePicker.launchImageLibraryAsync(PICTURE);
      if (!picked.canceled) setPhoto(picked.assets[0].uri);
    } catch {
      setTrouble({ title: "The photo could not be opened", body: "Please try another one." });
    }
  };

  const save = async () => {
    const weightKg = typedAmount(weight, 20, 400);
    const bodyFatPercent = typedAmount(bodyFat, 2, 60);
    if (weightKg === null) return setTrouble({ title: "Check the weight", body: "It should be a number from 20 to 400 kg." });
    if (bodyFatPercent === null) return setTrouble({ title: "Check the body fat", body: "It should be a number from 2 to 60%." });
    setTrouble(null);
    setBusy(true);
    try {
      await add({
        at: (day === today ? new Date() : new Date(`${day}T12:00:00`)).toISOString(),
        weightKg,
        bodyFatPercent,
        note: note.trim() || undefined,
        photo: photo ? await keepPhoto(photo) : undefined,
      });
      router.dismissTo("/progress-dashboard");
    } catch {
      setTrouble({ title: "Not saved", body: "Your phone could not save this. Please try again." });
      setBusy(false);
    }
  };

  const empty = !weight.trim() && !bodyFat.trim() && !note.trim() && !photo;
  return (
    <Screen
      header={<Header back />}
      title="Add a check-in."
      subtitle="Fill in what you like and leave the rest."
      footer={
        <>
          {trouble ? <Notice tone="warning" title={trouble.title} body={trouble.body} /> : null}
          <Button label="Save" disabled={empty} loading={busy} onPress={save} fullWidth />
        </>
      }
    >
      <Surface padding="md">
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <IconButton icon="chevron-left" label="The day before" onPress={() => setDay(shiftDate(day, -1))} />
          <Text variant="section" accessibilityLiveRegion="polite">{nameOfDay(day, today)}</Text>
          <IconButton icon="chevron-right" label="The day after" disabled={day >= today} onPress={() => setDay(shiftDate(day, 1))} />
        </View>
      </Surface>
      <TextField label="Weight (kg)" value={weight} onChange={setWeight} keyboardType="decimal-pad" maxLength={6} placeholder={lastWeight ? `Last time ${amountText(lastWeight, "kg")}` : undefined} />
      <TextField label="Body fat (%), if you measure it" value={bodyFat} onChange={setBodyFat} keyboardType="decimal-pad" maxLength={5} />
      <TextField label="Note" value={note} onChange={setNote} multiline maxLength={500} />
      <Text variant="label" tone="muted">Photo</Text>
      {photo ? <Image source={{ uri: photo }} accessibilityLabel="The photo you picked" resizeMode="cover" style={{ width: "100%", aspectRatio: 3 / 4, borderRadius: radius.lg }} /> : null}
      {photo ? (
        <Button label="Remove the photo" variant="ghost" onPress={() => setPhoto(null)} />
      ) : (
        <ButtonRow>
          <Button label="Take one" icon="photo-camera" variant="secondary" onPress={() => pick(true)} fullWidth />
          <Button label="Choose one" icon="photo-library" variant="secondary" onPress={() => pick(false)} fullWidth />
        </ButtonRow>
      )}
      <Text variant="caption" tone="muted">Photos stay on this phone. They are not backed up, and no AI looks at them.</Text>
    </Screen>
  );
}
