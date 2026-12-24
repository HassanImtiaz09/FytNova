/** What a membership's state means, in words. */

export interface Membership {
  plan: "free" | "basic" | "pro";
  /** Stripe's word for it: active, past_due, canceled and so on. */
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface MembershipSummary {
  title: string;
  detail: string;
  /** The last payment failed. */
  problem: boolean;
  /** Paid until a date, and then it stops. */
  ending: boolean;
}

const dateText = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export const planName = (plan: Membership["plan"]): string => ({ free: "Free", basic: "Basic", pro: "Pro" })[plan];

/** Null without a paid membership. */
export function describeMembership({ plan, status, currentPeriodEnd, cancelAtPeriodEnd }: Membership): MembershipSummary | null {
  if (plan === "free") return null;
  const title = `${planName(plan)} member`;
  const until = currentPeriodEnd ? dateText(currentPeriodEnd) : null;
  const ending = cancelAtPeriodEnd || status === "canceled";
  if (ending) return { title, detail: `${until ? `Ends on ${until}. ` : ""}You will not be charged again.`, problem: false, ending };
  if (status === "past_due" || status === "unpaid") return { title, detail: "Your last payment did not go through. Check your card in billing.", problem: true, ending };
  return { title, detail: until ? `Renews on ${until}.` : "Active.", problem: false, ending };
}
