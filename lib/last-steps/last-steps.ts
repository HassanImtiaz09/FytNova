/**
 * The last pages and buttons, written down while the app runs. When the app
 * closes by itself, nothing else is left to tell what it was doing.
 * It stays on the phone: the person can read it, copy it or delete it.
 */
import { localDateOf } from "@/lib/local-date";
import type { KeyValueStorage } from "@/lib/training/store";

type Storage = Pick<KeyValueStorage, "getItem" | "setItem" | "removeItem">;

const RUN_KEY = "@last-steps/run";
const PROBLEMS_KEY = "@last-steps/problems";
const STEPS_KEPT = 30;
const PROBLEMS_KEPT = 3;
const LONGEST_ERROR = 1200;

/** What is known about one time the app was open. */
export interface Run {
  /** The app's version and the phone as they were then. An update may have arrived since. */
  app: string;
  /** Nobody can close an app that is on screen, so a run that ends like this was cut off. */
  onScreen: boolean;
  steps: { at: number; what: string }[];
  error?: string;
}

const errorText = (error: unknown) => ((error instanceof Error && error.stack) || String(error)).slice(0, LONGEST_ERROR);

/** The runs that went wrong and were not deleted yet, the latest one last. */
export async function readProblems(storage: Storage): Promise<Run[]> {
  return JSON.parse((await storage.getItem(PROBLEMS_KEY)) ?? "[]");
}

export const forgetProblems = (storage: Storage) => storage.removeItem(PROBLEMS_KEY);

async function setAside(storage: Storage, run: Run): Promise<void> {
  const earlier = await readProblems(storage).catch(() => []);
  // "Try again" on a page that fails every time says nothing new.
  const others = earlier.filter(({ error }) => !error || error !== run.error);
  await storage.setItem(PROBLEMS_KEY, JSON.stringify([...others, run].slice(-PROBLEMS_KEPT)));
}

export class LastSteps {
  private storage: Storage | null = null;
  private run: Run = { app: "", onScreen: false, steps: [] };

  /** Sets the last run aside if it had a problem, then starts writing. Steps from before that are kept. */
  async start(storage: Storage, app: string): Promise<void> {
    try {
      const last: Run | null = JSON.parse((await storage.getItem(RUN_KEY)) ?? "null");
      if (last && (last.onScreen || last.error)) await setAside(storage, last);
    } catch {} // This run can still be written down.
    this.storage = storage;
    await this.change({ app });
  }

  /** Before restarting on purpose, which would look like a crash. */
  async stop(): Promise<void> {
    const { storage } = this;
    this.storage = null;
    await storage?.removeItem(RUN_KEY).catch(() => {});
  }

  note(what: string): void {
    void this.change({ steps: [...this.run.steps, { at: Date.now(), what }].slice(-STEPS_KEPT) });
  }

  showing(onScreen: boolean): void {
    void this.change({ onScreen });
  }

  /** The app closes because of this. The next start sets it aside. */
  failed(error: unknown): void {
    void this.change({ error: errorText(error) });
  }

  /** The app runs on without one page, so its next steps would soon push out the ones that matter. */
  async pageFailed(error: unknown): Promise<void> {
    const { storage, run } = this;
    if (!storage) return this.failed(error);
    await setAside(storage, { ...run, onScreen: false, error: errorText(error) }).catch(() => {});
  }

  private async change(changes: Partial<Run>): Promise<void> {
    this.run = { ...this.run, ...changes };
    await this.storage?.setItem(RUN_KEY, JSON.stringify(this.run)).catch(() => {});
  }
}

export const lastSteps = new LastSteps();

/** Writes a tap down before doing what it is for. "Log 640 kcal" becomes "Log # kcal": how much someone eats is private. */
export const noted = (label: string, action?: () => void) => () => {
  lastSteps.note(`tapped ${label.replace(/\d+([.,:]\d+)*/g, "#")}`);
  action?.();
};

/** The run as text to pass on. */
export function describeRun({ app, onScreen, steps, error }: Run): string {
  const time = (at: number) => new Date(at).toTimeString().slice(0, 8);
  const last = steps.at(-1);
  return [
    app,
    ...(last ? [localDateOf(new Date(last.at))] : []),
    ...steps.map(({ at, what }) => `${time(at)} ${what}`),
    ...(error ? [error] : []),
    ...(onScreen ? ["Then the app closed by itself."] : []),
  ].join("\n");
}
