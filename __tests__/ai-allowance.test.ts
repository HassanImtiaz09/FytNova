import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ status: vi.fn(), invokeLLM: vi.fn(), log: [] as string[] }));
vi.mock("../server/stripe", async (original) => ({ ...(await original<object>()), getSubscriptionStatus: mocks.status }));
vi.mock("../server/_core/llm", () => ({ invokeLLM: mocks.invokeLLM, uploadVideoToGeminiFileAPI: vi.fn() }));
vi.mock("../server/storage", () => ({ storagePut: vi.fn() }));
vi.mock("../server/_core/imageGeneration", () => ({ generateImage: vi.fn() }));

import { aiTrouble } from "../lib/ai-trouble";
import * as db from "../server/db";
import { appRouter } from "../server/routers";

const callerFor = (user: { id: number } | null) => appRouter.createCaller({ user, req: {}, res: {} } as never);
const answer = (content: string) => ({ choices: [{ message: { content } }] });
const scan = (user: { id: number } | null) => callerFor(user).receipt.scan({ photoUrl: "https://files.test/receipt.jpg" });
const receipt = '{"items": [{"name": "Milk", "category": "Dairy"}]}';

const take = vi.spyOn(db, "takeAiRequest");
const forget = vi.spyOn(db, "forgetAiRequest");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.status.mockResolvedValue({ plan: "basic" });
  mocks.invokeLLM.mockResolvedValue(answer(receipt));
  take.mockResolvedValue(41);
  forget.mockResolvedValue();
});

describe("the monthly AI allowance", () => {
  it("goes by the membership the person really has", async () => {
    await scan({ id: 7 });
    expect(take).toHaveBeenCalledWith(7, "basic", "receipt.scan");
    expect(forget).not.toHaveBeenCalled();
  });

  it("gives the answer back when none came", async () => {
    mocks.invokeLLM.mockRejectedValue(new Error("overloaded"));
    await expect(scan({ id: 7 })).rejects.toThrow();
    expect(forget).toHaveBeenCalledWith(41);
  });

  it("still tells the person what went wrong when giving back fails too", async () => {
    mocks.invokeLLM.mockRejectedValue(new Error("overloaded"));
    forget.mockRejectedValue(new Error("no database"));
    await expect(scan({ id: 7 })).rejects.toThrow("overloaded");
  });

  it("asks no AI once it is used up, and says so without selling anything", async () => {
    take.mockRejectedValue(new Error("AI_LIMIT_EXCEEDED:free:10:10"));
    const error = await scan({ id: 7 }).catch((e: Error) => e);
    expect(error).toMatchObject({ message: "AI_LIMIT_EXCEEDED:You have used this month's 10 AI answers. You get new ones on the first of next month." });
    expect(aiTrouble(error)).toBe("month");
    expect(mocks.invokeLLM).not.toHaveBeenCalled();
    expect(forget).not.toHaveBeenCalled();
  });

  it("does not count guests", async () => {
    await scan(null);
    expect(take).not.toHaveBeenCalled();
  });
});

it("never passes the server's own words on to the person", () => {
  expect(aiTrouble(new Error("Failed query: insert into `ai_usage` ..."))).toBe("failed");
  expect(aiTrouble(new Error("429 rate limit reached"))).toBe("busy");
  expect(aiTrouble(undefined)).toBe("failed");
});
