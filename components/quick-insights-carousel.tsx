import React, { useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Dimensions,
  StyleSheet,
  Platform,
} from "react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/use-colors";
import { UI, SF } from "@/constants/ui-colors";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_WIDTH = SCREEN_WIDTH - 64;
const CARD_GAP = 12;

const DOT_INACTIVE_W = 6;
const DOT_ACTIVE_W = 20;
const DOT_H = 6;
const DOT_RADIUS = 3;
const DOT_TIMING = { duration: 250, easing: Easing.bezier(0.4, 0, 0.2, 1) };

interface InsightCard {
  id: string;
  emoji: string;
  accentColor: string;
  accentBg: string;
  title: string;
  value: string;
  subtitle: string;
  route: string;
  cta: string;
  isPremium?: boolean;
}

interface QuickInsightsCarouselProps {
  streakDays?: number;
  recentPR?: { exercise: string; weight: number; reps: number } | null;
  muscleTip?: string | null;
  volumeChange?: number | null;
  totalWorkouts?: number;
}

/* ─── Animated Dot ─────────────────────────────────────────────────────── */

function AnimatedDot({
  isActive,
  accentColor,
  inactiveColor,
}: {
  isActive: boolean;
  accentColor: string;
  inactiveColor: string;
}) {
  const width = useSharedValue(isActive ? DOT_ACTIVE_W : DOT_INACTIVE_W);

  React.useEffect(() => {
    width.value = withTiming(
      isActive ? DOT_ACTIVE_W : DOT_INACTIVE_W,
      DOT_TIMING,
    );
  }, [isActive]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: width.value,
    height: DOT_H,
    borderRadius: DOT_RADIUS,
    backgroundColor: isActive ? accentColor : inactiveColor,
  }));

  return <Animated.View style={animatedStyle} />;
}

/* ─── Carousel ─────────────────────────────────────────────────────────── */

export function QuickInsightsCarousel({
  streakDays = 0,
  recentPR,
  muscleTip,
  volumeChange,
  totalWorkouts = 0,
}: QuickInsightsCarouselProps) {
  const SF = useColors();
  const router = useRouter();
  const flatListRef = useRef<FlatList>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const isUp = volumeChange ? volumeChange > 0 : false;

  const cards: InsightCard[] = [
    {
      id: "streak",
      emoji: streakDays >= 7 ? "\u{1F525}" : "\u{1F4AA}",
      accentColor: UI.orange2,
      accentBg: "#FFF7ED",
      title: "Streak",
      value: `${streakDays}-Day`,
      subtitle: streakDays >= 7
        ? "Incredible consistency! Keep going."
        : streakDays > 0
        ? "Building momentum. Stay consistent!"
        : "Start your streak today!",
      route: "/(tabs)/plans",
      cta: "View Plans",
    },
    ...(recentPR
      ? [
          {
            id: "pr",
            emoji: "\u{1F3C6}",
            accentColor: "#EAB308",
            accentBg: "#FEFCE8",
            title: "New PR!",
            value: recentPR.exercise,
            subtitle: `${recentPR.weight}kg x ${recentPR.reps} reps — Personal best!`,
            route: "/workout/analytics",
            cta: "View Records",
          },
        ]
      : []),
    ...(volumeChange !== null && volumeChange !== undefined
      ? [
          {
            id: "volume",
            emoji: isUp ? "\u{1F4C8}" : "\u{1F4C9}",
            accentColor: isUp ? UI.green : UI.red,
            accentBg: isUp ? "#F0FDF4" : "#FEF2F2",
            title: "Weekly Volume",
            value: `${isUp ? "+" : ""}${Math.abs(volumeChange)}%`,
            subtitle: isUp
              ? "Great progress this week!"
              : "Consider increasing training load.",
            route: "/workout/analytics",
            cta: "View Analytics",
          },
        ]
      : []),
    {
      id: "workouts",
      emoji: "\u{1F3CB}",
      accentColor: UI.recovery,
      accentBg: "#F5F3FF",
      title: "Total Workouts",
      value: `${totalWorkouts}`,
      subtitle: totalWorkouts > 20
        ? "You're a dedicated athlete!"
        : "Every workout counts. Keep pushing!",
      route: "/workout/analytics",
      cta: "View History",
    },
    {
      id: "ai-coach",
      emoji: "\u{1F916}",
      accentColor: UI.selected,
      accentBg: "#ECFEFF",
      title: "AI Coach",
      value: "Premium",
      subtitle: "Get personalised tips and form advice.",
      route: "/(tabs)/ai-coach",
      cta: "Ask Coach",
      isPremium: true,
    },
    {
      id: "voice-coach",
      emoji: "\u{1F399}",
      accentColor: UI.pink,
      accentBg: "#FDF2F8",
      title: "Voice Coaching",
      value: "Premium",
      subtitle: "Audio cues for hands-free guidance.",
      route: "/voice-coach-settings",
      cta: "Configure",
      isPremium: true,
    },
  ];

  const handleCardPress = useCallback((route: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    router.push(route as any);
  }, [router]);

  const renderCard = ({ item, index }: { item: InsightCard; index: number }) => (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => handleCardPress(item.route)}
      style={{
        width: CARD_WIDTH,
        marginRight: CARD_GAP,
        borderRadius: 20,
        overflow: "hidden",
        backgroundColor: SF.surface,
        borderWidth: 1.5,
        borderColor: item.isPremium ? item.accentColor + "40" : SF.border,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 4,
      }}
    >
      {/* Top accent bar */}
      <View
        style={{
          height: 4,
          backgroundColor: item.accentColor,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
        }}
      />

      <View style={{ padding: 20 }}>
        {/* Header row */}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: item.accentBg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 22 }}>{item.emoji}</Text>
            </View>
            <View>
              <Text style={{ fontSize: 13, fontWeight: "600", color: SF.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>
                {item.title}
              </Text>
              <Text style={{ fontSize: 22, fontWeight: "800", color: item.accentColor }}>
                {item.value}
              </Text>
            </View>
          </View>
          {item.isPremium && (
            <View
              style={{
                backgroundColor: item.accentColor + "18",
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 10,
              }}
            >
              <Text style={{ fontSize: 10, fontWeight: "700", color: item.accentColor, textTransform: "uppercase" }}>
                Premium
              </Text>
            </View>
          )}
        </View>

        {/* Subtitle */}
        <Text style={{ fontSize: 14, lineHeight: 20, color: SF.muted, marginBottom: 16 }}>
          {item.subtitle}
        </Text>

        {/* CTA button */}
        <TouchableOpacity
          onPress={() => handleCardPress(item.route)}
          style={{
            backgroundColor: item.accentColor + "14",
            paddingVertical: 10,
            paddingHorizontal: 16,
            borderRadius: 12,
            alignItems: "center",
            flexDirection: "row",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: "700", color: item.accentColor }}>
            {item.cta}
          </Text>
          <MaterialIcons name="arrow-forward" size={14} color={item.accentColor} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      const newIndex = viewableItems[0].index || 0;
      setActiveIndex((prev: number) => {
        if (prev !== newIndex && Platform.OS !== "web") {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        return newIndex;
      });
    }
  }).current;

  return (
    <View>
      <FlatList
        ref={flatListRef}
        data={cards}
        renderItem={renderCard}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={CARD_WIDTH + CARD_GAP}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: 20 }}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
      />
      {/* Animated pagination dots */}
      <View style={styles.dotsRow}>
        {cards.map((card, i) => (
          <AnimatedDot
            key={card.id}
            isActive={i === activeIndex}
            accentColor={card.accentColor}
            inactiveColor={SF.border}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: 14,
  },
});
