import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useAuth } from "@/hooks/use-auth";
import type { Membership } from "@/lib/account/membership";
import { trpc } from "@/lib/trpc";

const NO_MEMBERSHIP: Membership = { plan: "free", status: "active", currentPeriodEnd: null, cancelAtPeriodEnd: false };

/** Where Stripe sends people back to. It only accepts web addresses. */
const returnUrl = () => `${Platform.OS === "web" ? window.location.origin : "https://fytnova.app"}/subscription`;

export function useMembership() {
  const { isAuthenticated } = useAuth({ autoFetch: false });
  const { data, isError, refetch } = trpc.subscription.getCurrentPlan.useQuery(undefined, { enabled: isAuthenticated, staleTime: 60_000 });
  const { mutateAsync: createPortal } = trpc.subscription.createPortal.useMutation();
  const { mutateAsync: cancelPlan } = trpc.subscription.cancel.useMutation();
  const { mutateAsync: keepPlan } = trpc.subscription.reactivate.useMutation();

  return {
    isAuthenticated,
    /** Null until the server has answered. */
    membership: isAuthenticated ? ((data as Membership | undefined) ?? null) : NO_MEMBERSHIP,
    unknown: isError && !data,
    refresh: async () => void (await refetch()),
    /** Card, invoices and receipts, on Stripe's own page. */
    openBilling: async () => {
      const { url } = await createPortal({ returnUrl: returnUrl() });
      if (Platform.OS === "web") return window.location.assign(url);
      await WebBrowser.openBrowserAsync(url);
      await refetch();
    },
    /** Stops it at the end of the paid period. */
    cancel: async () => {
      await cancelPlan();
      await refetch();
    },
    keep: async () => {
      await keepPlan();
      await refetch();
    },
  };
}
