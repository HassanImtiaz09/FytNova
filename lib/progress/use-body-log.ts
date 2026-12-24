import { useCallback, useEffect, useMemo, useState } from "react";
import { trainingStorage, trainingStore } from "@/lib/training/runtime";
import type { Owner } from "@/lib/training/store";
import { useTraining } from "@/lib/training/training-provider";
import { isServerCurrent, trpc } from "@/lib/trpc";
import { ACCOUNT_LIMIT, backUpBodyLog, changeBodyLog, loadBodyLog, onBodyLogChange, waitsForBackup, type BodyAccount, type BodyEntry } from "./body-log";
import { forgetPhoto } from "./photo-files";

export type NewBodyEntry = Omit<BodyEntry, "id" | "guessed" | "accountId" | "checkInId">;

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const isOnlyPhoto = ({ weightKg, bodyFatPercent, note }: BodyEntry) => weightKg === undefined && bodyFatPercent === undefined && !note;

export function useBodyLog() {
  const { owner, ready } = useTraining();
  const { client } = trpc.useUtils();
  const [read, setRead] = useState<{ owner: Owner; log: BodyEntry[] } | null>(null);
  const [unreadable, setUnreadable] = useState(false);

  const account = useMemo<BodyAccount>(
    () => ({
      isReady: () => isServerCurrent(client),
      entries: () => client.progressEntry.list.query({ limit: ACCOUNT_LIMIT }),
      checkIns: () => client.progressCheckin.list.query({ limit: ACCOUNT_LIMIT }),
      save: async ({ at, weightKg, bodyFatPercent, note }) =>
        (await client.progressEntry.save.mutate({ recordedAt: at, weightKg, bodyFatPercent, note })).id,
    }),
    [client],
  );

  const backUp = useCallback(
    async () => {
      if (!owner || owner === "guest") return;
      // Without a connection it waits on the phone, and the next visit tries again.
      await backUpBodyLog(trainingStorage, owner, account, () => trainingStore.getState().owner === owner).catch(() => {});
    },
    [account, owner],
  );

  useEffect(() => {
    if (!ready || !owner) return;
    let current = true;
    const reload = () =>
      loadBodyLog(trainingStorage, owner).then(
        (log) => current && setRead({ owner, log }),
        () => current && setUnreadable(true),
      );
    reload();
    const stop = onBodyLogChange(reload);
    void backUp();
    return () => {
      current = false;
      stop();
    };
  }, [backUp, owner, ready]);

  const change = async (edit: (log: BodyEntry[]) => BodyEntry[]) => {
    if (!owner) throw new Error("Nobody's log is open");
    await changeBodyLog(trainingStorage, owner, edit);
  };

  /** Deletes it from the account first, so it cannot come back. Needs a connection if it was backed up. */
  const remove = async ({ id, accountId, checkInId, photo }: BodyEntry) => {
    if (accountId !== undefined) await client.progressEntry.delete.mutate({ id: accountId });
    if (checkInId !== undefined) await client.progressCheckin.delete.mutate({ id: checkInId });
    await change((log) => log.filter((entry) => entry.id !== id));
    if (photo) await forgetPhoto(photo).catch(() => {});
  };

  return {
    /** Newest first. Null while it loads. */
    log: read && read.owner === owner ? read.log : null,
    unreadable,
    waiting: owner !== "guest" && !!read?.log.some(waitsForBackup),
    add: async (entry: NewBodyEntry) => {
      await change((log) => [...log, { ...entry, id: newId() }]);
      void backUp();
    },
    remove,
    /** Keeps the numbers and the note that were added with the photo. */
    removePhoto: async (entry: BodyEntry) => {
      const { photo } = entry;
      if (!photo) return;
      if (isOnlyPhoto(entry)) return remove(entry);
      await change((log) => log.map((mine) => (mine.id === entry.id ? { ...mine, photo: undefined } : mine)));
      await forgetPhoto(photo).catch(() => {});
    },
  };
}
