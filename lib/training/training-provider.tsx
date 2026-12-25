/**
 * Opens the right person's workouts, keeps them backed up, and gives screens
 * one place to read and change the open workout.
 */
import NetInfo from "@react-native-community/netinfo";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { useAuth } from "@/hooks/use-auth";
import { useToday } from "@/hooks/use-today";
import { useGuestAuth } from "@/lib/guest-auth";
import { localDateOf } from "@/lib/local-date";
import { loadRestTimerSettings, getRestTimeForExercise } from "@/lib/rest-timer-settings";
import { isServerCurrent, trpc } from "@/lib/trpc";
import { afterWorkout, type WorkoutOutcome } from "./after-workout";
import { createWorkoutBackend } from "./backend";
import { historyChanged, keepAccountWorkouts, loadPastWorkouts, loadPreviousSets, onHistoryChange, type PastWorkout } from "./history";
import type { PlannedSession } from "./plan-parser";
import { adjustForEnergy, buildWeek, type Energy, type PlanState, type WeekView } from "./plan-store";
import { closeTraining, openTrainingFor, planStore, trainingStorage, trainingStore } from "./runtime";
import { createSession, type CompletedWorkout, type SessionEvent, type WorkoutSession } from "./session";
import { insist, listOutbox, newWorkoutId, type Owner, type TrainingState } from "./store";
import { backUpWorkouts } from "./sync";

/** How the backup of guided workouts is going. */
export interface BackupState {
  /** False for guests, whose workouts stay on the phone. */
  available: boolean;
  waiting: number;
  refused: number;
}

type SourceKind = WorkoutSession["source"]["kind"];

/** How often the phone notes that the app is still open. That much time at most is lost when it closes without warning. */
const SEEN_EVERY_MS = 15_000;

/** `Omit` on its own would merge every event into one shape. */
type WithoutTime<T> = T extends unknown ? Omit<T, "at"> : never;
export type SessionAction = WithoutTime<SessionEvent>;

export interface Training extends TrainingState {
  /** Changes the open workout. The time is stamped here. */
  act: (action: SessionAction) => void;
  /** Starts a workout. If another is still open, this one waits until the person decides about that one. */
  begin: (plan: PlannedSession, kind?: SourceKind) => Promise<void>;
  /** A workout asked for while another was open. */
  waiting: PlannedSession | null;
  /** Drops the waiting workout and stays with the open one. */
  keepOpenWorkout: () => void;
  /** Finishes or discards the open workout, then starts the waiting one. */
  replaceOpenWorkout: (how: "finish" | "discard") => Promise<void>;
  finish: () => Promise<{ workout: CompletedWorkout; outcome: Promise<WorkoutOutcome> } | null>;
  discard: () => Promise<void>;
  restoreDiscarded: () => Promise<boolean>;
  backup: BackupState;
  backUpNow: () => void;
  /** How many finished workouts would be gone without this phone. */
  onlyHere: number;
  /** Everything done so far, newest first. Null until it has been read. */
  past: PastWorkout[] | null;
  /** The phone could not read this person's workouts or plan. */
  cannotOpen: boolean;
  openAgain: () => void;
}

const TrainingContext = createContext<Training | null>(null);
const NO_BACKUP: BackupState = { available: false, waiting: 0, refused: 0 };

export function TrainingProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const { isGuest, loading: guestLoading } = useGuestAuth();
  const client = trpc.useUtils().client;
  const state = useSyncExternalStore(trainingStore.subscribe, trainingStore.getState, trainingStore.getState);
  const [backup, setBackup] = useState<BackupState>(NO_BACKUP);
  const [past, setPast] = useState<PastWorkout[] | null>(null);
  const [waiting, setWaiting] = useState<{ plan: PlannedSession; kind: SourceKind } | null>(null);
  const [unopened, setUnopened] = useState<Owner | null>(null);
  const { data: serverPlan } = trpc.workoutPlan.getActive.useQuery(undefined, { enabled: user !== null });
  const { data: serverWorkouts } = trpc.workoutPlan.getAllSessions.useQuery(undefined, { enabled: user !== null });

  const known = !authLoading && !guestLoading;
  const owner: Owner | null = user ? `user:${user.id}` : isGuest ? "guest" : null;

  const backUp = useCallback(async () => {
    const who = trainingStore.getState().owner;
    if (!who || who === "guest") {
      setBackup(NO_BACKUP);
      return;
    }
    const backend = createWorkoutBackend({
      logSession: (input) => client.workoutPlan.logSession.mutate(input),
      isCurrent: () => isServerCurrent(client),
    });
    const isCurrentOwner = () => trainingStore.getState().owner === who;
    const { backedUp, waiting, refused } = await backUpWorkouts(trainingStorage, who, backend, isCurrentOwner);
    if (backedUp > 0) historyChanged();
    // Something may have been finished while the queue was being sent.
    const left = (await listOutbox(trainingStorage, who)).filter((row) => !row.value.refused).length;
    if (isCurrentOwner()) setBackup({ available: true, waiting: Math.max(waiting, left), refused });
  }, [client]);

  const backUpNow = useCallback(() => {
    backUp().catch(() => {}); // It stays queued and is tried again later.
  }, [backUp]);

  const open = useCallback(() => {
    if (!known) return;
    (owner ? openTrainingFor(owner) : closeTraining()).then(
      () => {
        setUnopened(null);
        backUpNow();
      },
      () => setUnopened(owner),
    );
  }, [known, owner, backUpNow]);
  useEffect(open, [open]);

  useEffect(() => {
    let current = true;
    const read = () => {
      if (!owner) return setPast(null);
      insist(() => loadPastWorkouts(owner)).then(
        (list) => current && setPast(list),
        () => current && setPast((before) => before ?? []),
      );
    };
    setPast(null);
    if (known) read();
    const stop = onHistoryChange(read);
    return () => {
      current = false;
      stop();
    };
  }, [known, owner]);

  useEffect(() => {
    if (!serverPlan || owner !== `user:${serverPlan.userId}`) return;
    openTrainingFor(owner)
      .then(() => planStore.adoptServerPlan(serverPlan))
      .catch(() => {}); // The copy on the phone stays in use.
  }, [serverPlan, owner]);

  // Workouts from another phone, or from before the phone kept its own copy.
  useEffect(() => {
    if (!user || owner !== `user:${user.id}` || !serverWorkouts?.every((row) => row.userId === user.id)) return;
    keepAccountWorkouts(trainingStorage, owner, serverWorkouts).catch(() => {}); // They are asked for again next time.
  }, [serverWorkouts, owner, user]);

  // Time with the app closed is not workout time, so keep track of when it was open.
  const running = state.session?.status === "active";
  useEffect(() => trainingStore.reopened(), []);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      if (AppState.currentState === "active") trainingStore.seen(Date.now());
    }, SEEN_EVERY_MS);
    return () => clearInterval(timer);
  }, [running]);

  // Try again when the app comes forward or the connection returns.
  useEffect(() => {
    const appState = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        trainingStore.cameBack(Date.now());
        open();
      } else {
        trainingStore.seen(Date.now());
        trainingStore.flush().catch(() => {});
      }
    });
    let online = true;
    const network = NetInfo.addEventListener(({ isConnected }) => {
      if (isConnected && !online) backUpNow();
      online = isConnected !== false;
    });
    return () => {
      appState.remove();
      network();
    };
  }, [open, backUpNow]);

  const begin = useCallback<Training["begin"]>(async (plan, kind = "plan") => {
    const [rest, previous] = await Promise.all([loadRestTimerSettings(), loadPreviousSets()]);
    if (trainingStore.getState().session) {
      setWaiting({ plan, kind });
      return;
    }
    const now = Date.now();
    trainingStore.start(
      createSession({
        id: newWorkoutId(),
        now,
        localDate: localDateOf(new Date(now)),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        unit: "kg",
        plan,
        kind,
        defaultRest: (name) => getRestTimeForExercise(name, rest),
        previous,
      }),
    );
  }, []);

  const finish = useCallback<Training["finish"]>(async () => {
    const workout = await trainingStore.finish(Date.now());
    if (!workout) return null;
    historyChanged();
    backUpNow();
    return { workout, outcome: afterWorkout(workout) };
  }, [backUpNow]);

  const act = useCallback((action: SessionAction) => {
    trainingStore.dispatch({ ...action, at: Date.now() } as SessionEvent);
  }, []);
  const discard = useCallback(() => trainingStore.discard(), []);
  const restoreDiscarded = useCallback(() => trainingStore.restoreDiscarded(), []);

  const keepOpenWorkout = useCallback(() => setWaiting(null), []);
  const replaceOpenWorkout = useCallback<Training["replaceOpenWorkout"]>(
    async (how) => {
      if (!waiting) return;
      if (how === "finish") await finish();
      else await discard();
      setWaiting(null);
      await begin(waiting.plan, waiting.kind);
    },
    [waiting, finish, discard, begin],
  );

  const value = useMemo<Training>(
    () => ({
      ...state,
      act,
      begin,
      waiting: waiting?.plan ?? null,
      keepOpenWorkout,
      replaceOpenWorkout,
      finish,
      discard,
      restoreDiscarded,
      backup,
      backUpNow,
      onlyHere: (past ?? []).filter((workout) => !workout.inAccount).length,
      past,
      cannotOpen: unopened !== null && unopened === owner,
      openAgain: open,
    }),
    [state, act, begin, waiting, keepOpenWorkout, replaceOpenWorkout, finish, discard, restoreDiscarded, backup, backUpNow, past, unopened, owner, open],
  );
  return <TrainingContext.Provider value={value}>{children}</TrainingContext.Provider>;
}

export function useTraining(): Training {
  const training = useContext(TrainingContext);
  if (!training) throw new Error("useTraining must be used inside TrainingProvider");
  return training;
}

export interface PlanView extends PlanState {
  view: WeekView;
  energyToday: Energy | undefined;
  /** Today's session, adjusted for how the person said they feel. Null on a rest day or with no plan. */
  todaySession: PlannedSession | null;
}

/** The weekly plan and how far through it this week is. */
export function usePlan(): PlanView {
  const { past } = useTraining();
  const today = useToday();
  const state = useSyncExternalStore(planStore.subscribe, planStore.getState, planStore.getState);
  return useMemo(() => {
    const view = buildWeek(state.plan, past ?? [], state.week.marked, today);
    const energyToday = state.week.energy[localDateOf(today)];
    const planned = view.today.session;
    const todaySession = planned && !planned.isRest ? adjustForEnergy(planned, energyToday) : null;
    return { ...state, view, energyToday, todaySession };
  }, [state, past, today]);
}

/** The current time, refreshed while something on screen is counting. */
export function useNow(running: boolean, everyMs = 250): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [running, everyMs]);
  return now;
}
