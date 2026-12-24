import { z } from "zod";
import { router, protectedProcedure, publicProcedure, guestOrUserProcedure } from "./_core/trpc";
import { db, checkAiLimit, randomSuffix, storagePut } from "./helpers";
import { askCoach } from "./claude";
import {
  synthesizeSpeech,
  listVoices,
  isElevenLabsAvailable,
  prepareTextForSpeech,
  estimateAudioDuration,
  COACHING_VOICES,
} from "./elevenlabs";
import {
  isStripeConfigured,
  createCheckoutSession,
  createPortalSession,
  getSubscriptionStatus,
  cancelSubscription,
  reactivateSubscription,
  PLAN_PRICING,
} from "./stripe";

export const socialRouter = router({
  social: router({
    // Get community feed posts
    getFeed: guestOrUserProcedure
      .input(z.object({ limit: z.number().default(20), offset: z.number().default(0) }))
      .query(async ({ ctx, input }) => {
        if (!ctx.user) {
          // Return sample posts for guests
          return { posts: db.getSamplePostsForGuests(), total: 6 };
        }
        const posts = await db.getSocialPosts(input.limit, input.offset);
        return { posts, total: posts.length };
      }),
    createPost: protectedProcedure
      .input(z.object({ type: z.enum(["progress", "achievement", "challenge"]), caption: z.string().optional(), weightKg: z.number().optional(), bodyFatPercent: z.number().optional(), photoUrl: z.string().optional(), achievement: z.string().optional() }))
      .mutation(async ({ ctx, input }) => {
        return db.createSocialPost(ctx.user.id, { type: input.type, caption: input.caption, weightKg: input.weightKg, bodyFatPercent: input.bodyFatPercent, photoUrl: input.photoUrl, achievement: input.achievement });
      }),
    likePost: protectedProcedure
      .input(z.object({ postId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        return db.likePost(ctx.user.id, input.postId);
      }),

  }),
   subscription: router({
    getPlans: publicProcedure.query(() => ({
      plans: [
        { id: "basic", name: "Basic", price: 5.99, currency: "GBP", interval: "month", features: ["Unlimited AI Workout Plans", "Unlimited AI Meal Plans", "Unlimited Calorie Scans", "Voice Coaching & Audio Cues", "Workout Analytics & Charts", "Progress Photos (5/month)", "Basic Body Scan", "Offline Workout Mode", "PR Tracking", "Custom Timer Sounds"], notIncluded: ["Wearable Sync", "AI Coach Chat", "Form Checker", "Social Feed", "Meal Prep Plans"] },
        { id: "pro", name: "Pro", price: 11.99, currency: "GBP", interval: "month", popular: true, features: ["Everything in Basic", "Wearable Device Sync", "AI Coach Chat", "Exercise Form Checker", "Social Feed & Challenges", "Meal Prep Plans", "Unlimited Progress Photos", "Priority AI Processing", "Advanced AI Body Scan", "Real-time Form Analysis"], notIncluded: [] },
      ],
      stripeConfigured: isStripeConfigured(),
    })),
    getCurrentPlan: guestOrUserProcedure.query(async ({ ctx }) => {
      if (!ctx.user) return { plan: "free" as const, status: "active", billingCycle: "monthly" as const, currentPeriodEnd: null, cancelAtPeriodEnd: false };
      if (isStripeConfigured()) {
        return getSubscriptionStatus(ctx.user.id);
      }
      // Fallback: local-only subscription (no Stripe)
      const sub = await db.getUserSubscription(ctx.user.id);
      return { plan: (sub?.plan ?? "free") as "free" | "basic" | "pro", status: "active", billingCycle: "monthly" as const, currentPeriodEnd: null, cancelAtPeriodEnd: false };
    }),
    createCheckout: protectedProcedure
      .input(z.object({
        plan: z.enum(["basic", "pro"]),
        billingCycle: z.enum(["monthly", "annual"]),
        successUrl: z.string().url(),
        cancelUrl: z.string().url(),
      }))
      .mutation(async ({ ctx, input }) => {
        if (!isStripeConfigured()) throw new Error("Stripe is not configured");
        const result = await createCheckoutSession({
          userId: ctx.user.id,
          plan: input.plan,
          billingCycle: input.billingCycle,
          email: ctx.user.email ?? undefined,
          name: ctx.user.name ?? undefined,
          successUrl: input.successUrl,
          cancelUrl: input.cancelUrl,
        });
        if (!result) throw new Error("Failed to create checkout session");
        return result;
      }),
    createPortal: protectedProcedure
      .input(z.object({ returnUrl: z.string().url() }))
      .mutation(async ({ ctx, input }) => {
        if (!isStripeConfigured()) throw new Error("Stripe is not configured");
        const url = await createPortalSession(ctx.user.id, input.returnUrl);
        if (!url) throw new Error("Failed to create portal session");
        return { url };
      }),
    cancel: protectedProcedure.mutation(async ({ ctx }) => {
      if (!isStripeConfigured()) throw new Error("Stripe is not configured");
      const success = await cancelSubscription(ctx.user.id);
      if (!success) throw new Error("Failed to cancel subscription");
      return { success: true };
    }),
    reactivate: protectedProcedure.mutation(async ({ ctx }) => {
      if (!isStripeConfigured()) throw new Error("Stripe is not configured");
      const success = await reactivateSubscription(ctx.user.id);
      if (!success) throw new Error("Failed to reactivate subscription");
      return { success: true };
    }),
  }),
  aiCoach: router({
    /** One answer in the coach chat. */
    chat: guestOrUserProcedure
      .input(z.object({
        message: z.string().trim().min(1).max(2000),
        history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) })).max(40).default([]),
        profile: z.object({ goal: z.string().max(100).optional(), training: z.string().max(4000).optional() }).default({}),
      }))
      .mutation(async ({ ctx, input }) => {
        await checkAiLimit(ctx.user?.id, "aiCoach.chat");
        return askCoach(input.message, input.history, input.profile);
      }),
  }),

  // ── Voice Coach (ElevenLabs TTS) ────────────────────────────────────────────
  voice: router({
    /** Check if ElevenLabs TTS is available */
    getStatus: publicProcedure.query(() => ({
      available: isElevenLabsAvailable(),
      defaultVoices: COACHING_VOICES.map((v) => ({
        voiceId: v.voiceId,
        name: v.name,
        description: v.description,
        labels: v.labels,
      })),
    })),

    /** List available voices (curated coaching voices or all) */
    listVoices: guestOrUserProcedure
      .input(z.object({ includeAll: z.boolean().default(false) }).optional())
      .query(async ({ input }) => {
        const voices = await listVoices(input?.includeAll ?? false);
        return {
          voices: voices.map((v) => ({
            voiceId: v.voiceId,
            name: v.name,
            category: v.category,
            description: v.description,
            previewUrl: v.previewUrl,
            labels: v.labels,
          })),
        };
      }),

    /** Synthesize text to speech and return audio URL */
    synthesize: guestOrUserProcedure
      .input(z.object({
        text: z.string().min(1).max(5000),
        voiceId: z.string().optional(),
        modelId: z.string().optional(),
        stability: z.number().min(0).max(1).optional(),
        similarityBoost: z.number().min(0).max(1).optional(),
      }))
      .mutation(async ({ input }) => {
        if (!isElevenLabsAvailable()) {
          return {
            success: false as const,
            error: "Voice synthesis is not available. ElevenLabs API key not configured.",
            audioUrl: null,
            cached: false,
            durationEstimate: 0,
            characterCount: 0,
          };
        }

        try {
          const cleanText = prepareTextForSpeech(input.text);
          const result = await synthesizeSpeech({
            text: cleanText,
            voiceId: input.voiceId,
            modelId: input.modelId,
            stability: input.stability,
            similarityBoost: input.similarityBoost,
          });

          // Upload audio to S3 for client access
          const audioKey = `voice-coach/tts-${Date.now()}-${randomSuffix()}.mp3`;
          const { url } = await storagePut(audioKey, result.audioBuffer, "audio/mpeg");

          return {
            success: true as const,
            error: null,
            audioUrl: url,
            cached: result.cached,
            durationEstimate: estimateAudioDuration(cleanText),
            characterCount: result.characterCount,
          };
        } catch (err: any) {
          console.error("[Voice] Synthesis error:", err.message);
          return {
            success: false as const,
            error: err.message ?? "Synthesis failed",
            audioUrl: null,
            cached: false,
            durationEstimate: 0,
            characterCount: 0,
          };
        }
      }),
  }),
});
