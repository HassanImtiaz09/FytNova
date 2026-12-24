import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { trainingStorage } from "@/lib/training/runtime";
import { ownsEarlierData, type Owner } from "@/lib/training/store";
import { useTraining } from "@/lib/training/training-provider";
import { trpc } from "@/lib/trpc";

/** A guess an AI once made from a photo. New ones are paused. */
export interface BodyScan {
  date: string;
  bodyFatPercent?: number;
  weightKg?: number;
  photoUrl?: string;
  transformations?: { target_bf: number; imageUrl: string }[];
}

const ON_PHONE_KEY = "@body_scan_history";

/** They were saved without a name, so only the person the earlier data belongs to sees them. */
async function scansOnPhone(owner: Owner): Promise<BodyScan[]> {
  if (!(await ownsEarlierData(trainingStorage, owner))) return [];
  const saved: (BodyScan & { estimatedBodyFat?: number })[] = JSON.parse((await trainingStorage.getItem(ON_PHONE_KEY)) ?? "[]");
  return saved.map(({ estimatedBodyFat, ...scan }) => ({ ...scan, bodyFatPercent: scan.bodyFatPercent ?? estimatedBodyFat }));
}

/** Earlier scans, oldest first: the ones on this phone and the ones in the account. */
export function useBodyScans(): BodyScan[] {
  const { isAuthenticated } = useAuth({ autoFetch: false });
  const { data: inAccount } = trpc.bodyScan.getHistory.useQuery(undefined, { enabled: isAuthenticated });
  const { owner } = useTraining();
  const [onPhone, setOnPhone] = useState<BodyScan[]>([]);

  useEffect(() => {
    let current = true;
    setOnPhone([]);
    if (owner) scansOnPhone(owner).then((scans) => current && setOnPhone(scans), () => {});
    return () => {
      current = false;
    };
  }, [owner]);

  return useMemo(() => {
    // A signed-in person's scan was kept in both places, a few seconds apart, with the same photo.
    const account = (inAccount ?? []) as BodyScan[];
    const known = new Set(account.map((scan) => scan.photoUrl));
    return [...onPhone.filter((scan) => !scan.photoUrl || !known.has(scan.photoUrl)), ...account].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [inAccount, onPhone]);
}
