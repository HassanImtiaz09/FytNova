import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  ActivityIndicator,
  ImageBackground,
  StyleSheet,
  FlatList,
  Modal,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { trpc } from "@/lib/trpc";
import { useGuestAuth } from "@/lib/guest-auth";
import { FeatureGate } from "@/components/feature-gate";
import { getSeedPosts, getCurrentWeeklyChallenge, WEEKLY_CHALLENGE_TEMPLATES, type SeedPost } from "@/lib/social-feed-seeds";
import { EmptyState, EMPTY_STATES } from "@/components/empty-state";
import { a11yButton, a11yHeader, a11yImage, a11yProgress, a11ySwitch, A11Y_LABELS } from "@/lib/accessibility";
import { ScreenErrorBoundary } from "@/components/error-boundary";
import { UI } from "@/constants/ui-colors";

const HERO_BG = "https://d2xsxph8kpxj0f.cloudfront.net/310519663430072618/TCxddYfhYS3he4wae2YPUE/golden-social-bg-6XESYMXaHwooBovbKXUgYi.webp";

type PostType = "progress" | "achievement" | "challenge";

interface Post {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string;
  type: PostType;
  caption?: string;
  weightKg?: number;
  bodyFatPercent?: number;
  photoUrl?: string;
  achievement?: string;
  likes: number;
  createdAt: string;
}

const CHALLENGES = [
  { id: 1, title: "30-Day Squat Challenge", participants: 1243, daysLeft: 12, emoji: "🏋️", color: UI.recovery },
  { id: 2, title: "10K Steps Daily", participants: 3891, daysLeft: 5, emoji: "🚶", color: UI.selected },
  { id: 3, title: "No Sugar February", participants: 892, daysLeft: 18, emoji: "🚫", color: UI.danger },
  { id: 4, title: "7-Day Plank Streak", participants: 567, daysLeft: 3, emoji: "💪", color: UI.success },
];

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function SocialFeedScreen() {
  const router = useRouter();
  const { isGuest, guestProfile } = useGuestAuth();
  const [activeTab, setActiveTab] = useState<"feed" | "challenges">("feed");
  const [showPostModal, setShowPostModal] = useState(false);
  const [postType, setPostType] = useState<PostType>("progress");
  const [caption, setCaption] = useState("");
  const [weight, setWeight] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [achievement, setAchievement] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
  const [likedPosts, setLikedPosts] = useState<Set<number>>(new Set());
  const [posting, setPosting] = useState(false);

  const feedQuery = trpc.social.getFeed.useQuery({ limit: 20, offset: 0 });
  const createPost = trpc.social.createPost.useMutation({
    onSuccess: () => {
      feedQuery.refetch();
      setShowPostModal(false);
      setCaption("");
      setWeight("");
      setBodyFat("");
      setAchievement("");
      setSelectedPhoto(null);
      setPosting(false);
      Alert.alert("Posted!", "Your progress has been shared with the community. 🎉");
    },
    onError: () => {
      setPosting(false);
      Alert.alert("Error", "Could not post. Please sign in to share with the community.");
    },
  });

  const handlePickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      base64: false,
    });
    if (!result.canceled && result.assets[0]) {
      setSelectedPhoto(result.assets[0].uri);
    }
  };

  const handlePost = () => {
    if (!isGuest && !guestProfile) {
      Alert.alert("Sign In Required", "Please sign in to share with the community.", [
        { text: "Cancel", style: "cancel" },
        { text: "Sign In", onPress: () => router.push("/login") },
      ]);
      return;
    }
    if (!caption.trim() && !weight && !bodyFat && !achievement) {
      Alert.alert("Add Content", "Please add a caption, stats, or achievement to share.");
      return;
    }
    setPosting(true);
    createPost.mutate({
      type: postType,
      caption: caption.trim() || undefined,
      weightKg: weight ? parseFloat(weight) : undefined,
      bodyFatPercent: bodyFat ? parseFloat(bodyFat) : undefined,
      achievement: achievement.trim() || undefined,
      photoUrl: selectedPhoto ?? undefined,
    });
  };

  const handleLike = (postId: number) => {
    setLikedPosts((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  };

  const serverPosts: Post[] = (feedQuery.data?.posts ?? []).map((p: any) => ({ ...p, type: (p.type ?? "progress") as PostType }));

  // Use seed posts when the real feed is empty to make the community feel populated
  const seedPosts = useMemo(() => getSeedPosts(), []);
  const posts: Post[] = serverPosts.length > 0 ? serverPosts : (seedPosts as unknown as Post[]);
  const showingSeedData = serverPosts.length === 0;

  // Get current week's challenge
  const currentWeeklyChallenge = useMemo(() => getCurrentWeeklyChallenge(), []);

  const renderPost = ({ item: post }: { item: Post }) => (
    <View style={styles.postCard}>
      <View style={styles.postHeader}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{post.userAvatar}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.postUserName}>{post.userName}</Text>
          <Text style={styles.postTime}>{timeAgo(post.createdAt)}</Text>
        </View>
        <View style={[styles.typeBadge, post.type === "achievement" ? styles.typeBadgeGold : post.type === "challenge" ? styles.typeBadgeBlue : styles.typeBadgePurple]}>
          <Text style={styles.typeBadgeText}>
            {post.type === "achievement" ? "🏆 Achievement" : post.type === "challenge" ? "⚡ Challenge" : "📈 Progress"}
          </Text>
        </View>
      </View>

      {post.photoUrl && (
        <Image source={{ uri: post.photoUrl }} style={styles.postImage} resizeMode="cover" />
      )}

      {post.achievement && (
        <View style={styles.achievementBanner}>
          <Text style={styles.achievementText}>🏆 {post.achievement}</Text>
        </View>
      )}

      {post.caption && (
        <Text style={styles.postCaption}>{post.caption}</Text>
      )}

      {(post.weightKg || post.bodyFatPercent) && (
        <View style={styles.statsRow}>
          {post.weightKg && (
            <View style={styles.statChip}>
              <Text style={styles.statChipLabel}>Weight</Text>
              <Text style={styles.statChipValue}>{post.weightKg} kg</Text>
            </View>
          )}
          {post.bodyFatPercent && (
            <View style={styles.statChip}>
              <Text style={styles.statChipLabel}>Body Fat</Text>
              <Text style={styles.statChipValue}>{post.bodyFatPercent}%</Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.postActions}>
        <TouchableOpacity style={styles.likeBtn} onPress={() => handleLike(post.id)}>
          <Text style={styles.likeBtnText}>
            {likedPosts.has(post.id) ? "❤️" : "🤍"} {post.likes + (likedPosts.has(post.id) ? 1 : 0)}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.commentBtn}>
          <Text style={styles.commentBtnText}>💬 Comment</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.shareBtn}>
          <Text style={styles.shareBtnText}>↗ Share</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <ScreenErrorBoundary screenName="social-feed">
    <FeatureGate feature="social_feed" message="Join the FytNova community, share progress, and compete in challenges. Available on Pro plan.">
    <ScreenContainer edges={["top", "left", "right"]} containerClassName="bg-black">
      {/* Hero */}
      <ImageBackground source={{ uri: HERO_BG }} style={styles.hero}>
        <View style={styles.heroOverlay}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} {...a11yButton(A11Y_LABELS.backButton)}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <View style={styles.heroContent}>
            <Text style={styles.heroLabel}>COMMUNITY</Text>
            <Text style={styles.heroTitle}>Social Feed</Text>
            <Text style={styles.heroSub}>Share progress · Join challenges · Inspire others</Text>
          </View>
        </View>
      </ImageBackground>

      {/* Tab Bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "feed" && styles.tabActive]}
          onPress={() => setActiveTab("feed")}
        >
          <Text style={[styles.tabText, activeTab === "feed" && styles.tabTextActive]}>📰 Feed</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === "challenges" && styles.tabActive]}
          onPress={() => setActiveTab("challenges")}
        >
          <Text style={[styles.tabText, activeTab === "challenges" && styles.tabTextActive]}>⚡ Challenges</Text>
        </TouchableOpacity>
      </View>

      {activeTab === "feed" ? (
        <>
          {/* Share Button */}
          <View style={styles.shareBarRow}>
            <TouchableOpacity style={styles.shareBarBtn} onPress={() => setShowPostModal(true)}>
              <Text style={styles.shareBarBtnText}>+ Share Your Progress</Text>
            </TouchableOpacity>
          </View>

          {feedQuery.isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color={UI.recovery} size="large" />
              <Text style={styles.loadingText}>Loading community feed...</Text>
            </View>
          ) : (
            <FlatList
              data={posts}
              renderItem={renderPost}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
              showsVerticalScrollIndicator={false}
              ListHeaderComponent={
                showingSeedData ? (
                  <View style={styles.seedBanner}>
                    <Text style={styles.seedBannerEmoji}>✨</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.seedBannerTitle}>Community Highlights</Text>
                      <Text style={styles.seedBannerText}>Example posts from the FytNova community. Share your own progress to join the conversation!</Text>
                    </View>
                  </View>
                ) : null
              }
              ListEmptyComponent={
                <EmptyState {...EMPTY_STATES.socialFeed} compact />
              }
            />
          )}
        </>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
          {/* This Week's Featured Challenge */}
          <View style={[styles.featuredChallengeCard, { borderColor: currentWeeklyChallenge.color }]}>
            <View style={styles.featuredBadge}>
              <Text style={styles.featuredBadgeText}>THIS WEEK</Text>
            </View>
            <Text style={styles.featuredEmoji}>{currentWeeklyChallenge.emoji}</Text>
            <Text style={styles.featuredTitle}>{currentWeeklyChallenge.title}</Text>
            <Text style={styles.featuredDesc}>{currentWeeklyChallenge.description}</Text>
            <View style={styles.featuredMeta}>
              <Text style={styles.featuredMetaText}>👥 {currentWeeklyChallenge.participantCount.toLocaleString()} joined</Text>
              <Text style={styles.featuredMetaText}>🎯 {currentWeeklyChallenge.dailyGoal}</Text>
              <Text style={styles.featuredMetaText}>⭐ {currentWeeklyChallenge.difficulty}</Text>
            </View>
            <View style={styles.featuredTips}>
              {currentWeeklyChallenge.tips.map((tip, i) => (
                <Text key={i} style={styles.featuredTipText}>💡 {tip}</Text>
              ))}
            </View>
            <View style={styles.featuredRewards}>
              {currentWeeklyChallenge.rewards.map((r, i) => (
                <View key={i} style={[styles.rewardChip, { backgroundColor: currentWeeklyChallenge.color + "20" }]}>
                  <Text style={[styles.rewardChipText, { color: currentWeeklyChallenge.color }]}>{r}</Text>
                </View>
              ))}
            </View>
            <TouchableOpacity
              style={[styles.joinFeaturedBtn, { backgroundColor: currentWeeklyChallenge.color }]}
              onPress={() => Alert.alert("Challenge Joined! 🎉", `You've joined the "${currentWeeklyChallenge.title}" challenge. Check back daily to log your progress.`)}
            >
              <Text style={styles.joinFeaturedBtnText}>Join This Week's Challenge</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.challengesTitle}>Active Challenges</Text>
          <Text style={styles.challengesSub}>Join a challenge and stay accountable with the community</Text>
          {CHALLENGES.map((challenge) => (
            <View key={challenge.id} style={[styles.challengeCard, { borderLeftColor: challenge.color }]}>
              <View style={styles.challengeLeft}>
                <Text style={styles.challengeEmoji}>{challenge.emoji}</Text>
                <View>
                  <Text style={styles.challengeTitle}>{challenge.title}</Text>
                  <Text style={styles.challengeParticipants}>
                    👥 {challenge.participants.toLocaleString()} participants
                  </Text>
                </View>
              </View>
              <View style={styles.challengeRight}>
                <Text style={styles.challengeDays}>{challenge.daysLeft}</Text>
                <Text style={styles.challengeDaysLabel}>days left</Text>
                <TouchableOpacity
                  style={[styles.joinBtn, { backgroundColor: challenge.color }]}
                  onPress={() => Alert.alert("Challenge Joined! 🎉", `You've joined the "${challenge.title}" challenge. Check back daily to log your progress.`)}
                >
                  <Text style={styles.joinBtnText}>Join</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          <View style={styles.createChallengeCard}>
            <Text style={styles.createChallengeTitle}>🏆 Create a Challenge</Text>
            <Text style={styles.createChallengeText}>
              Challenge your friends or the whole community to a fitness goal. Coming soon in the Pro plan.
            </Text>
            <TouchableOpacity
              style={styles.createChallengeBtn}
              onPress={() => router.push("/subscription")}
            >
              <Text style={styles.createChallengeBtnText}>Upgrade to Advanced →</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {/* Post Modal */}
      <Modal visible={showPostModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowPostModal(false)}>
              <Text style={styles.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Share Progress</Text>
            <TouchableOpacity onPress={handlePost} disabled={posting}>
              {posting ? (
                <ActivityIndicator color={UI.recovery} size="small" />
              ) : (
                <Text style={styles.modalPost}>Post</Text>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody}>
            {/* Post Type */}
            <Text style={styles.modalLabel}>Post Type</Text>
            <View style={styles.postTypeRow}>
              {(["progress", "achievement", "challenge"] as PostType[]).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.postTypeBtn, postType === t && styles.postTypeBtnActive]}
                  onPress={() => setPostType(t)}
                >
                  <Text style={[styles.postTypeBtnText, postType === t && styles.postTypeBtnTextActive]}>
                    {t === "progress" ? "📈 Progress" : t === "achievement" ? "🏆 Achievement" : "⚡ Challenge"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Caption */}
            <Text style={styles.modalLabel}>Caption</Text>
            <TextInput
              style={styles.captionInput}
              placeholder="Share your story with the community..."
              placeholderTextColor={UI.textSecondary}
              value={caption}
              onChangeText={setCaption}
              multiline
              numberOfLines={4}
            />

            {/* Stats */}
            <Text style={styles.modalLabel}>Stats (optional)</Text>
            <View style={styles.statsInputRow}>
              <View style={styles.statsInputGroup}>
                <Text style={styles.statsInputLabel}>Weight (kg)</Text>
                <TextInput
                  style={styles.statsInput}
                  placeholder="e.g. 75"
                  placeholderTextColor={UI.textSecondary}
                  value={weight}
                  onChangeText={setWeight}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.statsInputGroup}>
                <Text style={styles.statsInputLabel}>Body Fat %</Text>
                <TextInput
                  style={styles.statsInput}
                  placeholder="e.g. 18"
                  placeholderTextColor={UI.textSecondary}
                  value={bodyFat}
                  onChangeText={setBodyFat}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            {postType === "achievement" && (
              <>
                <Text style={styles.modalLabel}>Achievement Name</Text>
                <TextInput
                  style={styles.statsInput}
                  placeholder="e.g. First 5K Run"
                  placeholderTextColor={UI.textSecondary}
                  value={achievement}
                  onChangeText={setAchievement}
                />
              </>
            )}

            {/* Photo */}
            <Text style={styles.modalLabel}>Photo (optional)</Text>
            <TouchableOpacity style={styles.photoPickerBtn} onPress={handlePickPhoto}>
              {selectedPhoto ? (
                <Image source={{ uri: selectedPhoto }} style={styles.selectedPhoto} />
              ) : (
                <Text style={styles.photoPickerText}>📷 Add Photo</Text>
              )}
            </TouchableOpacity>

            {!isGuest && !guestProfile && (
              <View style={styles.signInNote}>
                <Text style={styles.signInNoteText}>
                  ⚠️ Sign in to post to the community feed. Guest posts are not saved.
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </ScreenContainer>
    </FeatureGate>
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  hero: { height: 200 },
  heroOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", padding: 20, justifyContent: "space-between" },
  backBtn: { alignSelf: "flex-start", paddingVertical: 8, paddingHorizontal: 4 },
  backText: { color: "#fff", fontSize: 16 },
  heroContent: { paddingBottom: 10 },
  heroLabel: { color: UI.recovery, fontSize: 11, fontFamily: "DMSans_700Bold", letterSpacing: 2, marginBottom: 4 },
  heroTitle: { color: "#fff", fontSize: 28, fontFamily: "BarlowCondensed_800ExtraBold_Italic", marginBottom: 4 },
  heroSub: { color: "rgba(255,255,255,0.8)", fontSize: 13 },
  tabBar: { flexDirection: "row", backgroundColor: "#111", borderBottomWidth: 1, borderBottomColor: "#222" },
  tab: { flex: 1, paddingVertical: 14, alignItems: "center" },
  tabActive: { borderBottomWidth: 2, borderBottomColor: UI.recovery },
  tabText: { color: UI.textSecondary, fontSize: 14, fontFamily: "DMSans_600SemiBold" },
  tabTextActive: { color: UI.recovery },
  shareBarRow: { padding: 12, backgroundColor: UI.canvas },
  shareBarBtn: { backgroundColor: UI.recovery, borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  shareBarBtnText: { color: "#fff", fontSize: 15, fontFamily: "DMSans_700Bold" },
  loadingContainer: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 60 },
  loadingText: { color: UI.textSecondary, marginTop: 12, fontSize: 14 },
  postCard: { backgroundColor: UI.canvas, borderRadius: 16, marginBottom: 16, overflow: "hidden", borderWidth: 1, borderColor: UI.raised },
  postHeader: { flexDirection: "row", alignItems: "center", padding: 14, gap: 10 },
  avatarCircle: { width: 42, height: 42, borderRadius: 21, backgroundColor: UI.raised, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 22 },
  postUserName: { color: "#fff", fontSize: 14, fontFamily: "DMSans_700Bold" },
  postTime: { color: UI.textSecondary, fontSize: 12 },
  typeBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  typeBadgePurple: { backgroundColor: "#2d1b69" },
  typeBadgeGold: { backgroundColor: UI.raised },
  typeBadgeBlue: { backgroundColor: "#0c2340" },
  typeBadgeText: { color: "#fff", fontSize: 10, fontFamily: "DMSans_700Bold" },
  postImage: { width: "100%", height: 220 },
  achievementBanner: { backgroundColor: UI.raised, padding: 12, margin: 14, borderRadius: 10 },
  achievementText: { color: UI.action, fontSize: 15, fontFamily: "DMSans_700Bold", textAlign: "center" },
  postCaption: { color: UI.text, fontSize: 14, lineHeight: 22, paddingHorizontal: 14, paddingBottom: 10 },
  statsRow: { flexDirection: "row", gap: 10, paddingHorizontal: 14, paddingBottom: 10 },
  statChip: { backgroundColor: UI.raised, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, alignItems: "center" },
  statChipLabel: { color: UI.textSecondary, fontSize: 11 },
  statChipValue: { color: UI.recovery, fontSize: 16, fontFamily: "DMSans_700Bold" },
  postActions: { flexDirection: "row", borderTopWidth: 1, borderTopColor: UI.raised, paddingVertical: 10, paddingHorizontal: 14, gap: 16 },
  likeBtn: { flexDirection: "row", alignItems: "center" },
  likeBtnText: { color: UI.textSecondary, fontSize: 14 },
  commentBtn: {},
  commentBtnText: { color: UI.textSecondary, fontSize: 14 },
  shareBtn: {},
  shareBtnText: { color: UI.textSecondary, fontSize: 14 },
  emptyState: { alignItems: "center", paddingTop: 60 },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { color: "#fff", fontSize: 20, fontFamily: "DMSans_700Bold", marginBottom: 8 },
  emptyText: { color: UI.textSecondary, fontSize: 14, textAlign: "center" },
  challengesTitle: { color: "#fff", fontSize: 22, fontFamily: "BarlowCondensed_800ExtraBold_Italic", marginBottom: 4 },
  challengesSub: { color: UI.textSecondary, fontSize: 13, marginBottom: 20, lineHeight: 20 },
  challengeCard: { backgroundColor: UI.canvas, borderRadius: 14, padding: 16, marginBottom: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderLeftWidth: 4 },
  challengeLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  challengeEmoji: { fontSize: 28 },
  challengeTitle: { color: "#fff", fontSize: 15, fontFamily: "DMSans_700Bold", marginBottom: 4 },
  challengeParticipants: { color: UI.textSecondary, fontSize: 12 },
  challengeRight: { alignItems: "center", gap: 4 },
  challengeDays: { color: "#fff", fontSize: 24, fontFamily: "BarlowCondensed_800ExtraBold_Italic" },
  challengeDaysLabel: { color: UI.textSecondary, fontSize: 11 },
  joinBtn: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 6, marginTop: 4 },
  joinBtnText: { color: "#fff", fontSize: 13, fontFamily: "DMSans_700Bold" },
  createChallengeCard: { backgroundColor: "#1e0a3c", borderRadius: 14, padding: 20, marginTop: 8, borderWidth: 1, borderColor: "#4c1d95" },
  createChallengeTitle: { color: UI.recovery, fontSize: 16, fontFamily: "DMSans_700Bold", marginBottom: 8 },
  createChallengeText: { color: UI.textSecondary, fontSize: 13, lineHeight: 20, marginBottom: 14 },
  createChallengeBtn: { backgroundColor: UI.recovery, borderRadius: 10, paddingVertical: 10, alignItems: "center" },
  createChallengeBtnText: { color: "#fff", fontSize: 14, fontFamily: "DMSans_700Bold" },
  modalContainer: { flex: 1, backgroundColor: UI.canvas },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: UI.raised },
  modalCancel: { color: UI.textSecondary, fontSize: 16 },
  modalTitle: { color: "#fff", fontSize: 17, fontFamily: "DMSans_700Bold" },
  modalPost: { color: UI.recovery, fontSize: 16, fontFamily: "DMSans_700Bold" },
  modalBody: { flex: 1, padding: 16 },
  modalLabel: { color: UI.textSecondary, fontSize: 13, fontFamily: "DMSans_600SemiBold", marginBottom: 8, marginTop: 16 },
  postTypeRow: { flexDirection: "row", gap: 8 },
  postTypeBtn: { flex: 1, backgroundColor: UI.raised, borderRadius: 10, paddingVertical: 10, alignItems: "center", borderWidth: 1, borderColor: UI.borderGold },
  postTypeBtnActive: { backgroundColor: "#2d1b69", borderColor: UI.recovery },
  postTypeBtnText: { color: UI.textSecondary, fontSize: 12, fontFamily: "DMSans_600SemiBold" },
  postTypeBtnTextActive: { color: UI.recovery },
  captionInput: { backgroundColor: UI.raised, borderRadius: 12, padding: 14, color: "#fff", fontSize: 14, lineHeight: 22, minHeight: 100, textAlignVertical: "top", borderWidth: 1, borderColor: UI.borderGold },
  statsInputRow: { flexDirection: "row", gap: 12 },
  statsInputGroup: { flex: 1 },
  statsInputLabel: { color: UI.textSecondary, fontSize: 12, marginBottom: 6 },
  statsInput: { backgroundColor: UI.raised, borderRadius: 10, padding: 12, color: "#fff", fontSize: 14, borderWidth: 1, borderColor: UI.borderGold },
  photoPickerBtn: { backgroundColor: UI.raised, borderRadius: 12, height: 120, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: UI.borderGold, borderStyle: "dashed", overflow: "hidden" },
  photoPickerText: { color: UI.textSecondary, fontSize: 16 },
  selectedPhoto: { width: "100%", height: "100%" },
  signInNote: { backgroundColor: UI.surface, borderRadius: 10, padding: 12, marginTop: 16, borderWidth: 1, borderColor: UI.textSecondary },
  signInNoteText: { color: UI.action, fontSize: 12, lineHeight: 18 },
  // Seed data banner
  seedBanner: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "rgba(185,165,255,0.1)", borderRadius: 12, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: "rgba(185,165,255,0.25)" },
  seedBannerEmoji: { fontSize: 24 },
  seedBannerTitle: { color: UI.recovery, fontSize: 14, fontWeight: "700", marginBottom: 2 },
  seedBannerText: { color: UI.textSecondary, fontSize: 12, lineHeight: 17 },
  // Featured weekly challenge
  featuredChallengeCard: { backgroundColor: "#111", borderRadius: 16, padding: 20, marginBottom: 20, borderWidth: 2, alignItems: "center" },
  featuredBadge: { backgroundColor: UI.borderGold, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, marginBottom: 12 },
  featuredBadgeText: { color: UI.action, fontSize: 10, fontWeight: "800", letterSpacing: 2 },
  featuredEmoji: { fontSize: 48, marginBottom: 8 },
  featuredTitle: { color: "#fff", fontSize: 22, fontWeight: "800", textAlign: "center", marginBottom: 6 },
  featuredDesc: { color: UI.textSecondary, fontSize: 13, textAlign: "center", lineHeight: 19, marginBottom: 14 },
  featuredMeta: { flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center", marginBottom: 14 },
  featuredMetaText: { color: UI.text, fontSize: 12 },
  featuredTips: { alignSelf: "stretch", gap: 6, marginBottom: 14 },
  featuredTipText: { color: UI.textSecondary, fontSize: 12, lineHeight: 17 },
  featuredRewards: { flexDirection: "row", gap: 8, marginBottom: 16 },
  rewardChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  rewardChipText: { fontSize: 12, fontWeight: "700" },
  joinFeaturedBtn: { paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12 },
  joinFeaturedBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
});
