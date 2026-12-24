import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invokeLLM: vi.fn(),
  uploadVideo: vi.fn(),
  storagePut: vi.fn(async () => ({ url: "https://files.test/photo.jpg", key: "photo.jpg" })),
}));

vi.mock("../server/_core/llm", () => ({ invokeLLM: mocks.invokeLLM, uploadVideoToGeminiFileAPI: mocks.uploadVideo }));
vi.mock("../server/storage", () => ({ storagePut: mocks.storagePut }));
vi.mock("../server/_core/imageGeneration", () => ({ generateImage: vi.fn(async () => ({ url: undefined })) }));

import * as db from "../server/db";
import { appRouter } from "../server/routers";
import { readAiJson, UNREADABLE_ANSWER, isFilledList, isNumber } from "../server/ai-json";

const says = (content: unknown) => ({ choices: [{ message: { content } }] });
const guest = appRouter.createCaller({ user: null, req: {}, res: {} } as never);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.uploadVideo.mockResolvedValue({ fileUri: "gs://video", mimeType: "video/mp4" });
});

describe("reading an AI's JSON", () => {
  const hasScore = (a: any) => isNumber(a.score);

  it("reads plain and fenced JSON", () => {
    expect(readAiJson(says('{"score": 4}'), hasScore)).toEqual({ score: 4 });
    expect(readAiJson(says('```json\n{"score": 4}\n```'), hasScore)).toEqual({ score: 4 });
  });

  it.each([
    ["no answer", { choices: [] }],
    ["an empty answer", says("")],
    ["prose", says("Sure! Here is your plan.")],
    ["JSON cut short", says('{"score": 4')],
    ["null", says("null")],
    ["the wrong shape", says('{"grade": "good"}')],
    ["a number written as text", says('{"score": "4"}')],
  ])("refuses %s", (_, response) => {
    expect(() => readAiJson(response, hasScore)).toThrow(UNREADABLE_ANSWER);
  });

  it("does not count an empty list as an answer", () => {
    expect(isFilledList([])).toBe(false);
    expect(isFilledList([1])).toBe(true);
  });
});

describe("when the AI's answer can't be used", () => {
  const PHOTO = "https://files.test/me.jpg";
  const calls: [string, () => Promise<unknown>][] = [
    ["a workout plan", () => guest.workoutPlan.generate({ goal: "build_muscle", workoutStyle: "gym" })],
    ["a meal plan", () => guest.mealPlan.generate({ goal: "build_muscle", dietaryPreference: "omnivore" })],
    ["an exercise swap", () => guest.exerciseSwap.generate({ exerciseName: "Squat", muscleGroup: "Legs", dayFocus: "Legs" })],
    ["a check-in photo", () => guest.dailyCheckIn.assessPhoto({ photoUrl: PHOTO })],
    ["a form check", () => guest.workout.analyzeForm({ exerciseName: "Squat", videoBase64: "AAAA" })],
  ];

  it.each(calls)("%s is an error, not a made-up result", async (_, call) => {
    mocks.invokeLLM.mockResolvedValue(says("Sorry, I can't do that."));
    await expect(call()).rejects.toThrow(UNREADABLE_ANSWER);
  });

  it("saves no plan for a signed-in person either", async () => {
    vi.spyOn(db, "takeAiRequest").mockResolvedValue(null);
    const save = vi.spyOn(db, "createFitnessPlan").mockResolvedValue(1 as never);
    const member = appRouter.createCaller({ user: { id: 7 }, req: {}, res: {} } as never);
    mocks.invokeLLM.mockResolvedValue(says('{"schedule": []}'));
    await expect(member.workoutPlan.generate({ goal: "build_muscle", workoutStyle: "gym" })).rejects.toThrow(UNREADABLE_ANSWER);
    expect(save).not.toHaveBeenCalled();
  });
});

describe("a form check", () => {
  const check = (videoBase64?: string) => guest.workout.analyzeForm({ exerciseName: "Squat", videoBase64 });

  it("needs a video", async () => {
    await expect(check()).rejects.toThrow("The video did not arrive");
    expect(mocks.invokeLLM).not.toHaveBeenCalled();
  });

  it("gives no score when the video never reached the AI", async () => {
    mocks.uploadVideo.mockRejectedValue(new Error("network"));
    await expect(check("AAAA")).rejects.toThrow("could not be sent");
    expect(mocks.invokeLLM).not.toHaveBeenCalled();
  });

  it("says so when the exercise can't be seen", async () => {
    mocks.invokeLLM.mockResolvedValue(says('{"score": null, "feedback": ["Too dark"]}'));
    await expect(check("AAAA")).rejects.toThrow("not clear in the video");
  });

  it("passes a real score on", async () => {
    mocks.invokeLLM.mockResolvedValue(says('{"score": 71, "positives": ["Depth"]}'));
    expect(await check("AAAA")).toMatchObject({ score: 71, positives: ["Depth"] });
  });
});
