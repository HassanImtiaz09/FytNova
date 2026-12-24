/** Membership: what someone has, and how to change or stop it. Nothing is sold here until prices are approved. */
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { Button, Header, Notice, Screen, Sheet, Text } from "@/components/ds";
import { useMembership } from "@/hooks/use-membership";
import { describeMembership, planName, type MembershipSummary } from "@/lib/account/membership";

type Job = "billing" | "cancel" | "keep";

const FAILED: Record<Job, string> = {
  billing: "Billing could not be opened. Please try again.",
  cancel: "It was not cancelled, and nothing has changed. Please try again.",
  keep: "Nothing has changed. Please try again.",
};

function Member({ summary, name, jobs }: { summary: MembershipSummary; name: string; jobs: Record<Job, () => Promise<void>> }) {
  const [busy, setBusy] = useState<Job | null>(null);
  const [failed, setFailed] = useState<Job | null>(null);
  const [asking, setAsking] = useState(false);

  const run = async (job: Job) => {
    setAsking(false);
    setFailed(null);
    setBusy(job);
    try {
      await jobs[job]();
    } catch {
      setFailed(job);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Notice tone={summary.problem ? "warning" : "success"} title={summary.title} body={summary.detail} />
      {failed ? <Notice tone="warning" title="That did not work" body={FAILED[failed]} /> : null}
      <Button label="Card, invoices and billing" variant={summary.problem ? "primary" : "secondary"} loading={busy === "billing"} disabled={!!busy} onPress={() => run("billing")} />
      {summary.ending ? (
        <Button label={`Keep ${name}`} loading={busy === "keep"} disabled={!!busy} onPress={() => run("keep")} />
      ) : (
        <Button label={`Cancel ${name}`} variant="ghost" loading={busy === "cancel"} disabled={!!busy} onPress={() => setAsking(true)} />
      )}
      <Sheet visible={asking} onClose={() => setAsking(false)} title={`Cancel ${name}?`}>
        <Text tone="muted">You keep it for the time you have paid for. After that you will not be charged, and everything you logged stays yours.</Text>
        <Button label={`Cancel ${name}`} variant="secondary" destructive onPress={() => run("cancel")} />
        <Button label={`Keep ${name}`} variant="ghost" onPress={() => setAsking(false)} />
      </Sheet>
    </>
  );
}

export default function MembershipScreen() {
  const router = useRouter();
  const { isAuthenticated, membership, unknown, refresh, openBilling, cancel, keep } = useMembership();
  const summary = membership && describeMembership(membership);
  return (
    <Screen header={<Header back />} title="Membership.">
      {unknown ? <Notice tone="warning" title="We could not check your membership" body="Nothing about it has changed." action={{ label: "Try again", onPress: refresh }} /> : null}
      {membership && summary ? <Member summary={summary} name={planName(membership.plan)} jobs={{ billing: openBilling, cancel, keep }} /> : null}
      {membership && !summary ? (
        <>
          <Notice title="Nothing to buy" body="Nothing in FytNova is for sale right now. You will see the price, and what you get for it, before anyone asks you to pay." />
          {isAuthenticated ? null : <Button label="Already a member? Sign in" variant="secondary" onPress={() => router.push("/login")} />}
        </>
      ) : null}
    </Screen>
  );
}
