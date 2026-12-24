/** Progress photos: look back, and compare any two. */
import React, { useMemo, useRef, useState } from "react";
import { Image, View } from "react-native";
import { useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { Button, Chip, Empty, Header, Notice, PressableScale, Screen, Sheet, Text } from "@/components/ds";
import { BeforeAfter } from "@/components/progress/before-after";
import { dayText } from "@/components/progress/trend-chart";
import { UI } from "@/constants/ui-colors";
import { radius, space } from "@/design/tokens";
import { useAuth } from "@/hooks/use-auth";
import type { BodyEntry } from "@/lib/progress/body-log";
import { photoUri } from "@/lib/progress/photo-files";
import { useBodyLog } from "@/lib/progress/use-body-log";
import { useBodyScans } from "@/lib/progress/use-body-scans";
import { useThemeScheme } from "@/lib/theme-provider";
import { trpc } from "@/lib/trpc";

interface Shot {
  key: string;
  uri: string;
  at: number;
  date: string;
  /** Missing for photos an older version stored online. Those can't be deleted one by one yet. */
  entry?: BodyEntry;
}

type Side = "left" | "right";

const shotOf = (key: string, uri: string, when: string | Date, entry?: BodyEntry): Shot => {
  const at = new Date(when).getTime();
  return { key, uri, at, date: dayText(at), entry };
};

/** Every photo, oldest first: check-ins, photos in the account and earlier scans. Null while the phone's own are loading. */
function useShots(log: BodyEntry[] | null): Shot[] | null {
  const { isAuthenticated } = useAuth({ autoFetch: false });
  const { data: inAccount } = trpc.progress.getAll.useQuery(undefined, { enabled: isAuthenticated });
  const scans = useBodyScans();
  return useMemo(() => {
    if (!log) return null;
    const mine = log.flatMap((entry) => (entry.photo ? [shotOf(entry.id, photoUri(entry.photo), entry.at, entry)] : []));
    const others = [
      ...(inAccount ?? []).map((photo) => ({ key: `photo-${photo.id}`, uri: photo.photoUrl, when: photo.createdAt })),
      ...scans.map((scan) => ({ key: `scan-${scan.date}`, uri: scan.photoUrl, when: scan.date })),
    ];
    const known = new Set(mine.map(({ uri }) => uri));
    for (const { key, uri, when } of others) {
      if (!uri || known.has(uri)) continue;
      known.add(uri);
      mine.push(shotOf(key, uri, when));
    }
    return mine.sort((a, b) => a.at - b.at);
  }, [inAccount, log, scans]);
}

export default function ProgressPhotosScreen() {
  const router = useRouter();
  const { log, removePhoto } = useBodyLog();
  const shots = useShots(log);
  const [picked, setPicked] = useState<Partial<Record<Side, string>>>({});
  const [side, setSide] = useState<Side>("left");
  const [deleting, setDeleting] = useState<BodyEntry | null>(null);
  const add = () => router.push("/progress-checkin");

  if (!shots) return <Screen header={<Header back />} title="Progress photos.">{null}</Screen>;
  if (shots.length === 0) {
    return (
      <Screen header={<Header back />} title="Progress photos.">
        <Empty icon="photo-library" title="No photos yet" body="Photos you add stay on this phone. No AI looks at them." action={{ label: "Add a photo", onPress: add }} />
      </Screen>
    );
  }
  const left = shots.find(({ key }) => key === picked.left) ?? shots[0];
  const right = shots.find(({ key }) => key === picked.right) ?? shots[shots.length - 1];
  const active = side === "left" ? left : right;
  const pair = shots.length > 1;
  return (
    <Screen header={<Header back />} title="Progress photos." footer={<Button label="Add a photo" icon="add-a-photo" onPress={add} fullWidth />}>
      {pair ? <Comparison left={left} right={right} /> : <Image source={{ uri: left.uri }} accessibilityLabel={`Photo of ${left.date}`} resizeMode="cover" style={{ width: "100%", aspectRatio: 3 / 4, borderRadius: radius.lg }} />}
      {pair ? (
        <View accessibilityRole="radiogroup" accessibilityLabel="Which side to change" style={{ flexDirection: "row", gap: space.sm }}>
          <Chip role="radio" label={`Left: ${left.date}`} selected={side === "left"} onPress={() => setSide("left")} />
          <Chip role="radio" label={`Right: ${right.date}`} selected={side === "right"} onPress={() => setSide("right")} />
        </View>
      ) : null}
      {pair ? <Text variant="label" tone="muted">{`Tap a photo to put it on the ${side}.`}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {[...shots].reverse().map((shot) => (
          <Thumbnail key={shot.key} shot={shot} selected={shot === active} onPress={() => setPicked({ ...picked, [side]: shot.key })} />
        ))}
      </View>
      {active.entry ? (
        <Button label={`Delete the photo of ${active.date}`} variant="ghost" destructive onPress={() => setDeleting(active.entry ?? null)} />
      ) : (
        <Text variant="caption" tone="muted">{`An older version stored the photo of ${active.date} online. It can't be deleted by itself yet.`}</Text>
      )}
      <DeleteSheet entry={deleting} onClose={() => setDeleting(null)} onDelete={removePhoto} />
    </Screen>
  );
}

function Comparison({ left, right }: { left: Shot; right: Shot }) {
  const picture = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const share = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const file = await captureRef(picture, { format: "png", quality: 1, result: "tmpfile" });
      await Sharing.shareAsync(file, { mimeType: "image/png", UTI: "public.png", dialogTitle: "Share these photos" });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <View ref={picture} collapsable={false}>
        <BeforeAfter left={left} right={right} />
      </View>
      {failed ? <Notice tone="warning" title="The picture could not be shared" body="Sharing may not be available on this device." /> : null}
      <Button label="Share this picture" icon="ios-share" variant="secondary" loading={busy} onPress={share} />
    </>
  );
}

function Thumbnail({ shot, selected, onPress }: { shot: Shot; selected: boolean; onPress: () => void }) {
  "use no memo"; // colours come from a mutable palette, so skip compiler caching
  useThemeScheme(); // re-render with the new palette when the theme changes
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={`Photo of ${shot.date}`} style={{ width: 100, gap: space.xs }}>
      <Image source={{ uri: shot.uri }} resizeMode="cover" style={{ width: 100, height: 132, borderRadius: radius.md, borderWidth: 3, borderColor: selected ? UI.selected : "transparent", backgroundColor: UI.surface }} />
      <Text variant="caption" tone={selected ? "default" : "muted"} align="center">{shot.date}</Text>
    </PressableScale>
  );
}

function DeleteSheet({ entry, onClose, onDelete }: { entry: BodyEntry | null; onClose: () => void; onDelete: (entry: BodyEntry) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const close = () => {
    setFailed(false);
    onClose();
  };
  const confirm = async () => {
    if (!entry) return;
    setBusy(true);
    setFailed(false);
    try {
      await onDelete(entry);
      close();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const online = entry?.photo?.startsWith("http");
  return (
    <Sheet visible={entry !== null} onClose={close} title="Delete this photo?">
      <Text tone="muted">
        {online
          ? "It disappears from the app. An older version also stored it online, and we can't delete that copy yet."
          : "It is deleted from this phone. There is no other copy in FytNova."}
      </Text>
      {failed ? <Notice tone="warning" title="It was not deleted" body="It is still here. Please try again later." /> : null}
      <Button label="Delete" variant="secondary" destructive loading={busy} onPress={confirm} fullWidth />
      <Button label="Keep it" variant="ghost" disabled={busy} onPress={close} fullWidth />
    </Sheet>
  );
}
