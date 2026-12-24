import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  storage: new Map<string, string>(),
  open: vi.fn(async () => null),
  exchange: vi.fn(),
  setToken: vi.fn(async () => {}),
  setUser: vi.fn(async () => {}),
}));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => mocks.storage.get(key) ?? null,
    setItem: async (key: string, value: string) => void mocks.storage.set(key, value),
    removeItem: async (key: string) => void mocks.storage.delete(key),
  },
}));
vi.mock("@/constants/oauth", () => ({ startOAuthLogin: mocks.open }));
vi.mock("@/lib/_core/api", () => ({ exchangeOAuthCode: mocks.exchange }));
vi.mock("@/lib/_core/auth", () => ({ setSessionToken: mocks.setToken, setUserInfo: mocks.setUser }));

import { finishSignIn, startSignIn } from "../lib/account/sign-in";

const link = { code: "code", state: "state" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  mocks.storage.clear();
  mocks.exchange.mockResolvedValue({ sessionToken: "token", user: { id: 7, openId: "open", name: "Sam", email: "sam@example.com", loginMethod: "google" } });
});

describe("signing in", () => {
  it("finishes a sign-in this phone started", async () => {
    await startSignIn();
    await finishSignIn(link);
    expect(mocks.setToken).toHaveBeenCalledWith("token");
    expect(mocks.setUser).toHaveBeenCalledWith(expect.objectContaining({ id: 7, name: "Sam" }));
  });

  it("ignores a link nobody on this phone asked for", async () => {
    await expect(finishSignIn(link)).rejects.toThrow();
    expect(mocks.exchange).not.toHaveBeenCalled();
    expect(mocks.setToken).not.toHaveBeenCalled();
  });

  it("accepts one link for each start, and only for a while", async () => {
    await startSignIn();
    await finishSignIn(link);
    await expect(finishSignIn(link)).rejects.toThrow();

    vi.useFakeTimers({ now: new Date("2026-12-24T10:00:00Z") });
    await startSignIn();
    vi.setSystemTime(new Date("2026-12-24T10:21:00Z"));
    await expect(finishSignIn(link)).rejects.toThrow();
  });

  it("stores nothing when the server does not complete it", async () => {
    mocks.exchange.mockResolvedValue({ sessionToken: "", user: null });
    await startSignIn();
    await expect(finishSignIn(link)).rejects.toThrow();
    expect(mocks.setToken).not.toHaveBeenCalled();
  });

  it("says so when the sign-in page cannot be opened", async () => {
    mocks.open.mockRejectedValueOnce(new Error("no browser"));
    await expect(startSignIn()).rejects.toThrow("no browser");
  });
});
