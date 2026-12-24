import React, { useState, useCallback, useMemo } from "react";
import {
  ScrollView, Text, View, TouchableOpacity, TextInput, Alert, ActivityIndicator,
  FlatList, Modal, Platform, ImageBackground, Linking,
} from "react-native";
import ReAnimated, { FadeInDown } from "react-native-reanimated";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { ScreenContainer } from "@/components/screen-container";
import { useRouter } from "expo-router";
import { useAuth } from "@/hooks/use-auth";
import { useGuestAuth } from "@/lib/guest-auth";
import { usePantry, PANTRY_CATEGORIES, COMMON_PANTRY_ITEMS, CATEGORY_ICONS, type PantryItem, type PantryCategory, type AISuggestedMeal, type ShoppingSuggestion, type CookedMeal, type PantryUsageEntry } from "@/lib/pantry-context";
import { useCalories } from "@/lib/calorie-context";
import { trpc } from "@/lib/trpc";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { shareShoppingListAsText, exportShoppingListPdf, type ShoppingExportItem } from "@/lib/shopping-pdf";
import { EmptyState, EMPTY_STATES } from "@/components/empty-state";
import { a11yButton, a11yHeader, a11yImage, a11yProgress, a11ySwitch, A11Y_LABELS } from "@/lib/accessibility";
import { UI } from "@/constants/ui-colors";

const PANTRY_BG = "https://d2xsxph8kpxj0f.cloudfront.net/310519663430072618/TCxddYfhYS3he4wae2YPUE/golden-pantry-bg-NX2jKAH9PuCVwSuoatLKxc.webp";

type ViewMode = "inventory" | "add" | "suggestions" | "shopping" | "cookagain" | "report";

export default function PantryScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { isGuest } = useGuestAuth();
  const canUse = isAuthenticated || isGuest;
  const { items, addItem, addItems, removeItem, clearAll, getItemsByCategory, getExpiringItems, cookedMeals, logCookedMeal, getCookAgainMeals, usageLog, logUsage, getWeeklyReport } = usePantry();
  const { calorieGoal, macroTargets } = useCalories();

  const [viewMode, setViewMode] = useState<ViewMode>("inventory");
  // Add item state
  const [newItemName, setNewItemName] = useState("");
  const [newItemCategory, setNewItemCategory] = useState<PantryCategory>("Other");
  const [newItemQuantity, setNewItemQuantity] = useState("");
  const [newItemUnit, setNewItemUnit] = useState("");
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(true);
  // AI scan state
  const [scanning, setScanning] = useState(false);
  const [scannedItems, setScannedItems] = useState<{ name: string; category: PantryCategory }[]>([]);
  const [showScanResults, setShowScanResults] = useState(false);
  // AI meal suggestions
  const [suggestedMeals, setSuggestedMeals] = useState<AISuggestedMeal[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  // Shopping suggestions
  const [shoppingSuggestions, setShoppingSuggestions] = useState<ShoppingSuggestion[]>([]);
  const [loadingShopping, setLoadingShopping] = useState(false);
  // Expanded meal card
  const [expandedMealIdx, setExpandedMealIdx] = useState<number | null>(null);
  // Edit item modal
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);
  // FIX: Pending items from AI scan — shown in review modal before committing
  const [pendingScanItems, setPendingScanItems] = useState<
    { name: string; category: PantryCategory; checked: boolean }[]
  >([]);
  const [showScanReview, setShowScanReview] = useState(false);

  const uploadPhoto = trpc.upload.photo.useMutation();

  const grouped = useMemo(() => getItemsByCategory(), [items]);
  const expiringItems = useMemo(() => getExpiringItems(3), [items]);
  const nonEmptyCategories = useMemo(() => PANTRY_CATEGORIES.filter(c => grouped[c]?.length > 0), [grouped]);

  // Load user dietary preference and goal from AsyncStorage
  const [userGoal, setUserGoal] = useState("build_muscle");
  const [userDiet, setUserDiet] = useState("omnivore");
  React.useEffect(() => {
    AsyncStorage.getItem("@user_profile").then(raw => {
      if (raw) {
        try {
          const p = JSON.parse(raw);
          if (p.goal) setUserGoal(p.goal);
          if (p.dietaryPreference) setUserDiet(p.dietaryPreference);
        } catch {}
      }
    });
  }, []);

  // ── AI Scan Pantry Photo ──
  const handleAIScan = useCallback(async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.7,
        base64: false,
      });
      if (result.canceled || !result.assets?.[0]) return;
      setScanning(true);
      const uri = result.assets[0].uri;
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      // Upload to S3
      const { url: photoUrl } = await uploadPhoto.mutateAsync({ base64, mimeType: "image/jpeg" });
      // Call AI to identify items
      const aiResponse = await fetch(`${Platform.OS === "web" ? "" : "http://127.0.0.1:3000"}/api/trpc/pantry.scanPhoto`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ json: { photoUrl } }),
      }).catch(() => null);
      if (aiResponse?.ok) {
        const data = await aiResponse.json();
        // AFTER (fixed — shows review modal first):
        const rawItems = data?.result?.data?.json?.items ?? [];
        setPendingScanItems(
          rawItems.map((item: { name: string; category: PantryCategory }) => ({ ...item, checked: true }))
        );
        setShowScanReview(true);
        // Do NOT call addItem here — wait for user confirmation
      } else {
        Alert.alert("Scan Failed", "Could not identify items. Try adding them manually.");
      }
    } catch (e) {
      Alert.alert("Error", "Failed to scan pantry photo.");
    } finally {
      setScanning(false);
    }
  }, [uploadPhoto]);

  // ── Add scanned items to pantry ──
  const handleAddScannedItems = useCallback(async () => {
    await addItems(scannedItems.map(item => ({
      name: item.name,
      category: item.category,
      source: "ai-scan" as const,
    })));
    setScannedItems([]);
    setShowScanResults(false);
    setViewMode("inventory");
    Alert.alert("Added", `${scannedItems.length} items added to your pantry.`);
  }, [scannedItems, addItems]);

  // ── Manual add ──
  const handleManualAdd = useCallback(async () => {
    if (!newItemName.trim()) return;
    await addItem({
      name: newItemName.trim(),
      category: newItemCategory,
      quantity: newItemQuantity ? parseFloat(newItemQuantity) : undefined,
      unit: newItemUnit || undefined,
      source: "manual",
    });
    setNewItemName("");
    setNewItemQuantity("");
    setNewItemUnit("");
    Alert.alert("Added", `${newItemName.trim()} added to your pantry.`);
  }, [newItemName, newItemCategory, newItemQuantity, newItemUnit, addItem]);

  // ── AI Meal Suggestions ──
  const handleGetSuggestions = useCallback(async () => {
    if (items.length === 0) {
      Alert.alert("Empty Pantry", "Add some items to your pantry first so AI can suggest meals.");
      return;
    }
    setLoadingSuggestions(true);
    setSuggestedMeals([]);
    setViewMode("suggestions");
    try {
      const pantryList = items.map(i => i.name).join(", ");
      // Use the tRPC endpoint
      const response = await fetch(`${Platform.OS === "web" ? "" : "http://127.0.0.1:3000"}/api/trpc/pantry.suggestMeals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ json: {
          pantryItems: pantryList,
          calorieGoal: calorieGoal || 2000,
          proteinGoal: macroTargets?.protein || 150,
          carbsGoal: macroTargets?.carbs || 250,
          fatGoal: macroTargets?.fat || 65,
          dietaryPreference: userDiet,
          fitnessGoal: userGoal,
        }}),
      });
      if (response.ok) {
        const data = await response.json();
        const meals = data?.result?.data?.json?.meals ?? [];
        setSuggestedMeals(meals);
      } else {
        // Fallback: generate locally with basic logic
        generateFallbackSuggestions();
      }
    } catch {
      generateFallbackSuggestions();
    } finally {
      setLoadingSuggestions(false);
    }
  }, [items, calorieGoal, macroTargets, userDiet, userGoal]);

  // ── Smart Shopping Suggestions ──
  const handleGetShopping = useCallback(async () => {
    if (items.length === 0) {
      Alert.alert("Empty Pantry", "Add some items first so AI can suggest what else you need.");
      return;
    }
    setLoadingShopping(true);
    setShoppingSuggestions([]);
    setViewMode("shopping");
    try {
      const pantryList = items.map(i => i.name).join(", ");
      const response = await fetch(`${Platform.OS === "web" ? "" : "http://127.0.0.1:3000"}/api/trpc/pantry.suggestShopping`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ json: {
          pantryItems: pantryList,
          calorieGoal: calorieGoal || 2000,
          proteinGoal: macroTargets?.protein || 150,
          carbsGoal: macroTargets?.carbs || 250,
          fatGoal: macroTargets?.fat || 65,
          dietaryPreference: userDiet,
          fitnessGoal: userGoal,
        }}),
      });
      if (response.ok) {
        const data = await response.json();
        const suggestions = data?.result?.data?.json?.suggestions ?? [];
        setShoppingSuggestions(suggestions);
      } else {
        generateFallbackShopping();
      }
    } catch {
      generateFallbackShopping();
    } finally {
      setLoadingShopping(false);
    }
  }, [items, calorieGoal, macroTargets, userDiet, userGoal]);

  // ── Fallback suggestions when server is unavailable ──
  const generateFallbackSuggestions = () => {
    const proteins = items.filter(i => i.category === "Proteins").map(i => i.name);
    const carbs = items.filter(i => i.category === "Grains & Carbs").map(i => i.name);
    const vegs = items.filter(i => i.category === "Vegetables").map(i => i.name);
    const meals: AISuggestedMeal[] = [];
    if (proteins.length > 0 && carbs.length > 0) {
      meals.push({
        name: `${proteins[0]} with ${carbs[0]}`,
        description: `A simple, protein-rich meal using what you have.`,
        ingredients: [
          { name: proteins[0], fromPantry: true, quantity: "150g" },
          { name: carbs[0], fromPantry: true, quantity: "1 serving" },
          ...(vegs.length > 0 ? [{ name: vegs[0], fromPantry: true, quantity: "1 cup" }] : []),
        ],
        missingIngredients: [],
        estimatedCalories: 450,
        estimatedProtein: 35,
        estimatedCarbs: 40,
        estimatedFat: 15,
        prepTime: "20 min",
        instructions: [`Season and cook ${proteins[0]}`, `Prepare ${carbs[0]} as a side`, vegs.length > 0 ? `Steam or sauté ${vegs[0]}` : "Add a side salad if available", "Plate and enjoy"],
      });
    }
    if (proteins.length > 1) {
      meals.push({
        name: `${proteins[1]} Stir-Fry`,
        description: `Quick stir-fry with available ingredients.`,
        ingredients: [
          { name: proteins[1], fromPantry: true, quantity: "150g" },
          ...(vegs.slice(0, 2).map(v => ({ name: v, fromPantry: true, quantity: "1/2 cup" }))),
          { name: "Soy Sauce", fromPantry: items.some(i => i.name.toLowerCase().includes("soy")), quantity: "1 tbsp" },
        ],
        missingIngredients: items.some(i => i.name.toLowerCase().includes("soy")) ? [] : ["Soy Sauce"],
        estimatedCalories: 380,
        estimatedProtein: 30,
        estimatedCarbs: 20,
        estimatedFat: 18,
        prepTime: "15 min",
        instructions: ["Slice protein into strips", "Heat oil in a wok or large pan", "Stir-fry protein until cooked", "Add vegetables and cook 3-4 min", "Season with soy sauce and serve"],
      });
    }
    if (meals.length === 0) {
      meals.push({
        name: "Simple Pantry Bowl",
        description: "A basic bowl using your available ingredients.",
        ingredients: items.slice(0, 3).map(i => ({ name: i.name, fromPantry: true, quantity: "1 serving" })),
        missingIngredients: [],
        estimatedCalories: 350,
        estimatedProtein: 20,
        estimatedCarbs: 35,
        estimatedFat: 12,
        prepTime: "15 min",
        instructions: ["Prepare each ingredient", "Combine in a bowl", "Season to taste"],
      });
    }
    setSuggestedMeals(meals);
  };

  const generateFallbackShopping = () => {
    const hasProtein = items.some(i => i.category === "Proteins");
    const hasCarbs = items.some(i => i.category === "Grains & Carbs");
    const hasVeg = items.some(i => i.category === "Vegetables");
    const suggestions: ShoppingSuggestion[] = [];
    if (!hasProtein) {
      suggestions.push({ name: "Chicken Breast", category: "Proteins", reason: "Essential protein source for muscle building and recovery", estimatedCost: "$5-8", mealsItEnables: ["Grilled Chicken Bowl", "Chicken Stir-Fry", "Chicken Salad"], priority: "essential" });
      suggestions.push({ name: "Eggs", category: "Proteins", reason: "Versatile, affordable protein — great for any meal", estimatedCost: "$3-5", mealsItEnables: ["Scrambled Eggs", "Omelette", "Egg Fried Rice"], priority: "essential" });
    }
    if (!hasCarbs) {
      suggestions.push({ name: "Rice", category: "Grains & Carbs", reason: "Affordable staple carb that pairs with everything", estimatedCost: "$2-4", mealsItEnables: ["Chicken & Rice", "Stir-Fry Bowl", "Rice Pudding"], priority: "essential" });
    }
    if (!hasVeg) {
      suggestions.push({ name: "Broccoli", category: "Vegetables", reason: "Nutrient-dense, high in fibre and vitamins", estimatedCost: "$2-3", mealsItEnables: ["Chicken & Broccoli", "Stir-Fry", "Steamed Veg Side"], priority: "recommended" });
      suggestions.push({ name: "Spinach", category: "Vegetables", reason: "Iron-rich leafy green, great raw or cooked", estimatedCost: "$2-3", mealsItEnables: ["Smoothie", "Salad", "Sautéed Spinach"], priority: "recommended" });
    }
    if (suggestions.length === 0) {
      suggestions.push({ name: "Greek Yogurt", category: "Dairy", reason: "High-protein snack, great for post-workout recovery", estimatedCost: "$4-6", mealsItEnables: ["Yogurt Parfait", "Smoothie", "Protein Snack"], priority: "nice-to-have" });
    }
    setShoppingSuggestions(suggestions);
  };

  // ── Log suggested meal to calorie tracker ──
  const { addMeal } = useCalories();
  const handleLogMeal = useCallback((meal: AISuggestedMeal) => {
    addMeal({
      name: meal.name,
      mealType: "lunch",
      calories: meal.estimatedCalories,
      protein: meal.estimatedProtein,
      carbs: meal.estimatedCarbs,
      fat: meal.estimatedFat,
    });
    // Also track in Cook Again history
    logCookedMeal(meal);
    // Log pantry usage for ingredients from pantry
    meal.ingredients.filter(i => i.fromPantry).forEach(i => {
      logUsage({ itemName: i.name, action: "used" });
    });
    Alert.alert("Logged", `${meal.name} added to your meal log and Cook Again history.`);
  }, [addMeal, logCookedMeal, logUsage]);

  // Cook Again handler
  const handleCookAgain = useCallback((cookedMeal: CookedMeal) => {
    handleLogMeal(cookedMeal.meal);
  }, [handleLogMeal]);

  // Weekly report data
  const weeklyReport = useMemo(() => getWeeklyReport(), [getWeeklyReport]);

  // Waste reduction tips
  const WASTE_TIPS = [
    "Store herbs in a glass of water in the fridge to keep them fresh 2x longer.",
    "Freeze overripe bananas for smoothies instead of throwing them away.",
    "Use vegetable scraps (onion skins, carrot tops) to make homemade stock.",
    "Plan your meals for the week before shopping to buy only what you need.",
    "Store bread in the freezer and toast slices as needed to prevent mould.",
    "Use the FIFO method: First In, First Out. Move older items to the front.",
    "Wilting greens? Blend them into smoothies, pesto, or soups.",
    "Check your fridge temperature — 1-4°C is optimal for food preservation.",
  ];

  // ── Render ──
  return (
    <View style={{ flex: 1, backgroundColor: UI.bg }}>
      {/* Hero Header */}
      <View style={{ width: "100%", height: 130, overflow: "hidden" }}>
        <ImageBackground source={{ uri: PANTRY_BG }} style={{ width: "100%", height: 200 }} resizeMode="cover" />
        <View style={{ position: "absolute", inset: 0, backgroundColor: "rgba(11,20,38,0.72)", justifyContent: "flex-end", padding: 20, paddingTop: 52 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ position: "absolute", top: 52, left: 16 }}>
            <MaterialIcons name="arrow-back" size={24} color={UI.fg} />
          </TouchableOpacity>
          <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 12, letterSpacing: 1 }}>SMART KITCHEN</Text>
          <Text style={{ color: UI.fg, fontFamily: "BarlowCondensed_800ExtraBold_Italic", fontSize: 26, letterSpacing: -0.5 }}>My Pantry</Text>
        </View>
      </View>

      {/* Tab Selector */}
      <View style={{ flexDirection: "row", paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {([
          { key: "inventory" as ViewMode, label: "Inventory", icon: "inventory-2" as const },
          { key: "add" as ViewMode, label: "Add Items", icon: "add-circle-outline" as const },
          { key: "suggestions" as ViewMode, label: "AI Meals", icon: "auto-awesome" as const },
          { key: "cookagain" as ViewMode, label: "Cook Again", icon: "replay" as const },
          { key: "shopping" as ViewMode, label: "Shopping", icon: "shopping-cart" as const },
          { key: "report" as ViewMode, label: "Weekly Report", icon: "assessment" as const },
        ]).map(tab => (
          <TouchableOpacity
            key={tab.key}
            onPress={() => {
              if (tab.key === "suggestions") handleGetSuggestions();
              else if (tab.key === "shopping") handleGetShopping();
              else setViewMode(tab.key);
            }}
            style={{
              flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4,
              paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12,
              backgroundColor: viewMode === tab.key ? UI.goldAlpha12 : UI.goldAlpha4,
              borderWidth: 1, borderColor: viewMode === tab.key ? UI.goldAlpha30 : UI.dim,
            }}
          >
            <MaterialIcons name={tab.icon} size={16} color={viewMode === tab.key ? UI.gold : UI.secondaryLight} />
            <Text style={{ color: viewMode === tab.key ? UI.gold : UI.secondaryLight, fontFamily: "DMSans_600SemiBold", fontSize: 10 }}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        {/* ═══ INVENTORY VIEW ═══ */}
        {viewMode === "inventory" && (
          <View style={{ gap: 16 }}>
            {/* Stats bar */}
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1, backgroundColor: UI.surface, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: UI.goldAlpha10 }}>
                <Text style={{ color: UI.secondaryLight, fontSize: 10, fontFamily: "DMSans_700Bold" }}>TOTAL ITEMS</Text>
                <Text style={{ color: UI.gold3, fontSize: 22, fontFamily: "BarlowCondensed_800ExtraBold_Italic" }}>{items.length}</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: UI.surface, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: UI.goldAlpha10 }}>
                <Text style={{ color: UI.secondaryLight, fontSize: 10, fontFamily: "DMSans_700Bold" }}>CATEGORIES</Text>
                <Text style={{ color: UI.gold3, fontSize: 22, fontFamily: "BarlowCondensed_800ExtraBold_Italic" }}>{nonEmptyCategories.length}</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: expiringItems.length > 0 ? "rgba(255,141,152,0.08)" : UI.surface, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: expiringItems.length > 0 ? "rgba(255,141,152,0.20)" : UI.goldAlpha10 }}>
                <Text style={{ color: expiringItems.length > 0 ? UI.red : UI.secondaryLight, fontSize: 10, fontFamily: "DMSans_700Bold" }}>EXPIRING</Text>
                <Text style={{ color: expiringItems.length > 0 ? UI.danger : UI.gold3, fontSize: 22, fontFamily: "BarlowCondensed_800ExtraBold_Italic" }}>{expiringItems.length}</Text>
              </View>
            </View>

            {/* Expiring soon warning */}
            {expiringItems.length > 0 && (
              <View style={{ backgroundColor: "rgba(255,141,152,0.06)", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "rgba(255,141,152,0.15)" }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 }}>
                  <MaterialIcons name="warning" size={16} color={UI.red} />
                  <Text style={{ color: UI.danger, fontFamily: "DMSans_700Bold", fontSize: 13 }}>Expiring Soon</Text>
                </View>
                {expiringItems.slice(0, 3).map(item => (
                  <Text key={item.id} style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, marginLeft: 22 }}>
                    {item.name} — expires {new Date(item.expiresAt!).toLocaleDateString()}
                  </Text>
                ))}
              </View>
            )}

            {/* Empty state */}
            {items.length === 0 && (
              <EmptyState {...EMPTY_STATES.pantry} onCta={() => setViewMode("add")} />
            )}

            {/* Grouped inventory */}
            {nonEmptyCategories.map(cat => (
              <ReAnimated.View key={cat} entering={FadeInDown.duration(300)} style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <MaterialIcons name={CATEGORY_ICONS[cat] as any} size={18} color={UI.gold} />
                  <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 14 }}>{cat}</Text>
                  <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 11 }}>({grouped[cat].length})</Text>
                </View>
                {grouped[cat].map(item => (
                  <View key={item.id} style={{ flexDirection: "row", alignItems: "center", backgroundColor: UI.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: UI.dim }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: UI.fg, fontFamily: "DMSans_600SemiBold", fontSize: 14 }}>{item.name}</Text>
                      {(item.quantity || item.unit) && (
                        <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 11 }}>
                          {item.quantity ? `${item.quantity}` : ""}{item.unit ? ` ${item.unit}` : ""}
                        </Text>
                      )}
                    </View>
                    {item.source === "ai-scan" && (
                      <View style={{ backgroundColor: "rgba(124,176,255,0.10)", borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, marginRight: 8 }}>
                        <Text style={{ color: UI.sky, fontSize: 9, fontFamily: "DMSans_600SemiBold" }}>AI SCAN</Text>
                      </View>
                    )}
                    <TouchableOpacity onPress={() => removeItem(item.id)} style={{ padding: 4 }}>
                      <MaterialIcons name="close" size={18} color={UI.secondaryLight} />
                    </TouchableOpacity>
                  </View>
                ))}
              </ReAnimated.View>
            ))}

            {/* Clear all */}
            {items.length > 0 && (
              <TouchableOpacity
                onPress={() => Alert.alert("Clear Pantry", "Remove all items from your pantry?", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Clear All", style: "destructive", onPress: clearAll },
                ])}
                style={{ alignSelf: "center", marginTop: 8, paddingVertical: 8, paddingHorizontal: 16 }}
              >
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_500Medium", fontSize: 12 }}>Clear All Items</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* ═══ ADD ITEMS VIEW ═══ */}
        {viewMode === "add" && (
          <View style={{ gap: 16 }}>
            {/* AI Scan Button */}
            <TouchableOpacity
              onPress={handleAIScan}
              disabled={scanning}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "rgba(124,176,255,0.10)", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "rgba(124,176,255,0.20)" }}
            >
              {scanning ? (
                <ActivityIndicator color={UI.sky} size="small" />
              ) : (
                <MaterialIcons name="photo-camera" size={24} color={UI.sky} />
              )}
              <View>
                <Text style={{ color: UI.sky, fontFamily: "DMSans_700Bold", fontSize: 15 }}>
                  {scanning ? "Scanning..." : "Scan Pantry / Fridge"}
                </Text>
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 11 }}>
                  Take a photo and AI will identify your items
                </Text>
              </View>
            </TouchableOpacity>

            {/* Barcode Scanner Button */}
            <TouchableOpacity
              onPress={() => router.push("/barcode-scanner" as any)} {...a11yButton("Scan barcode")}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "rgba(85,214,176,0.08)", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "rgba(85,214,176,0.20)" }}
            >
              <MaterialIcons name="qr-code-scanner" size={24} color={UI.green} />
              <View>
                <Text style={{ color: UI.green, fontFamily: "DMSans_700Bold", fontSize: 15 }}>Scan Barcode</Text>
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 11 }}>Scan product barcode for auto-fill with expiry date</Text>
              </View>
            </TouchableOpacity>

            {/* Scan Receipt Button */}
            <TouchableOpacity
              onPress={() => router.push("/scan-receipt" as any)}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "rgba(124,176,255,0.08)", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "rgba(124,176,255,0.20)" }}
            >
              <MaterialIcons name="receipt-long" size={24} color={UI.blue} />
              <View>
                <Text style={{ color: UI.blue, fontFamily: "DMSans_700Bold", fontSize: 15 }}>Scan Receipt</Text>
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 11 }}>Extract items from a grocery receipt photo</Text>
              </View>
            </TouchableOpacity>

            {/* Meal Prep Planner */}
            <TouchableOpacity
              onPress={() => router.push("/meal-prep" as any)} {...a11yButton("Get meal prep suggestions")}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "rgba(85,214,176,0.08)", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "rgba(85,214,176,0.20)" }}
            >
              <MaterialIcons name="auto-awesome" size={24} color={UI.green} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: UI.green, fontFamily: "DMSans_700Bold", fontSize: 15 }}>Meal Prep Planner</Text>
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 11 }}>Batch-cook recipes from expiring items</Text>
              </View>
            </TouchableOpacity>

            {/* Manual Entry */}
            <View style={{ backgroundColor: UI.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: UI.goldAlpha10 }}>
              <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 14, marginBottom: 12 }}>Add Manually</Text>
              <TextInput
                value={newItemName}
                onChangeText={setNewItemName}
                placeholder="Item name (e.g. Chicken Breast)"
                placeholderTextColor={UI.secondaryLight}
                returnKeyType="done"
                onSubmitEditing={handleManualAdd}
                style={{ backgroundColor: UI.goldAlpha6, borderRadius: 12, padding: 14, color: UI.fg, fontFamily: "DMSans_500Medium", fontSize: 15, borderWidth: 1, borderColor: UI.borderGold, marginBottom: 10 }}
              />
              <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
                <TextInput
                  value={newItemQuantity}
                  onChangeText={setNewItemQuantity}
                  placeholder="Qty"
                  placeholderTextColor={UI.secondaryLight}
                  keyboardType="numeric"
                  style={{ flex: 1, backgroundColor: UI.goldAlpha6, borderRadius: 12, padding: 12, color: UI.fg, fontFamily: "DMSans_500Medium", fontSize: 14, borderWidth: 1, borderColor: UI.borderGold }}
                />
                <TextInput
                  value={newItemUnit}
                  onChangeText={setNewItemUnit}
                  placeholder="Unit (g, pcs, ml)"
                  placeholderTextColor={UI.secondaryLight}
                  style={{ flex: 2, backgroundColor: UI.goldAlpha6, borderRadius: 12, padding: 12, color: UI.fg, fontFamily: "DMSans_500Medium", fontSize: 14, borderWidth: 1, borderColor: UI.borderGold }}
                />
              </View>

              {/* Category picker */}
              <TouchableOpacity
                onPress={() => setShowCategoryPicker(!showCategoryPicker)}
                style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: UI.goldAlpha6, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: UI.borderGold, marginBottom: 10 }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <MaterialIcons name={CATEGORY_ICONS[newItemCategory] as any} size={18} color={UI.gold} />
                  <Text style={{ color: UI.fg, fontFamily: "DMSans_500Medium", fontSize: 14 }}>{newItemCategory}</Text>
                </View>
                <MaterialIcons name={showCategoryPicker ? "expand-less" : "expand-more"} size={20} color={UI.secondaryLight} />
              </TouchableOpacity>
              {showCategoryPicker && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                  {PANTRY_CATEGORIES.map(cat => (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => { setNewItemCategory(cat); setShowCategoryPicker(false); }}
                      style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: newItemCategory === cat ? UI.goldAlpha12 : UI.goldAlpha4, borderWidth: 1, borderColor: newItemCategory === cat ? UI.goldAlpha30 : UI.dim }}
                    >
                      <MaterialIcons name={CATEGORY_ICONS[cat] as any} size={14} color={newItemCategory === cat ? UI.gold : UI.secondaryLight} />
                      <Text style={{ color: newItemCategory === cat ? UI.gold : UI.secondaryLight, fontFamily: "DMSans_500Medium", fontSize: 11 }}>{cat}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <TouchableOpacity
                onPress={handleManualAdd}
                disabled={!newItemName.trim()}
                style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: newItemName.trim() ? UI.gold : UI.goldAlpha12, borderRadius: 12, paddingVertical: 12 }}
              >
                <MaterialIcons name="add" size={18} color={newItemName.trim() ? UI.bg : UI.secondaryLight} />
                <Text style={{ color: newItemName.trim() ? UI.bg : UI.secondaryLight, fontFamily: "DMSans_700Bold", fontSize: 14 }}>Add to Pantry</Text>
              </TouchableOpacity>
            </View>

            {/* Quick-add chips */}
            <View>
              <TouchableOpacity onPress={() => setShowQuickAdd(!showQuickAdd)} style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 }}>
                <MaterialIcons name="bolt" size={18} color={UI.gold} />
                <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 14 }}>Quick Add Common Items</Text>
                <MaterialIcons name={showQuickAdd ? "expand-less" : "expand-more"} size={18} color={UI.secondaryLight} />
              </TouchableOpacity>
              {showQuickAdd && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {COMMON_PANTRY_ITEMS.filter(ci => !items.some(i => i.name.toLowerCase() === ci.name.toLowerCase())).map(ci => (
                    <TouchableOpacity
                      key={ci.name}
                      onPress={() => addItem({ name: ci.name, category: ci.category, source: "manual" })}
                      style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: UI.goldAlpha6, borderWidth: 1, borderColor: UI.goldAlpha10 }}
                    >
                      <MaterialIcons name="add" size={12} color={UI.gold} />
                      <Text style={{ color: UI.fg, fontFamily: "DMSans_500Medium", fontSize: 12 }}>{ci.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}

        {/* ═══ AI MEAL SUGGESTIONS VIEW ═══ */}
        {viewMode === "suggestions" && (
          <View style={{ gap: 16 }}>
            {loadingSuggestions ? (
              <View style={{ alignItems: "center", paddingVertical: 40 }}>
                <ActivityIndicator color={UI.gold} size="large" />
                <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 16, marginTop: 12 }}>Generating Meal Ideas...</Text>
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, marginTop: 4 }}>AI is analysing your {items.length} pantry items</Text>
              </View>
            ) : suggestedMeals.length === 0 ? (
              <View style={{ alignItems: "center", paddingVertical: 40 }}>
                <MaterialIcons name="restaurant" size={48} color={UI.secondaryLight} />
                <Text style={{ color: UI.fg, fontFamily: "DMSans_700Bold", fontSize: 16, marginTop: 12 }}>No Suggestions Yet</Text>
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, textAlign: "center", marginTop: 4 }}>Add items, then tap "AI Meals" for recipes.</Text>
              </View>
            ) : (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <MaterialIcons name="auto-awesome" size={18} color={UI.gold} />
                  <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 14 }}>Meals You Can Make</Text>
                </View>
                {suggestedMeals.map((meal, idx) => (
                  <ReAnimated.View key={idx} entering={FadeInDown.delay(idx * 100).duration(300)}>
                    <TouchableOpacity
                      onPress={() => setExpandedMealIdx(expandedMealIdx === idx ? null : idx)}
                      style={{ backgroundColor: UI.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: UI.goldAlpha10 }}
                    >
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: UI.fg, fontFamily: "DMSans_700Bold", fontSize: 16 }}>{meal.name}</Text>
                          <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, marginTop: 2 }}>{meal.description}</Text>
                        </View>
                        <MaterialIcons name={expandedMealIdx === idx ? "expand-less" : "expand-more"} size={22} color={UI.secondaryLight} />
                      </View>

                      {/* Macro badges */}
                      <View style={{ flexDirection: "row", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: UI.dim, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <MaterialIcons name="local-fire-department" size={12} color={UI.gold2} />
                          <Text style={{ color: UI.gold2, fontFamily: "DMSans_600SemiBold", fontSize: 11 }}>{meal.estimatedCalories} kcal</Text>
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "rgba(124,176,255,0.08)", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ color: UI.sky, fontFamily: "DMSans_600SemiBold", fontSize: 11 }}>P: {meal.estimatedProtein}g</Text>
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "rgba(242,246,252,0.08)", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ color: UI.gold3, fontFamily: "DMSans_600SemiBold", fontSize: 11 }}>C: {meal.estimatedCarbs}g</Text>
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: UI.dim, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ color: UI.gold, fontFamily: "DMSans_600SemiBold", fontSize: 11 }}>F: {meal.estimatedFat}g</Text>
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: UI.goldAlpha6, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <MaterialIcons name="schedule" size={12} color={UI.secondaryLight} />
                          <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_500Medium", fontSize: 11 }}>{meal.prepTime}</Text>
                        </View>
                      </View>

                      {/* Missing ingredients warning */}
                      {meal.missingIngredients.length > 0 && (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 8, backgroundColor: "rgba(255,141,152,0.06)", borderRadius: 8, padding: 8 }}>
                          <MaterialIcons name="shopping-cart" size={14} color={UI.danger} />
                          <Text style={{ color: UI.danger, fontFamily: "DMSans_500Medium", fontSize: 11 }}>
                            Need: {meal.missingIngredients.join(", ")}
                          </Text>
                        </View>
                      )}

                      {/* Expanded details */}
                      {expandedMealIdx === idx && (
                        <View style={{ marginTop: 12, gap: 10 }}>
                          {/* Ingredients */}
                          <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 13 }}>Ingredients</Text>
                          {meal.ingredients.map((ing, i) => (
                            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 6, marginLeft: 4 }}>
                              <MaterialIcons name={ing.fromPantry ? "check-circle" : "radio-button-unchecked"} size={14} color={ing.fromPantry ? UI.green : UI.danger} />
                              <Text style={{ color: UI.fg, fontFamily: "DMSans_400Regular", fontSize: 13 }}>
                                {ing.quantity ? `${ing.quantity} ` : ""}{ing.name}
                              </Text>
                              {!ing.fromPantry && <Text style={{ color: UI.danger, fontFamily: "DMSans_500Medium", fontSize: 10 }}>(need to buy)</Text>}
                            </View>
                          ))}

                          {/* Instructions */}
                          <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 13, marginTop: 4 }}>Instructions</Text>
                          {meal.instructions.map((step, i) => (
                            <View key={i} style={{ flexDirection: "row", gap: 8, marginLeft: 4 }}>
                              <Text style={{ color: UI.gold, fontFamily: "DMSans_700Bold", fontSize: 12, width: 18 }}>{i + 1}.</Text>
                              <Text style={{ color: UI.fg, fontFamily: "DMSans_400Regular", fontSize: 13, flex: 1 }}>{step}</Text>
                            </View>
                          ))}

                          {/* Log meal button */}
                          <TouchableOpacity
                            onPress={() => handleLogMeal(meal)}
                            style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: UI.gold, borderRadius: 12, paddingVertical: 10, marginTop: 4 }}
                          >
                            <MaterialIcons name="add-circle" size={18} color={UI.bg} />
                            <Text style={{ color: UI.bg, fontFamily: "DMSans_700Bold", fontSize: 14 }}>Log This Meal</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </TouchableOpacity>
                  </ReAnimated.View>
                ))}
                {/* Refresh button */}
                <TouchableOpacity
                  onPress={handleGetSuggestions}
                  style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: UI.dim, borderRadius: 12, paddingVertical: 10, borderWidth: 1, borderColor: UI.borderGold }}
                >
                  <MaterialIcons name="refresh" size={18} color={UI.gold} />
                  <Text style={{ color: UI.gold, fontFamily: "DMSans_700Bold", fontSize: 13 }}>Get New Suggestions</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        {/* ═══ COOK AGAIN VIEW ═══ */}
        {viewMode === "cookagain" && (
          <View style={{ gap: 16 }}>
            {getCookAgainMeals().length === 0 ? (
              <View style={{ alignItems: "center", paddingVertical: 40 }}>
                <MaterialIcons name="replay" size={48} color={UI.secondaryLight} />
                <Text style={{ color: UI.fg, fontFamily: "DMSans_700Bold", fontSize: 16, marginTop: 12 }}>No Cooked Meals Yet</Text>
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, textAlign: "center", marginTop: 4 }}>Cook a suggested meal to see it here.</Text>
              </View>
            ) : (
              <>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <MaterialIcons name="replay" size={18} color={UI.gold} />
                  <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 14 }}>Your Favourites ({getCookAgainMeals().length})</Text>
                </View>
                {getCookAgainMeals().map((cm, idx) => (
                  <ReAnimated.View key={cm.id} entering={FadeInDown.delay(idx * 80).duration(250)}>
                    <View style={{ backgroundColor: UI.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: UI.goldAlpha12 }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: UI.fg, fontFamily: "DMSans_700Bold", fontSize: 16 }}>{cm.meal.name}</Text>
                          <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, marginTop: 2 }}>{cm.meal.description}</Text>
                        </View>
                        <View style={{ backgroundColor: UI.goldAlpha12, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, marginLeft: 8 }}>
                          <Text style={{ color: UI.gold2, fontFamily: "DMSans_700Bold", fontSize: 12 }}>{cm.timesCooked}x</Text>
                        </View>
                      </View>
                      {/* Nutrition summary */}
                      <View style={{ flexDirection: "row", gap: 12, marginTop: 10, flexWrap: "wrap" }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                          <MaterialIcons name="local-fire-department" size={14} color={UI.gold} />
                          <Text style={{ color: UI.gold3, fontFamily: "DMSans_600SemiBold", fontSize: 12 }}>{cm.meal.estimatedCalories} kcal</Text>
                        </View>
                        <Text style={{ color: UI.blue, fontFamily: "DMSans_500Medium", fontSize: 11 }}>P: {cm.meal.estimatedProtein}g</Text>
                        <Text style={{ color: UI.gold2, fontFamily: "DMSans_500Medium", fontSize: 11 }}>C: {cm.meal.estimatedCarbs}g</Text>
                        <Text style={{ color: UI.macroFat, fontFamily: "DMSans_500Medium", fontSize: 11 }}>F: {cm.meal.estimatedFat}g</Text>
                      </View>
                      <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 10, marginTop: 6 }}>Last cooked: {new Date(cm.cookedAt).toLocaleDateString()}</Text>
                      {/* Cook Again button */}
                      <TouchableOpacity
                        onPress={() => handleCookAgain(cm)}
                        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: UI.gold, borderRadius: 12, paddingVertical: 10, marginTop: 10 }}
                      >
                        <MaterialIcons name="replay" size={18} color={UI.bg} />
                        <Text style={{ color: UI.bg, fontFamily: "DMSans_700Bold", fontSize: 14 }}>Cook Again & Log</Text>
                      </TouchableOpacity>
                    </View>
                  </ReAnimated.View>
                ))}
              </>
            )}
          </View>
        )}

        {/* ═══ SHOPPING SUGGESTIONS VIEW ═══ */}
        {viewMode === "shopping" && (
          <View style={{ gap: 16 }}>
            {loadingShopping ? (
              <View style={{ alignItems: "center", paddingVertical: 40 }}>
                <ActivityIndicator color={UI.gold} size="large" />
                <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 16, marginTop: 12 }}>Analysing Nutritional Gaps...</Text>
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, marginTop: 4 }}>Finding budget-friendly items to complete your kitchen</Text>
              </View>
            ) : shoppingSuggestions.length === 0 ? (
              <View style={{ alignItems: "center", paddingVertical: 40 }}>
                <MaterialIcons name="shopping-cart" size={48} color={UI.secondaryLight} />
                <Text style={{ color: UI.fg, fontFamily: "DMSans_700Bold", fontSize: 16, marginTop: 12 }}>No Shopping Suggestions</Text>
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, textAlign: "center", marginTop: 4 }}>Add pantry items first for AI suggestions.</Text>
              </View>
            ) : (
              <>
                <View style={{ backgroundColor: "rgba(124,176,255,0.06)", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "rgba(124,176,255,0.15)" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <MaterialIcons name="lightbulb" size={16} color={UI.sky} />
                    <Text style={{ color: UI.sky, fontFamily: "DMSans_700Bold", fontSize: 13 }}>Smart Shopping Tip</Text>
                  </View>
                  <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, lineHeight: 18 }}>
                    These suggestions are prioritised to give you the most meals for the least cost, based on your {items.length} pantry items and {userGoal.replace(/_/g, " ")} goal.
                  </Text>
                </View>

                {/* Export Buttons */}
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <TouchableOpacity
                    onPress={() => {
                      const exportItems: ShoppingExportItem[] = shoppingSuggestions.map(s => ({
                        name: s.name,
                        category: s.category,
                        estimatedCost: s.estimatedCost,
                        priority: s.priority,
                        reason: s.reason,
                        mealsEnabled: s.mealsItEnables ?? [],
                      }));
                      shareShoppingListAsText(exportItems, undefined);
                    }}
                    style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: "rgba(124,176,255,0.10)", borderRadius: 12, paddingVertical: 12, borderWidth: 1, borderColor: "rgba(124,176,255,0.20)" }}
                  >
                    <MaterialIcons name="share" size={16} color={UI.sky} />
                    <Text style={{ color: UI.sky, fontFamily: "DMSans_600SemiBold", fontSize: 13 }}>Share as Text</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      const exportItems: ShoppingExportItem[] = shoppingSuggestions.map(s => ({
                        name: s.name,
                        category: s.category,
                        estimatedCost: s.estimatedCost,
                        priority: s.priority,
                        reason: s.reason,
                        mealsEnabled: s.mealsItEnables ?? [],
                      }));
                      exportShoppingListPdf(exportItems, undefined);
                    }}
                    style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: UI.goldAlpha10, borderRadius: 12, paddingVertical: 12, borderWidth: 1, borderColor: UI.goldAlpha20 }}
                  >
                    <MaterialIcons name="picture-as-pdf" size={16} color={UI.gold} />
                    <Text style={{ color: UI.gold, fontFamily: "DMSans_600SemiBold", fontSize: 13 }}>Export PDF</Text>
                  </TouchableOpacity>
                </View>

                {/* Priority groups */}
                {(["essential", "recommended", "nice-to-have"] as const).map(priority => {
                  const group = shoppingSuggestions.filter(s => s.priority === priority);
                  if (group.length === 0) return null;
                  return (
                    <View key={priority}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 }}>
                        <MaterialIcons
                          name={priority === "essential" ? "priority-high" : priority === "recommended" ? "thumb-up" : "star-outline"}
                          size={16}
                          color={priority === "essential" ? UI.red : priority === "recommended" ? UI.gold : UI.secondaryLight}
                        />
                        <Text style={{
                          color: priority === "essential" ? UI.danger : priority === "recommended" ? UI.gold2 : UI.secondaryLight,
                          fontFamily: "DMSans_700Bold", fontSize: 13, textTransform: "capitalize",
                        }}>{priority}</Text>
                      </View>
                      {group.map((item, idx) => (
                        <ReAnimated.View key={idx} entering={FadeInDown.delay(idx * 80).duration(250)}>
                          <View style={{ backgroundColor: UI.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: UI.dim, marginBottom: 8 }}>
                            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                              <View style={{ flex: 1 }}>
                                <Text style={{ color: UI.fg, fontFamily: "DMSans_700Bold", fontSize: 15 }}>{item.name}</Text>
                                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, marginTop: 2 }}>{item.reason}</Text>
                              </View>
                              <View style={{ backgroundColor: "rgba(85,214,176,0.10)", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                                <Text style={{ color: UI.green, fontFamily: "DMSans_600SemiBold", fontSize: 11 }}>{item.estimatedCost}</Text>
                              </View>
                            </View>
                            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 8 }}>
                              {item.mealsItEnables.map((meal, mi) => (
                                <View key={mi} style={{ backgroundColor: UI.goldAlpha6, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 }}>
                                  <Text style={{ color: UI.gold2, fontFamily: "DMSans_500Medium", fontSize: 10 }}>{meal}</Text>
                                </View>
                              ))}
                            </View>
                            <TouchableOpacity
                              onPress={() => addItem({ name: item.name, category: item.category as PantryCategory, source: "manual" })}
                              style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 10, backgroundColor: UI.dim, borderRadius: 10, paddingVertical: 8, borderWidth: 1, borderColor: UI.borderGold }}
                            >
                              <MaterialIcons name="add" size={16} color={UI.gold} />
                              <Text style={{ color: UI.gold, fontFamily: "DMSans_600SemiBold", fontSize: 12 }}>Add to Pantry (bought)</Text>
                            </TouchableOpacity>
                          </View>
                        </ReAnimated.View>
                      ))}
                    </View>
                  );
                })}
                {/* ── Grocery Price Comparison & Delivery Links ── */}
                <View style={{ backgroundColor: "rgba(124,176,255,0.06)", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "rgba(124,176,255,0.15)", marginTop: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
                    <MaterialIcons name="store" size={18} color={UI.sky} />
                    <Text style={{ color: UI.sky, fontFamily: "DMSans_700Bold", fontSize: 14 }}>Compare Prices & Order</Text>
                  </View>
                  <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, lineHeight: 18, marginBottom: 12 }}>
                    Tap a store below to search for your shopping list items. Prices vary by location.
                  </Text>
                  <View style={{ gap: 8 }}>
                    {[
                      { name: "Amazon Fresh", icon: "shopping-bag" as const, color: "#FF9900", url: "https://www.amazon.com/alm/storefront?almBrandId=QW1hem9uIEZyZXNo" },
                      { name: "Walmart Grocery", icon: "local-grocery-store" as const, color: "#0071CE", url: "https://www.walmart.com/grocery" },
                      { name: "Instacart", icon: "delivery-dining" as const, color: "#43B02A", url: "https://www.instacart.com/" },
                      { name: "Kroger", icon: "storefront" as const, color: "#E31837", url: "https://www.kroger.com/" },
                      { name: "Whole Foods", icon: "eco" as const, color: "#00674B", url: "https://www.wholefoodsmarket.com/" },
                    ].map(store => (
                      <TouchableOpacity
                        key={store.name}
                        onPress={() => {
                          const query = shoppingSuggestions.filter(s => s.priority === "essential").map(s => s.name).slice(0, 5).join(", ");
                          const searchUrl = store.url + (query ? `?q=${encodeURIComponent(query)}` : "");
                          Linking.openURL(searchUrl).catch(() => Linking.openURL(store.url));
                        }}
                        style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: store.color + "12", borderRadius: 12, padding: 12, borderWidth: 1, borderColor: store.color + "30" }}
                      >
                        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: store.color + "20", alignItems: "center", justifyContent: "center" }}>
                          <MaterialIcons name={store.icon} size={20} color={store.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: UI.fg, fontFamily: "DMSans_600SemiBold", fontSize: 14 }}>{store.name}</Text>
                          <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 11 }}>Tap to search your list items</Text>
                        </View>
                        <MaterialIcons name="open-in-new" size={16} color={store.color} />
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </>
            )}
          </View>
        )}

        {/* ═══ WEEKLY PANTRY REPORT VIEW ═══ */}
        {viewMode === "report" && (
          <View style={{ gap: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <MaterialIcons name="assessment" size={18} color={UI.gold} />
              <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 14 }}>Weekly Pantry Report</Text>
            </View>

            {/* Summary Stats */}
            <View style={{ flexDirection: "row", gap: 8 }}>
              {[
                { label: "Items Used", value: weeklyReport.used.length, icon: "check-circle" as const, color: UI.green },
                { label: "Expired", value: weeklyReport.expired.length, icon: "warning" as const, color: UI.red },
                { label: "Removed", value: weeklyReport.removed.length, icon: "delete" as const, color: UI.gold },
              ].map(stat => (
                <View key={stat.label} style={{ flex: 1, backgroundColor: stat.color + "10", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: stat.color + "25", alignItems: "center" }}>
                  <MaterialIcons name={stat.icon} size={22} color={stat.color} />
                  <Text style={{ color: stat.color, fontFamily: "DMSans_700Bold", fontSize: 22, marginTop: 4 }}>{stat.value}</Text>
                  <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_500Medium", fontSize: 10 }}>{stat.label}</Text>
                </View>
              ))}
            </View>

            {/* Current Pantry Status */}
            <View style={{ backgroundColor: UI.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: UI.goldAlpha12 }}>
              <Text style={{ color: UI.gold3, fontFamily: "DMSans_700Bold", fontSize: 13, marginBottom: 8 }}>Current Status</Text>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <View style={{ alignItems: "center" }}>
                  <Text style={{ color: UI.fg, fontFamily: "DMSans_700Bold", fontSize: 20 }}>{weeklyReport.totalItems}</Text>
                  <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 11 }}>Total Items</Text>
                </View>
                <View style={{ alignItems: "center" }}>
                  <Text style={{ color: weeklyReport.expiringCount > 0 ? UI.red : UI.green, fontFamily: "DMSans_700Bold", fontSize: 20 }}>{weeklyReport.expiringCount}</Text>
                  <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 11 }}>Expiring Soon</Text>
                </View>
                <View style={{ alignItems: "center" }}>
                  <Text style={{ color: UI.gold2, fontFamily: "DMSans_700Bold", fontSize: 20 }}>{cookedMeals.length}</Text>
                  <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 11 }}>Meals Cooked</Text>
                </View>
              </View>
            </View>

            {/* Items Used This Week */}
            {weeklyReport.used.length > 0 && (
              <View style={{ backgroundColor: "rgba(85,214,176,0.06)", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "rgba(85,214,176,0.15)" }}>
                <Text style={{ color: UI.green, fontFamily: "DMSans_700Bold", fontSize: 13, marginBottom: 8 }}>Items Used This Week</Text>
                {weeklyReport.used.map((entry, i) => (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 }}>
                    <MaterialIcons name="check" size={14} color={UI.green} />
                    <Text style={{ color: UI.fg, fontFamily: "DMSans_500Medium", fontSize: 13, flex: 1 }}>{entry.itemName}</Text>
                    <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 10 }}>{new Date(entry.date).toLocaleDateString()}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Items Expired/Wasted */}
            {weeklyReport.expired.length > 0 && (
              <View style={{ backgroundColor: "rgba(255,141,152,0.06)", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "rgba(255,141,152,0.15)" }}>
                <Text style={{ color: UI.red, fontFamily: "DMSans_700Bold", fontSize: 13, marginBottom: 8 }}>Items Expired / Wasted</Text>
                {weeklyReport.expired.map((entry, i) => (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 }}>
                    <MaterialIcons name="warning" size={14} color={UI.red} />
                    <Text style={{ color: UI.fg, fontFamily: "DMSans_500Medium", fontSize: 13, flex: 1 }}>{entry.itemName}</Text>
                    <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 10 }}>{new Date(entry.date).toLocaleDateString()}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Waste Reduction Tips */}
            <View style={{ backgroundColor: "rgba(124,176,255,0.06)", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "rgba(124,176,255,0.15)" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
                <MaterialIcons name="lightbulb" size={18} color={UI.sky} />
                <Text style={{ color: UI.sky, fontFamily: "DMSans_700Bold", fontSize: 14 }}>Tips to Reduce Food Waste</Text>
              </View>
              {WASTE_TIPS.slice(0, 3).map((tip, i) => (
                <View key={i} style={{ flexDirection: "row", gap: 8, marginBottom: 8 }}>
                  <Text style={{ color: UI.sky, fontFamily: "DMSans_600SemiBold", fontSize: 12 }}>{i + 1}.</Text>
                  <Text style={{ color: UI.text, fontFamily: "DMSans_400Regular", fontSize: 12, lineHeight: 18, flex: 1 }}>{tip}</Text>
                </View>
              ))}
            </View>

            {/* Efficiency Score */}
            {(weeklyReport.used.length + weeklyReport.expired.length) > 0 && (
              <View style={{ backgroundColor: UI.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: UI.goldAlpha12, alignItems: "center" }}>
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_600SemiBold", fontSize: 11, letterSpacing: 1, marginBottom: 8 }}>PANTRY EFFICIENCY SCORE</Text>
                <Text style={{ color: weeklyReport.expired.length === 0 ? UI.green : weeklyReport.expired.length <= 2 ? UI.gold2 : UI.red, fontFamily: "BarlowCondensed_800ExtraBold_Italic", fontSize: 36 }}>
                  {Math.round((weeklyReport.used.length / (weeklyReport.used.length + weeklyReport.expired.length)) * 100)}%
                </Text>
                <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, textAlign: "center", marginTop: 4 }}>
                  {weeklyReport.expired.length === 0 ? "Perfect! No food wasted this week." : `${weeklyReport.expired.length} item${weeklyReport.expired.length > 1 ? "s" : ""} expired. Try using expiring items first.`}
                </Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* FIX: AI Scan Review Modal — user confirms before items are saved */}
      <Modal
        visible={showScanReview}
        animationType="slide"
        transparent
        onRequestClose={() => setShowScanReview(false)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" }}>
          <View
            style={{
              backgroundColor: UI.surface,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              maxHeight: "80%",
              padding: 20,
            }}
          >
            <Text
              style={{
                color: UI.gold,
                fontFamily: "DMSans_700Bold",
                fontSize: 16,
                marginBottom: 4,
              }}
            >
              Review Detected Items
            </Text>
            <Text
              style={{
                color: UI.secondaryLight,
                fontFamily: "DMSans_400Regular",
                fontSize: 12,
                marginBottom: 16,
              }}
            >
              Uncheck any items you don't want to add, then tap Confirm.
            </Text>

            <ScrollView style={{ maxHeight: 360 }}>
              {pendingScanItems.map((item, idx) => (
                <TouchableOpacity
                  key={idx}
                  onPress={() => {
                    setPendingScanItems((prev) =>
                      prev.map((p, i) =>
                        i === idx ? { ...p, checked: !p.checked } : p
                      )
                    );
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingVertical: 10,
                    borderBottomWidth: 1,
                    borderBottomColor: UI.dim,
                  }}
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      borderWidth: 2,
                      borderColor: item.checked ? UI.gold : UI.raised,
                      backgroundColor: item.checked
                        ? UI.borderGold
                        : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {item.checked && (
                      <MaterialIcons name="check" size={14} color={UI.gold} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: item.checked ? UI.fg : UI.textSecondary,
                        fontFamily: "DMSans_600SemiBold",
                        fontSize: 14,
                        textDecorationLine: item.checked ? "none" : "line-through",
                      }}
                    >
                      {item.name}
                    </Text>
                    <Text
                      style={{
                        color: UI.secondaryLight,
                        fontFamily: "DMSans_400Regular",
                        fontSize: 11,
                        marginTop: 1,
                      }}
                    >
                      {item.category}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={{
                backgroundColor: UI.gold,
                borderRadius: 14,
                paddingVertical: 14,
                alignItems: "center",
                marginTop: 16,
              }}
              onPress={async () => {
                const toAdd = pendingScanItems.filter((i) => i.checked);
                for (const item of toAdd) {
                  await addItem({ name: item.name, category: item.category, source: "scan" as any });
                }
                setShowScanReview(false);
                setPendingScanItems([]);
                Alert.alert(
                  "✅ Added to Pantry",
                  `${toAdd.length} item${toAdd.length !== 1 ? "s" : ""} added successfully.`
                );
              }}
            >
              <Text
                style={{
                  color: UI.bg,
                  fontFamily: "DMSans_700Bold",
                  fontSize: 16,
                }}
              >
                Confirm — Add {pendingScanItems.filter((i) => i.checked).length} Items
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ alignItems: "center", marginTop: 12 }}
              onPress={() => {
                setShowScanReview(false);
                setPendingScanItems([]);
              }}
            >
              <Text
                style={{
                  color: UI.secondaryLight,
                  fontFamily: "DMSans_600SemiBold",
                  fontSize: 14,
                }}
              >
                Cancel — Discard Scan
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Scan Results Modal */}
      <Modal visible={showScanResults} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "flex-end" }}>
          <View style={{ backgroundColor: UI.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "70%" }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <Text style={{ color: UI.fg, fontFamily: "BarlowCondensed_800ExtraBold_Italic", fontSize: 20 }}>Scanned Items</Text>
              <TouchableOpacity onPress={() => setShowScanResults(false)}>
                <MaterialIcons name="close" size={24} color={UI.secondaryLight} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 12, marginBottom: 12 }}>
              AI identified {scannedItems.length} items. Review and add them to your pantry.
            </Text>
            <FlatList
              data={scannedItems}
              keyExtractor={(_, i) => i.toString()}
              renderItem={({ item, index }) => (
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: UI.goldAlpha6 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <MaterialIcons name={CATEGORY_ICONS[item.category] as any} size={18} color={UI.gold} />
                    <View>
                      <Text style={{ color: UI.fg, fontFamily: "DMSans_600SemiBold", fontSize: 14 }}>{item.name}</Text>
                      <Text style={{ color: UI.secondaryLight, fontFamily: "DMSans_400Regular", fontSize: 11 }}>{item.category}</Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => setScannedItems(prev => prev.filter((_, i) => i !== index))}>
                    <MaterialIcons name="close" size={18} color={UI.secondaryLight} />
                  </TouchableOpacity>
                </View>
              )}
            />
            <TouchableOpacity
              onPress={handleAddScannedItems}
              disabled={scannedItems.length === 0}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: UI.gold, borderRadius: 14, paddingVertical: 14, marginTop: 16 }}
            >
              <MaterialIcons name="add-circle" size={20} color={UI.bg} />
              <Text style={{ color: UI.bg, fontFamily: "DMSans_700Bold", fontSize: 15 }}>Add {scannedItems.length} Items to Pantry</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
