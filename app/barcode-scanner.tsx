/** Scans the barcode on a pack and looks the food up, to log it or to keep it in the pantry. */
import React, { useEffect, useRef, useState } from "react";
import { Alert, Dimensions, Linking, Platform, StatusBar, StyleSheet, Text as PlainText, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Button, ButtonRow, Divider, Empty, Header, IconButton, ListRow, Notice, Screen, Spinner, Surface, Text } from "@/components/ds";
import { PALETTES } from "@/constants/ui-colors";
import { space } from "@/design/tokens";
import { findProduct, forgetAllScans, forgetScan, loadScans, rememberScan, type Product, type Scan } from "@/lib/nutrition/barcode";
import { hasCalories } from "@/lib/nutrition/diary";
import { addFavourite, isFavourite, loadFavourites, type FavouriteFood } from "@/lib/nutrition/favourites";
import { amountText } from "@/lib/nutrition/food-entry";
import { usePantry, type PantryCategory } from "@/lib/pantry-context";

const TITLE = "Scan a barcode";
const FRAME_WIDTH = Dimensions.get("window").width * 0.7;

/** Words in a product's name that say where it belongs. The first match counts. */
const CATEGORY_WORDS: [PantryCategory, RegExp][] = [
  ["Proteins", /chicken|beef|pork|fish|salmon|tuna|turkey|lamb|shrimp|protein|meat|sausage/],
  ["Dairy", /milk|cheese|yogurt|butter|cream|dairy/],
  ["Grains & Carbs", /bread|cereal|pasta|rice|flour|oat|wheat|corn|cracker|chip|cookie|cake/],
  ["Vegetables", /vegetable|salad|broccoli|carrot|spinach|tomato|onion|pepper|bean|pea/],
  ["Fruits", /fruit|apple|banana|berry|orange|grape|mango|juice/],
  ["Condiments & Spices", /sauce|spice|vinegar|mustard|ketchup|herb|seasoning|salt|garlic|honey/],
  ["Oils & Fats", /oil|margarine|lard/],
  ["Beverages", /water|soda|coffee|tea|drink|beverage|beer|wine/],
];
/** A first guess, which can be changed in the pantry. */
const SHELF_LIFE_DAYS: Partial<Record<PantryCategory, number>> = {
  Proteins: 3,
  Dairy: 7,
  "Grains & Carbs": 90,
  Vegetables: 5,
  Fruits: 5,
  "Condiments & Spices": 180,
  "Oils & Fats": 180,
};

function mapCategoryToPantry(name: string): PantryCategory {
  return CATEGORY_WORDS.find(([, words]) => words.test(name.toLowerCase()))?.[0] ?? "Other";
}

type Result = Product | { barcode: string; problem: "unknown" | "failed" };

export default function BarcodeScannerScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const busy = useRef(false); // The camera reports the same barcode many times a second.
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<Scan[]>([]);

  useEffect(() => {
    loadScans().then(setHistory);
  }, []);

  const lookUp = async (barcode: string) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    if (Platform.OS !== "web") {
      const Haptics = await import("expo-haptics");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    const found = await findProduct(barcode);
    setResult(typeof found === "string" ? { barcode, problem: found } : found);
    setLoading(false);
    busy.current = false;
    if (typeof found !== "string") rememberScan(found).then(setHistory, () => {});
  };

  const handleScanAgain = () => {
    setResult(null);
    setShowHistory(false);
  };
  const enterByHand = () => router.replace("/log-meal" as never);

  if (loading) {
    return (
      <Screen header={<Header title={TITLE} back />}>
        <View style={{ alignItems: "center", gap: space.md, paddingVertical: space.huge }}>
          <Spinner size="large" label="" />
          <Text tone="muted">Looking it up</Text>
        </View>
      </Screen>
    );
  }

  if (result && "problem" in result) {
    const failed = result.problem === "failed";
    return (
      <Screen header={<Header title={TITLE} back />}>
        <Empty
          icon={failed ? "wifi-off" : "search-off"}
          title={failed ? "Could not look it up" : "Not in the food database"}
          body={failed ? "This needs a connection." : `Nobody has added ${result.barcode} yet.`}
        />
        <Button label="Enter it by hand" onPress={enterByHand} fullWidth />
        {failed ? <Button label="Try again" variant="secondary" icon="refresh" onPress={() => lookUp(result.barcode)} fullWidth /> : null}
        <Button label="Scan another" variant="secondary" icon="qr-code-scanner" onPress={handleScanAgain} fullWidth />
      </Screen>
    );
  }

  if (result) return <ProductFound key={result.barcode} product={result} onScanAgain={handleScanAgain} />;

  if (showHistory) {
    return (
      <Screen header={<Header title="Scan history" back onBack={() => setShowHistory(false)} />}>
        {history.length === 0 ? (
          <Empty icon="history" title="Nothing scanned yet" />
        ) : (
          <>
            <Surface padding="md">
              {history.map((scan, i) => {
                const { barcode, food } = scan;
                const name = food?.name ?? scan.name ?? barcode;
                return (
                  <React.Fragment key={barcode}>
                    {i > 0 ? <Divider /> : null}
                    <View style={{ flexDirection: "row", alignItems: "center" }}>
                      <View style={{ flex: 1 }}>
                        <ListRow
                          title={name}
                          subtitle={food ? [amountText(food.amount), hasCalories(food) && `${Math.round(food.calories)} kcal`].filter(Boolean).join(" · ") : "Look it up again"}
                          onPress={() => (food ? setResult({ barcode, food }) : lookUp(barcode))}
                        />
                      </View>
                      <IconButton icon="close" label={`Remove ${name}`} onPress={() => forgetScan(barcode).then(setHistory, () => {})} />
                    </View>
                  </React.Fragment>
                );
              })}
            </Surface>
            <Button
              label="Clear history"
              variant="ghost"
              destructive
              onPress={() =>
                Alert.alert("Clear your scan history?", undefined, [
                  { text: "Cancel", style: "cancel" },
                  { text: "Clear", style: "destructive", onPress: () => forgetAllScans().then(setHistory, () => {}) },
                ])
              }
              fullWidth
            />
          </>
        )}
      </Screen>
    );
  }

  if (!permission) return <Screen header={<Header title={TITLE} back />}>{null}</Screen>;

  if (!permission.granted) {
    return (
      <Screen header={<Header title={TITLE} back />}>
        <Empty icon="photo-camera" title="May FytNova use the camera?" body="It reads the barcode. No picture is kept." />
        <Button label={permission.canAskAgain ? "Allow the camera" : "Open phone settings"} onPress={permission.canAskAgain ? requestPermission : () => Linking.openSettings()} fullWidth />
        <Button label="Enter it by hand" variant="secondary" onPress={enterByHand} fullWidth />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: PALETTES.dark.bg }}>
      <StatusBar barStyle="light-content" />
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        enableTorch={torchOn}
        barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "itf14"] }}
        onBarcodeScanned={({ data }) => lookUp(data)}
      />
      <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
        <View style={styles.topBar}>
          <CameraButton icon="close" label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/meals"))} />
          <View style={{ flex: 1 }} />
          <CameraButton icon="history" label="Scan history" onPress={() => setShowHistory(true)} />
          <CameraButton icon={torchOn ? "flash-on" : "flash-off"} label={torchOn ? "Turn the light off" : "Turn the light on"} onPress={() => setTorchOn(!torchOn)} />
        </View>
        <View style={styles.middle} pointerEvents="none">
          <View style={styles.frame} />
        </View>
        <View style={styles.bottomBar} pointerEvents="none">
          <PlainText style={styles.hint}>Hold the barcode inside the frame.</PlainText>
        </View>
      </View>
    </View>
  );
}

function CameraButton({ icon, label, onPress }: { icon: keyof typeof MaterialIcons.glyphMap; label: string; onPress: () => void }) {
  return (
    <View style={styles.button}>
      <IconButton icon={icon} label={label} color={PALETTES.dark.fg} onPress={onPress} />
    </View>
  );
}

function ProductFound({ product, onScanAgain }: { product: Product; onScanAgain: () => void }) {
  const router = useRouter();
  const { addItem } = usePantry();
  const { barcode, food } = product;
  const [favourites, setFavourites] = useState<FavouriteFood[]>([]);
  const [inPantry, setInPantry] = useState<PantryCategory | null>(null);
  const [failed, setFailed] = useState(false);
  const saved = isFavourite(favourites, food.name);

  useEffect(() => {
    loadFavourites().then(setFavourites);
  }, []);

  const addToPantry = async () => {
    const category = mapCategoryToPantry(food.name);
    const expires = new Date();
    expires.setDate(expires.getDate() + (SHELF_LIFE_DAYS[category] ?? 30));
    await addItem({ name: food.name, category, source: "manual", expiresAt: expires.toISOString() });
    setInPantry(category);
  };

  const numbers = [
    { label: "kcal", value: hasCalories(food) ? Math.round(food.calories).toLocaleString("en-GB") : "–" },
    { label: "Protein", value: `${Math.round(food.protein)} g` },
    { label: "Carbs", value: `${Math.round(food.carbs)} g` },
    { label: "Fat", value: `${Math.round(food.fat)} g` },
  ];

  return (
    <Screen
      header={<Header title={TITLE} back />}
      footer={<Button label="Log it" onPress={() => router.replace({ pathname: "/log-meal", params: { food: JSON.stringify(food) } } as never)} fullWidth />}
    >
      <Text variant="section">{food.name}</Text>
      <Surface style={{ gap: space.md }}>
        <Text variant="label" tone="muted">{`In ${amountText(food.amount)}`}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
          {numbers.map(({ label, value }) => (
            <View key={label} accessible accessibilityLabel={`${value} ${label}`} style={{ flexGrow: 1, minWidth: 64 }}>
              <Text variant="section">{value}</Text>
              <Text variant="caption" tone="muted">{label}</Text>
            </View>
          ))}
        </View>
      </Surface>
      {failed ? <Notice tone="warning" title="Not saved" body="Your phone could not save this. Please try again." /> : null}
      {inPantry ? <Notice tone="success" title="In your pantry" body={`Under ${inPantry}. The use-by date is a guess, so check it there.`} /> : null}
      <ButtonRow>
        <Button label="Add to pantry" icon="kitchen" variant="secondary" disabled={!!inPantry} onPress={() => addToPantry().catch(() => setFailed(true))} fullWidth />
        <Button
          label="Favourite"
          accessibilityLabel={saved ? "In your favourites" : "Add to your favourites"}
          icon={saved ? "star" : "star-outline"}
          variant="secondary"
          disabled={saved}
          onPress={() => addFavourite({ ...food, mealType: "snack", source: "barcode", barcode }).then(setFavourites, () => setFailed(true))}
          fullWidth
        />
      </ButtonRow>
      <Button label="Scan another" icon="qr-code-scanner" variant="ghost" onPress={onScanAgain} fullWidth />
    </Screen>
  );
}

/** On top of the camera picture, so the same in the light and the dark theme. */
const styles = StyleSheet.create({
  topBar: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingTop: Platform.OS === "ios" ? 60 : 40, paddingHorizontal: space.lg },
  button: { borderRadius: 24, backgroundColor: "rgba(0,0,0,0.5)" },
  middle: { flex: 1, alignItems: "center", justifyContent: "center" },
  frame: { width: FRAME_WIDTH, height: FRAME_WIDTH * 0.6, borderWidth: 3, borderRadius: 8, borderColor: PALETTES.dark.gold },
  bottomBar: { paddingHorizontal: space.xl, paddingBottom: space.huge },
  hint: { padding: space.lg, borderRadius: 16, overflow: "hidden", backgroundColor: "rgba(11,20,38,0.85)", color: PALETTES.dark.fg, fontSize: 16, fontFamily: "DMSans_600SemiBold", textAlign: "center" },
});
