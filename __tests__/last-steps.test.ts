import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeRun, forgetProblem, LastSteps, readProblem } from "@/lib/last-steps/last-steps";

const APP = "FytNova 1.0.0, update 01a2a84e";
const at = (hour: number, minute: number, second = 0) => new Date(2026, 11, 25, hour, minute, second);

/** What stays on the phone when the app closes. */
function phone() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => void data.set(key, value),
    removeItem: async (key: string) => void data.delete(key),
  };
}

const settled = () => new Promise((done) => setImmediate(done));

describe("the last steps before the app closed", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(at(18, 3, 20));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Opens the app, uses it and leaves everything as it is at that moment. */
  async function run(storage: ReturnType<typeof phone>, act: (steps: LastSteps) => void | Promise<void>, app = APP) {
    const steps = new LastSteps();
    steps.showing(true);
    await steps.start(storage, app);
    await act(steps);
    await settled();
  }

  it("keeps them when the app was cut off while it was on screen", async () => {
    const storage = phone();
    await run(storage, (steps) => {
      steps.note("opened active-workout");
      vi.setSystemTime(at(18, 3, 25));
      steps.note("tapped How to do it");
    });
    expect(await readProblem(storage)).toBeNull(); // Nothing is known to be wrong yet.
    await run(storage, () => {}, "FytNova 1.0.1, update 77777777");
    expect(describeRun((await readProblem(storage))!)).toBe(
      `${APP}\n2026-12-25\n18:03:20 opened active-workout\n18:03:25 tapped How to do it\nThen the app closed by itself.`,
    );
  });

  it("says nothing after leaving the app or restarting it on purpose", async () => {
    const storage = phone();
    await run(storage, (steps) => steps.showing(false)); // Then the phone or the person closed it.
    await run(storage, (steps) => steps.stop());
    await run(storage, () => {});
    expect(await readProblem(storage)).toBeNull();
  });

  it("writes nothing more once a restart has begun", async () => {
    const storage = phone();
    await run(storage, async (steps) => {
      await steps.stop();
      steps.note("tapped Restart now");
    });
    expect(storage.data.size).toBe(0);
  });

  it("keeps what went wrong on a page, also when the app was left normally after that", async () => {
    const storage = phone();
    await run(storage, (steps) => {
      steps.failed(new TypeError("undefined is not a function"));
      steps.showing(false);
    });
    await run(storage, () => {});
    const text = describeRun((await readProblem(storage))!);
    expect(text).toContain("TypeError: undefined is not a function");
    expect(text).not.toContain("closed by itself");
  });

  it("keeps the problem through later runs until it is deleted", async () => {
    const storage = phone();
    await run(storage, (steps) => steps.note("tapped Create my plan"));
    await run(storage, (steps) => steps.showing(false));
    await run(storage, (steps) => steps.showing(false));
    expect((await readProblem(storage))?.steps).toHaveLength(1);
    await forgetProblem(storage);
    expect(await readProblem(storage)).toBeNull();
  });

  it("does not lose the last run when a step comes before that run was read", async () => {
    const storage = phone();
    await run(storage, (steps) => steps.note("tapped Create my plan"));
    const next = new LastSteps();
    const starting = next.start(storage, APP);
    next.note("opened (tabs)");
    await starting;
    expect((await readProblem(storage))?.steps[0].what).toBe("tapped Create my plan");
    expect(JSON.parse(storage.data.get("@last-steps/run")!).steps[0].what).toBe("opened (tabs)");
  });

  it("keeps the latest 30 steps", async () => {
    const storage = phone();
    await run(storage, (steps) => {
      for (let i = 1; i <= 35; i++) steps.note(`step ${i}`);
    });
    await run(storage, () => {});
    const { steps } = (await readProblem(storage))!;
    expect([steps.length, steps[0].what, steps[29].what]).toEqual([30, "step 6", "step 35"]);
  });

  it("never stands in the way of the app", async () => {
    const full = { ...phone(), setItem: () => Promise.reject(new Error("database or disk is full")) };
    const steps = new LastSteps();
    await expect(steps.start(full, APP)).resolves.toBeUndefined();
    expect(() => steps.failed(undefined)).not.toThrow();
    await expect(new LastSteps().start({ ...phone(), getItem: async () => "{half a rec" }, APP)).resolves.toBeUndefined();
    await settled();
  });
});
