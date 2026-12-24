import { expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ tell: (_user: { id: number } | null) => {} }));
vi.mock("react-native", () => ({ Platform: { OS: "android" } }));
vi.mock("@/lib/_core/api", () => ({}));
vi.mock("@/lib/_core/auth", () => ({ onUserChange: (listener: typeof auth.tell) => void (auth.tell = listener) }));

import { queryClient } from "@/lib/query-client";
import "@/hooks/use-auth";

it("forgets what the account answered as soon as someone else, or nobody, is signed in", () => {
  const profile = () => queryClient.getQueryData(["profile"]);
  auth.tell({ id: 1 });
  queryClient.setQueryData(["profile"], "Alice");
  auth.tell({ id: 1 }); // Her details were refreshed.
  expect(profile()).toBe("Alice");
  auth.tell(null);
  expect(profile()).toBeUndefined();

  auth.tell({ id: 1 });
  queryClient.setQueryData(["profile"], "Alice");
  auth.tell({ id: 2 });
  expect(profile()).toBeUndefined();
});
