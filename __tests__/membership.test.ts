import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ status: vi.fn(), enforce: vi.fn() }));
vi.mock("../server/stripe", () => ({ getSubscriptionStatus: mocks.status }));
vi.mock("../server/db", () => ({ enforceAiLimit: mocks.enforce }));
vi.mock("../server/_core/llm", () => ({ invokeLLM: vi.fn(), uploadVideoToGeminiFileAPI: vi.fn() }));
vi.mock("../server/storage", () => ({ storagePut: vi.fn() }));
vi.mock("../server/_core/imageGeneration", () => ({ generateImage: vi.fn() }));

import { checkAiLimit } from "../server/helpers";
import { describeMembership, type Membership } from "../lib/account/membership";
import { buildAchievementList, checkUnlocks } from "../lib/achievements";

vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));

const member = (changes: Partial<Membership> = {}): Membership => ({ plan: "pro", status: "active", currentPeriodEnd: "2027-01-20T12:00:00.000Z", cancelAtPeriodEnd: false, ...changes });

describe("what the membership page says", () => {
  it("says when it renews, ends or needs attention", () => {
    expect(describeMembership(member())).toMatchObject({ title: "Pro member", detail: "Renews on 20 January 2027.", problem: false, ending: false });
    expect(describeMembership(member({ cancelAtPeriodEnd: true }))).toMatchObject({ detail: "Ends on 20 January 2027. You will not be charged again.", ending: true });
    expect(describeMembership(member({ status: "past_due" }))).toMatchObject({ problem: true });
  });

  it("has nothing to say without a paid membership", () => {
    expect(describeMembership(member({ plan: "free" }))).toBeNull();
  });
});

describe("the monthly AI allowance", () => {
  beforeEach(() => vi.clearAllMocks());

  it("goes by the membership the person really has", async () => {
    mocks.status.mockResolvedValue({ plan: "basic" });
    await checkAiLimit(7, "aiCoach.chat");
    expect(mocks.enforce).toHaveBeenCalledWith(7, "basic", "aiCoach.chat");
  });

  it("explains itself without selling anything", async () => {
    mocks.status.mockResolvedValue({ plan: "free" });
    mocks.enforce.mockRejectedValue(new Error("AI_LIMIT_EXCEEDED:free:10:10"));
    await expect(checkAiLimit(7, "aiCoach.chat")).rejects.toThrow("AI_LIMIT_EXCEEDED:You have used this month's 10 AI answers. You get new ones on the first of next month.");
  });
});

describe("badges for food, weight and photos", () => {
  it("can't be earned any more", () => {
    expect(checkUnlocks("meals_logged", 1, 0, new Set())).toEqual([]);
    expect(checkUnlocks("workouts_completed", 1, 0, new Set()).map((badge) => badge.id)).toEqual(["first_workout"]);
  });

  it("are only shown to someone who already earned them", () => {
    const shown = (unlocks: Record<string, string>) => buildAchievementList({ meals_logged: 40 }, unlocks).map((badge) => badge.id);
    expect(shown({})).not.toContain("first_meal");
    expect(shown({ first_meal: "2026-11-01T08:00:00.000Z" })).toContain("first_meal");
    expect(shown({ first_meal: "2026-11-01T08:00:00.000Z" })).not.toContain("meals_25");
  });
});
