import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { router, protectedProcedure, publicProcedure, guestOrUserProcedure } from "./_core/trpc";
import { db, invokeLLM, checkAiLimit, uploadVideoToGeminiFileAPI } from "./helpers";
import { isFilledList, isNumber, readAiJson } from "./ai-json";
import { workoutRecordSchema } from "../shared/workout-record.js";
import { logWorkoutSession } from "./workout-sessions";

export const workoutRouter = router({
  workoutPlan: router({
    // AI generation — works for guests (no DB save for guests)
    generate: guestOrUserProcedure
      .input(z.object({ goal: z.string(), workoutStyle: z.string(), daysPerWeek: z.number().default(4), fitnessLevel: z.string().default("intermediate") }))
      .mutation(async ({ ctx, input }) => {
        await checkAiLimit(ctx.user?.id, "workoutPlan.generate");
        const prompt = `Generate a complete 7-day workout plan as JSON for: Goal: ${input.goal.replace(/_/g," ")}, Style: ${input.workoutStyle}, Days/week: ${input.daysPerWeek}, Level: ${input.fitnessLevel}. Return: {"schedule":[{"day":"Monday","focus":"Push Day","isRest":false,"exercises":[{"name":"Bench Press","sets":"4x8","rest":"90s","notes":""}]}],"insight":"coaching tip"}`;
        const response = await invokeLLM({ messages: [{ role: "system", content: "You are an expert personal trainer. Always respond with valid JSON." }, { role: "user", content: prompt }], response_format: { type: "json_object" } });
        const planData = readAiJson(response, (a) => isFilledList(a.schedule));
        // Only save to DB if user is authenticated
        let planId: number | undefined;
        if (ctx.user) {
          planId = await db.createFitnessPlan(ctx.user.id, { planType: "workout", goal: input.goal, workoutStyle: input.workoutStyle, planJson: JSON.stringify(planData.schedule), insight: planData.insight });
        }
        return { id: planId, schedule: planData.schedule, insight: planData.insight };
      }),
    getActive: protectedProcedure.query(async ({ ctx }) => {
      const plan = await db.getActiveFitnessPlan(ctx.user.id, "workout");
      if (!plan) return null;
      return { ...plan, schedule: JSON.parse(plan.planJson) };
    }),
    logSession: protectedProcedure
      .input(z.object({
        planId: z.number().optional(), dayName: z.string().optional(), focus: z.string().optional(),
        completedExercises: z.array(z.string()).optional(), durationMinutes: z.number().optional(),
        record: workoutRecordSchema.optional(), expectedUserId: z.number().int().optional(),
      }))
      .mutation(({ ctx, input }) => logWorkoutSession(ctx.user.id, input)),
    getRecentSessions: protectedProcedure.query(async ({ ctx }) => db.getRecentWorkoutSessions(ctx.user.id, 10)),
    getAllSessions: protectedProcedure.query(async ({ ctx }) => db.getRecentWorkoutSessions(ctx.user.id, 500)),
  }),
  workout: router({
    /** Looks at a video of one exercise. Without a video it can read, it says so: it never scores an exercise it has not seen. */
    analyzeForm: guestOrUserProcedure
      .input(z.object({
        exerciseName: z.string(),
        videoBase64: z.string().optional(),
        /** Ignored here. Servers from before December 2026 skip the video unless it is set. */
        hasVideo: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        if (!input.videoBase64) throw new TRPCError({ code: "BAD_REQUEST", message: "The video did not arrive. Please record it again." });
        await checkAiLimit(ctx.user?.id, "workout.analyzeForm");
        const { fileUri, mimeType } = await uploadVideoToGeminiFileAPI(
          Buffer.from(input.videoBase64, "base64"),
          "video/mp4",
          `form-check-${input.exerciseName.replace(/\s+/g, "-").toLowerCase()}`,
        ).catch((error: Error) => {
          console.warn("[Form Check] Video upload failed:", error.message);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The video could not be sent for checking. Please try again." });
        });
        const prompt = `Look at this video of the exercise "${input.exerciseName}". Describe only what is visible. If the exercise or the body can't be seen clearly, set score to null and say so in feedback. Return JSON: {"score": number 0-100 or null, "grade": "poor"|"fair"|"good"|"excellent"|null, "exerciseName": string, "positives": string[], "corrections": string[], "feedback": string[], "overallTip": string}`;
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are an experienced strength coach. Always respond with valid JSON." },
            { role: "user", content: [{ type: "text", text: prompt }, { type: "file_url", file_url: { url: fileUri, mime_type: mimeType as "video/mp4" } }] },
          ],
          response_format: { type: "json_object" },
        });
        const answer = readAiJson(response, (a) => a.score === null || isNumber(a.score));
        if (answer.score === null) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "The exercise was not clear in the video. Film your whole body from the side, in good light." });
        }
        return { ...answer, source: "gemini" as const };
      }),

  }),
  exerciseSwap: router({
    // AI-powered exercise swap — generates alternatives targeting the same muscle group
    generate: guestOrUserProcedure
      .input(z.object({
        exerciseName: z.string(),
        muscleGroup: z.string(),
        dayFocus: z.string(),
        workoutStyle: z.string().default("gym"),
        reason: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const prompt = `You are an expert personal trainer. The user wants to swap "${input.exerciseName}" from their ${input.dayFocus} workout. Target muscle: ${input.muscleGroup}. Style: ${input.workoutStyle}. ${input.reason ? `Reason: ${input.reason}` : ""}

Generate exactly 5 alternative exercises that target the same muscle group(s). Each must be practical for the given workout style.

Return JSON:
{"alternatives":[{"name":"Exercise Name","sets":"4x10","reps":"10-12","rest":"90s","muscleGroup":"${input.muscleGroup}","equipment":"Barbell","difficulty":"intermediate","notes":"Form cue or tip","reason":"Why this is a good swap"}]}`;
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are a professional personal trainer. Always respond with valid JSON only." },
            { role: "user", content: prompt },
          ],
          response_format: { type: "json_object" },
        });
        return { alternatives: readAiJson(response, (a) => isFilledList(a.alternatives)).alternatives };
      }),

  }),
  dailyCheckIn: router({
    // AI body fat assessment from photo
    assessPhoto: guestOrUserProcedure
      .input(z.object({ photoUrl: z.string(), previousBF: z.number().optional(), goal: z.string().optional() }))
      .mutation(async ({ ctx, input }) => {
        await checkAiLimit(ctx.user?.id, "dailyCheckIn.assessPhoto");
        const prompt = `You are a fitness coach and body composition expert. Analyse this progress photo and provide an assessment. Describe only what is visible. If you can't tell, use null. Return JSON: {"estimatedBF": number or null, "trend": "improving"|"steady"|null, "bfChange": number or null, "motivationalMessage": string, "tips": string[], "bodyComposition": {"muscleDefinition": string or null, "visibleProgress": boolean or null, "areasImproving": string[], "areasToFocus": string[]}}. ${input.previousBF ? `The estimate before this one was ${input.previousBF}%. ` : ""}Be kind and plain. Goal: ${input.goal ?? "general fitness"}.`;
        const messages: any[] = [{ role: "system", content: "You are a supportive fitness coach. Always respond with valid JSON." }, { role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: input.photoUrl } }] }];
        const response = await invokeLLM({ messages, response_format: { type: "json_object" } });
        return readAiJson(response, (a) => isNumber(a.estimatedBF));
      }),
    saveCheckIn: protectedProcedure
      .input(z.object({ photoUrl: z.string().optional(), weightKg: z.number().optional(), bodyFatPercent: z.number().optional(), notes: z.string().optional() }))
      .mutation(async ({ ctx, input }) => {
        return db.createProgressPhoto(ctx.user.id, { photoUrl: input.photoUrl ?? "", note: input.notes });
      }),

  }),
});
