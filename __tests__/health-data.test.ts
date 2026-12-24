import { beforeEach, describe, expect, it, vi } from "vitest";

const phone = vi.hoisted(() => ({ OS: "web" }));
vi.mock("react-native", () => ({ Platform: phone }));

import { fetchHealthData, fetchHealthHistory } from "../lib/health-service";

describe("health data", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  // Neither health library loads here, as on a phone where it is missing or refused.
  it.each(["web", "ios", "android"])("is empty, never made up, when nothing can be read on %s", async (os) => {
    phone.OS = os;
    const random = vi.spyOn(Math, "random");
    expect(await fetchHealthHistory(7)).toEqual([]);
    expect(await fetchHealthData()).toBeNull();
    expect(random).not.toHaveBeenCalled();
  });
});
