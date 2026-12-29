import { useState } from "react";
import { useCloud } from "../data/cloud";
import type { Subscription } from "../data/contracts";
import { checkoutProblem } from "../lib/checkout-problem";
import { longDate } from "../lib/format";
import { Button, Card } from "../ui/kit";
import { CHECKOUT_SOON } from "./cloud-offer";

/** the one line a failed charge shows, wherever the plan or its cloud is: the cloud is stopped, its way back, and until
 *  when its data is kept */
export function paymentNoticeText(fixBy: number, cloudName: string | null, trial = false): string {
  const name = cloudName ?? "your cloud";
  return trial ? `your trial ended. upgrade to keep using ${name}. its data is deleted on ${longDate(fixBy)}.`
    : `your payment didn't go through. update your card to get ${name} back. its data is kept until ${longDate(fixBy)}.`;
}

const HOLD_MAIL = `mailto:hello@dusk.bot?subject=${encodeURIComponent("my free trial is paused")}`;

/** a free trial paused early: nothing was charged, and a new checkout of the same plan brings its cloud back */
function TrialHoldNotice({ sub, fixBy }: { sub: Subscription; fixBy: number }) {
  const { catalog, checkout } = useCloud();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = () => {
    if (catalog?.checkoutOpen === false) { setError(CHECKOUT_SOON); return; }
    setBusy(true); setError(null);
    checkout({ source: "dash_billing", kind: "plan", selection: sub.selection, bundle: sub.bundle })
      .then((ok) => { if (!ok) setError(checkoutProblem()); }, () => setError(checkoutProblem()))
      .finally(() => setBusy(false));
  };
  return (
    <Card aria-live="polite" data-payment-notice data-trial-hold>
      <h2 className="text-16 font-medium tracking-[-0.02em] text-ink">your free trial is paused. nothing was lost. you weren't charged.</h2>
      <p className="mt-2 max-w-[560px] text-14 text-ink-2">your cloud was working hard while none of your bots were, so we paused it. your bots, chats and files are safe until {longDate(fixBy)}. start the plan to carry on right away.</p>
      <Button size="sm" variant="primary" className="mt-4" disabled={busy} onClick={start}>{busy ? "opening checkout" : "start my plan"}</Button>
      {error && <p role="alert" className="mt-2 text-13 text-bad">{error}</p>}
      <p className="mt-4 text-13 text-ink-3">think this is a mistake? we'll take a look. <a href={HOLD_MAIL} className="text-link whitespace-nowrap">write to us</a></p>
    </Card>
  );
}

export function PaymentNotice() {
  const { billing, clouds, updateCard } = useCloud();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const sub = billing?.subscription;
  if (sub?.status !== "past_due" || !sub.fixBy) return null;
  if (sub.trialHold) return <TrialHoldNotice sub={sub} fixBy={sub.fixBy} />;
  const name = sub.selection.desktop !== "none" ? clouds?.[0]?.name ?? "your cloud" : null;
  return (
    <Card className="flex flex-wrap items-center gap-4 !py-4" aria-live="polite" data-payment-notice>
      <div className="min-w-0 flex-1">
        <p className="text-14 text-ink">{paymentNoticeText(sub.fixBy, name, sub.trialUnpaid)}</p>
        {failed && <p role="alert" className="mt-1 text-13 text-bad">the card page didn't open. try again.</p>}
      </div>
      <Button size="sm" variant="primary" disabled={busy} onClick={() => {
        setBusy(true); setFailed(false);
        updateCard().catch(() => setFailed(true)).finally(() => setBusy(false));
      }}>{sub.trialUnpaid ? "upgrade" : "update card"}</Button>
    </Card>
  );
}
