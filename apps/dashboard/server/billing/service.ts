import { createHash, randomBytes } from "node:crypto";
import { CANCEL_ANSWERS, CLOUD_SWATCHES, RETENTION_OFFERS, RETENTION_OUTCOMES, RETENTION_STEPS, checkoutSource } from "../../../../shared/billing-api.ts";
import type { CancelAnswer, RetentionInput, RetentionView, FunnelRow, FunnelView, DeletionBlocker, BillingErrorCode, BillingOverview, CancelSurvey, Cart, ChangePreview, ChangeTiming, CheckoutAnswer, CheckoutItem, InvoicePage, LicenseCheck, LicenseView, SubscriptionView } from "../../../../shared/billing-api.ts";
import type { CloudsService, DesktopPlan, StoredCloud } from "../clouds/types.ts";
import { paidCloud, reopenedUntil } from "../clouds/service.ts";
import { BILLING_CONFIG, catalogView } from "./plans.ts";
import { TRIAL_DATA_DAYS } from "../../../cloud-service/src/retention.ts";
import type { BillingConfig } from "./plans.ts";
import { changeTiming, dodoCart, dodoCartKeys, parseCart, quote, sameCart, trialCovers, trialProduct } from "./pricing.ts";
import type { AccountClosure, BillingMode, BillingStore, CloudAction, DunningStep, PaymentProblem, PendingChange, ScheduledChange, StoredCheckout, StoredSubscription, StoredWinback, TrialFlag, TrialRefusal } from "./store.ts";
import { isPaused, paidFor } from "./store.ts";
import { BillingProviderError, SYNC_PAGE } from "./types.ts";
import type { AccountRef, BillingEvent, BillingProvider, ChangeMode, ProviderCard } from "./types.ts";
import { detailsOf } from "./webhook-signature.ts";
import type { WebhookHeaders } from "./webhook-signature.ts";
import { appendLedger, draft, moneyOf } from "./ledger.ts";
import type { LedgerDraft, LedgerEntry } from "./ledger.ts";
import type { Attribution } from "./store.ts";
import { checkoutName } from "./dodo-provider.ts";
import { emailStem, trialEmail } from "./trial-risk.ts";
import { abusive, createTrialGuard } from "./trial-guard.ts";
import type { TrialGuardOptions, TrialNote, TrialStart } from "./trial-guard.ts";
import type { HomeWork, MachineUse, UseLook } from "./trial-use.ts";

export class BillingError extends Error {
  status: number; code: BillingErrorCode; url?: string | null; blockers?: DeletionBlocker[];
  /** words for the person that fit this very ask, instead of the code's own */
  said?: string;
  constructor(status: number, code: BillingErrorCode, url?: string | null) { super(code); this.status = status; this.code = code; if (url !== undefined) this.url = url; }
}
/** which failed charges are charged again on PAYMENT_RETRY_DAYS (DUSK_BILLING_RETRY): none, only plans that were paid
 *  before, or trial-end charges too */
export type PaymentRetryMode = "off" | "paid" | "all";
export interface BillingServiceOptions {
  /** default off */
  retry?: PaymentRetryMode;
  store: BillingStore; provider: BillingProvider; clouds: CloudsService; config?: BillingConfig; publicUrl: string; now?: () => number; random?: (bytes: number) => string;
  /** told after a change is stored: an email goes out for each; never throws into billing */
  notify?: (notice: BillingNotice) => void;
  /** each new ledger row, after it is stored; never throws into billing */
  onLedger?: (entry: LedgerEntry) => void;
  /** when after start the ended plans are read back from the provider once (reconcileEndedAtProvider) */
  reconcileDelayMs?: number;
  /** each cancel flow step, after it is stored; never throws into billing */
  onRetention?: (entry: { accountId: string } & RetentionInput) => void;
  /** the trial rules (trial-guard.ts); without them a trial is only bound to its address and card */
  trials?: TrialGuardOptions;
  /** the provider's mode, stamped on each new subscription and payment: dodo test or live; the fake provider is test */
  mode?: BillingMode;
}
/** the stay-on discount: once per account, on a monthly plan's next three renewals */
export const RETENTION_DISCOUNT = { percent: 30, cycles: 3 } as const;
export type BillingNotice =
  | { kind: "receipt"; accountId: string; invoiceId: string; amountCents: number; currency: string; description: string; paidAt: number;
      periodStart: number | null; periodEnd: number | null; renews: boolean; first: boolean; cloudId: string | null; revived: boolean;
      /** a paid trial's charge: the plan's own first one is `thenCents` at `at` */
      trialCharge?: { days: number; thenCents: number; at: number } }
  | { kind: "payment_failed"; accountId: string; amountCents: number; currency: string; description: string; cloudId: string | null; fixBy: number | null; trial: boolean }
  | { kind: "payment_reminder"; step: DunningStep; accountId: string; amountCents: number; currency: string; description: string; cloudId: string | null; fixBy: number }
  | { kind: "payment_recovered"; accountId: string; description: string; cloudId: string | null }
  | { kind: "cancelled"; accountId: string; description: string; cloudId: string | null; endsAt: number | null; graceDays: number }
  | { kind: "winback"; accountId: string; description: string; cloudId: string | null; endsAt: number | null; graceDays: number };
const day = 86_400_000;
/** what a person reads when their plan starts without a trial; the page and the refused click say the same */
export const TRIAL_COPY = {
  trial_unavailable: "a free trial isn't available on this account. you can still start any plan today, paid from day one. questions? write to hello@dusk.bot.",
  trial_smaller: "your free trial runs on plus. start it there, or take pro today, paid from day one. questions? write to hello@dusk.bot.",
} as const;
const dollarsOf = (cents: number) => `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;
const dayOf = (at: number) => { const date = new Date(at); return `${date.getUTCDate()} ${["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"][date.getUTCMonth()]} ${date.getUTCFullYear()}`; };
/** the same beside the plans, where none is chosen yet */
const paidTrialNote = (days: number, today: string, prices: string, from: string) => `you can try a plan for ${days} days for ${today}. ${today} is charged today, then the plan's normal price from ${from} unless you cancel before that: ${prices}. tax is added where it applies. one trial per person. questions? write to hello@dusk.bot.`;
/** what choosing a plan with a paid trial does: the charge today, the one after, and its day */
export const paidTrialWords = (plan: string, days: number, feeCents: number, thenCents: number, interval: Cart["interval"], at: number) =>
  `this starts ${plan} with ${days} days for ${dollarsOf(feeCents)}. ${dollarsOf(feeCents)} is charged today, then ${dollarsOf(thenCents)} a ${interval} from ${dayOf(at)} unless you cancel before that. tax is added where it applies. one trial per person. to go on, choose the plan again.`;
/** a page still sold the paid trial and this checkout is not one: what it really does */
export const otherTermsWords = (plan: string, cents: number, interval: Cart["interval"], free: { days: number; at: number } | null, second: boolean) =>
  (free ? `your trial is free: ${plan} costs nothing for ${free.days} days, then ${dollarsOf(cents)} a ${interval} from ${dayOf(free.at)} unless you cancel before that.`
    : `there is no trial on this one. ${plan} is ${dollarsOf(cents)} a ${interval}, charged from today${second ? ", as a second plan beside the one you have" : ""}.`) + " tax is added where it applies. to go on, choose the plan again.";
/** a paid trial's terms once said stand this long: past it the day in them may be wrong */
const TERMS_FRESH_MS = 60 * 60_000;
/** how long the provider keeps a payment page payable */
const PAGE_LIVES_MS = 24 * 60 * 60_000;
/** a page paid just before it closed is asked about until this long after it opened, and one that says nothing an hour after it closed is left at that */
const PAGE_ASKED_MS = 2 * PAGE_LIVES_MS, PAGE_QUIET_MS = PAGE_LIVES_MS + 60 * 60_000;
/** how long the charge of a second plan is looked for before the plan is cancelled without it */
const SECOND_LOOK_MS = 12 * 60 * 60_000;
/** a paid trial the provider started whose charge was never seen: asked for after a moment, and let go after a day */
export const FEE_WAIT = { lookMs: 2 * 60_000, againMs: 10 * 60_000, giveUpMs: 24 * 60 * 60_000 } as const;
/** the winback email goes this many days after a person turned renewal off; one the sweep reaches past `lateDays` is let go */
export const WINBACK = { afterDays: 7, lateDays: 14 } as const;
/** a desktop's cancel survey (POST feedback) this recent is the one its cancel (POST clouds/:id/cancel) answers */
const SURVEY_MATCH_MS = 30 * 60_000;
/** after a failed paid renewal: the reminder 14 days in, and the last one this many days before the data is deleted */
export const DUNNING = { reminderDay: 14, finalDaysBefore: 3 } as const;
/** whether `next` is a whole period of the plan after `end`, and not that same end worked out again a little later, as the provider does
 *  when a plan starts: whichever of the two it is nearer to. a renewal charged early still lands far past the halfway mark */
const laterPeriod = (interval: Cart["interval"], end: number, next: number) => next - end > (interval === "year" ? 365 : 30) * 86_400_000 / 2;
/** a scheduled change's renewal may arrive this much before the date we stored */
const SCHEDULED_EARLY_MS = 3_600_000;
/** a change sent to the provider and not seen back by then was not made there (an unpaid card check, say) */
export const PENDING_CHANGE_TTL_MS = 60 * 60_000;
/** an open-ended comp's period end: far enough out that every entitlement check reads it as current */
export const OPEN_ENDED_AT = Date.UTC(2100, 0, 1);
/** a second start of the same plan this soon after the first is the same click again: it gets the page already made */
export const CHECKOUT_REUSE_MS = 60_000;
/** how far back a paid checkout that never became a plan is looked for at the provider */
export const RECOVER_WINDOW_MS = 30 * 86_400_000;
/** lost starts read back from the provider in one pass of the timer */
export const RECOVER_PER_PASS = 5;
/** new checkout pages one account may open in a short while, under the hourly limit: a person comparing plans opens a
 * few, a script opens one a second */
export const CHECKOUT_BURST = { count: 5, windowMs: 10 * 60_000 } as const;
/** days after a failed charge when it is charged again on the saved card (dodo allows 3 manual retries per invoice);
 *  the last is before a trial's data goes on day 7 */
export const PAYMENT_RETRY_DAYS = [1, 3, 6] as const;
/** a plan the operator gave rather than sold: its own checkout source, and what its one payment records */
export interface OperatorGrant { source: "ops_grant" | "admin_comp"; amountCents?: number }
const emailOf = (email: string) => email.trim().toLowerCase();
function fail(status: number, code: BillingErrorCode): never { throw new BillingError(status, code); }
function serviceError(error: unknown): never { if (error instanceof BillingError) throw error; throw new BillingError(503, "unavailable"); }
function guarded<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  return (...args) => { try { const result = fn(...args); return result instanceof Promise ? result.catch(serviceError) as R : result; } catch (error) { return serviceError(error); } };
}
function surveyOf(input: unknown): CancelSurvey {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail(400, "invalid_request");
  const value = input as Record<string, unknown>;
  if (!CANCEL_ANSWERS.includes(value.answer as CancelSurvey["answer"]) || Object.keys(value).some(key => !["answer", "expected", "improve", "offer"].includes(key))) fail(400, "invalid_request");
  if (value.offer !== undefined && !RETENTION_OFFERS.includes(value.offer as NonNullable<CancelSurvey["offer"]>)) fail(400, "invalid_request");
  const survey: CancelSurvey = { answer: value.answer as CancelSurvey["answer"], ...(value.offer === undefined ? {} : { offer: value.offer as NonNullable<CancelSurvey["offer"]> }) };
  for (const key of ["expected", "improve"] as const) if (value[key] !== undefined) {
    if (typeof value[key] !== "string" || value[key].trim().length > 2000) fail(400, "invalid_request");
    survey[key] = value[key].trim();
  }
  return survey;
}

export function createBillingService(options: BillingServiceOptions) {
  const { store, provider, clouds } = options, state = store.state, config = options.config ?? BILLING_CONFIG;
  const now = options.now ?? Date.now, random = options.random ?? (bytes => randomBytes(bytes).toString("base64url"));
  const publicUrl = guarded(() => new URL(options.publicUrl).origin)();
  state.cloudActions ??= []; state.teamInvites ??= []; state.teamLeaves ??= []; state.refunds ??= []; state.closures ??= []; state.providerCancels ??= []; state.duplicates ??= []; state.ledger ??= []; state.retention ??= []; state.retentionDiscounts ??= []; state.winbacks ??= []; state.trialChecks ??= [];
  const confirmations = new Map<string, { accountId: string; subscriptionId: string; cart: Cart; total: number; expiresAt: number; version: number; timing: ChangeTiming; chargeCents: number }>();
  const mode: BillingMode = options.mode ?? "test";
  const queues = new Map<string, Promise<unknown>>();
  const id = (prefix: string) => `${prefix}_${random(16)}`;
  const copy = <T>(value: T): T => structuredClone(value);
  let notices: BillingNotice[] = [];
  let recorded: LedgerEntry[] = [];
  function sendNotices() {
    const due = notices; notices = [];
    for (const notice of due) try { options.notify?.(notice); } catch { console.warn("billing: a notice failed"); }
    const rows = recorded; recorded = [];
    for (const row of rows) try { options.onLedger?.(row); } catch { console.warn("billing: a ledger listener failed"); }
  }
  function record(input: LedgerDraft) { const row = appendLedger(state.ledger!, input, now()); if (row) recorded.push(row); return row; }
  const monthlyOf = (sub: Pick<StoredSubscription, "totalCents" | "cart" | "source" | "review">) => sub.review || sub.source === "admin_comp" || sub.source === "ops_grant" ? 0 : sub.cart.interval === "year" ? Math.round(sub.totalCents / 12) : sub.totalCents;
  const subFields = (sub: StoredSubscription) => ({ accountId: sub.accountId, subscriptionId: sub.id, providerSubscriptionId: sub.providerSubscriptionId,
    plan: quote(sub.cart, config).bundle ?? "custom", interval: sub.cart.interval, mrrCents: monthlyOf(sub) });
  const planLabel = (sub: StoredSubscription) => config.bundles.find(bundle => bundle.id === quote(sub.cart, config).bundle)?.label.toLowerCase() ?? "custom";
  const cancelledNotice = (sub: StoredSubscription): BillingNotice =>
    ({ kind: "cancelled", accountId: sub.accountId, description: planLabel(sub), cloudId: sub.cloudId, endsAt: sub.currentPeriodEnd, graceDays: config.graceDays });
  // retain webhook ownership binding without retaining the deleted account id.
  const closureId = (accountId: string) => `closure_${createHash("sha256").update(accountId).digest("hex")}`;
  function closureFor(accountId: string) {
    return state.closures!.find(entry => entry.accountId === accountId || entry.anonId === accountId || entry.id === closureId(accountId));
  }
  /** dodo keeps one customer per email: a deleted account's customer id is free for the next account of that email */
  const deleted = (accountId: string) => closureFor(accountId)?.steps.includes("scrubbed") === true;
  function releaseDeletedCustomers(providerCustomerId?: string) {
    let released = 0;
    for (const row of state.customers) if (row.providerCustomerId && (providerCustomerId === undefined || row.providerCustomerId === providerCustomerId) && deleted(row.accountId)) { row.providerCustomerId = null; released++; }
    return released;
  }
  const guard = options.trials && options.trials.mode !== "off" ? createTrialGuard(options.trials, { state, now, clouds: () => clouds.all?.() ?? [] }) : null;
  function ensureClosure(accountId: string, destroyDesktopsNow = false) {
    let closure = closureFor(accountId);
    if (!closure) {
      closure = { id: closureId(accountId), accountId, anonId: id("anon"), startedAt: now(), completedAt: null, destroyDesktopsNow, steps: [] };
      state.closures!.push(closure); store.commit();
    }
    return closure;
  }
  /** accounts whose deletion runs right now in this process */
  const closing = new Set<string>();
  /** a deletion that has not changed anything that can't be undone: at most the open checkouts were let go. The desktops step
   *  is recorded only once it is through, so the clouds themselves say whether it had begun */
  function changedNothing(closure: AccountClosure) {
    return closure.completedAt === null && closure.steps.every(name => name === "checkouts") && !clouds.list(closure.accountId, true).some(cloud => {
      if (cloud.status === "checkout" || cloud.status === "destroyed") return false;
      if (cloud.ended) return (cloud.endedAt ?? closure.startedAt) >= closure.startedAt;
      const sub = state.subscriptions.find(row => row.id === cloud.subscriptionId);
      if (cloud.reopenedUntil !== undefined) return false;
      // a provider event that lands while an account closes ends its plan here and leaves the cloud to the desktops step
      if (sub?.status === "ended") return true;
      return cloud.destroyAt !== null && !(sub?.cancelAtPeriodEnd || sub?.status === "cancelled");
    });
  }
  function withdraw(closure: AccountClosure) { state.closures = state.closures!.filter(row => row !== closure); }
  /** at start: deletions an earlier run began, that failed before they changed anything, for accounts still here. Left
   *  open, one would refuse every billing change of its account for good */
  function withdrawStalled(exists: (accountId: string) => boolean) {
    const stalled = state.closures!.filter(closure => !closing.has(closure.accountId) && exists(closure.accountId) && changedNothing(closure));
    for (const closure of stalled) {
      withdraw(closure);
      console.warn(`billing: withdrew the unfinished deletion of account ${closure.accountId}, started ${new Date(closure.startedAt).toISOString()}: it had changed nothing and the account still exists`);
    }
    if (stalled.length) store.commit();
    return stalled.length;
  }
  function deletionBlockers(accountId: string): DeletionBlocker[] {
    return [
      ...state.subscriptions.filter(sub => sub.accountId === accountId && ["active", "payment_problem"].includes(sub.status)).map(sub => ({
        kind: "subscription" as const, id: sub.id, label: config.bundles.find(bundle => bundle.id === quote(sub.cart, config).bundle)?.label ?? "Custom plan", status: sub.status,
      })),
      ...clouds.list(accountId, true).filter(cloud => !["checkout", "destroyed"].includes(cloud.status)).map(cloud => ({ kind: "cloud_desktop" as const, id: cloud.id, label: cloud.name, status: clouds.view(cloud).status })),
    ];
  }
  /** one the provider would still renew: a plan already set to end, or one made in the other provider mode (which that
   * provider can't find, so it refuses every call), needs no cancel */
  function renews(sub: StoredSubscription) {
    return sub.status !== "ended" && sub.status !== "cancelled" && !sub.trialHold && !sub.cancelAtPeriodEnd && !!sub.providerSubscriptionId && (sub.mode === undefined || sub.mode === mode);
  }
  function closeAccount(account: AccountRef, input: { destroyDesktopsNow: boolean }) {
    return serialized(account.id, async () => {
      // a failed try that changed nothing starts over: today's choice, and the days its clouds are kept count from today
      const earlier = closureFor(account.id);
      if (earlier && changedNothing(earlier)) withdraw(earlier);
      const closure = ensureClosure(account.id, input.destroyDesktopsNow);
      if (closure.completedAt !== null) return;
      closing.add(account.id);
      try { await runClosure(account, closure); }
      catch (error) {
        if (changedNothing(closure)) { withdraw(closure); store.commit(); }
        throw error;
      } finally { closing.delete(account.id); }
    });
  }
  async function runClosure(account: AccountRef, closure: AccountClosure) {
    async function step(name: string, fn: () => void | Promise<void>) {
      if (closure.steps.includes(name)) return;
      await fn(); closure.steps.push(name); store.commit();
    }
    await step("checkouts", () => {
      for (const checkout of state.checkouts) if (checkout.accountId === account.id && checkout.status === "open") {
        if (checkout.cloudId) clouds.abandon(checkout.cloudId);
        checkout.status = "expired";
      }
    });
    for (const sub of state.subscriptions.filter(sub => sub.accountId === account.id && renews(sub))) {
      await step(`cancel:${sub.id}`, async () => {
        await provider.cancelAtPeriodEnd(sub.providerSubscriptionId!, true);
        sub.cancelAtPeriodEnd = true; sub.updatedAt = now(); sub.version++;
      });
    }
    await step("desktops", () => {
      // a paused trial's renewal is already off, or waits in the queue for it
      for (const sub of state.subscriptions) if (sub.accountId === account.id && isPaused(sub)) { sub.cancelAtPeriodEnd = true; sub.updatedAt = now(); sub.version++; }
      for (const cloud of clouds.list(account.id, true)) if (cloud.status !== "destroyed") {
        if (cloud.status === "checkout") { clouds.abandon(cloud.id); continue; }
        clouds.setReview(cloud.id, false);
        const sub = state.subscriptions.find(sub => sub.id === cloud.subscriptionId);
        if (closure.destroyDesktopsNow) clouds.end(cloud.id, closure.startedAt + config.graceDays * day);
        else clouds.scheduleDestroy(cloud.id, (sub?.currentPeriodEnd ?? closure.startedAt) + config.graceDays * day);
      }
    });
    await step("licenses", () => {
      for (const license of state.licenses) {
        if (license.ownerAccountId === account.id) { license.status = "expired"; license.validUntil = closure.startedAt; }
        else license.members = license.members.filter(member => member.accountId !== account.id && emailOf(member.email) !== emailOf(account.email));
      }
    });
    closure.completedAt = now(); store.commit();
  }
  function accountDeleted(accountId: string) {
    const closure = ensureClosure(accountId);
    if (closure.steps.includes("scrubbed")) return;
    const original = closure.accountId, anonId = closure.anonId;
    const emails = new Set([...state.customers, ...state.checkouts].filter(row => row.accountId === original).map(row => emailOf(row.email)).filter(Boolean));
    guard?.forget(original, anonId, state.subscriptions.some(sub => sub.accountId === original && sub.trialEndsAt !== undefined));
    clouds.scrubAccount(original, anonId);
    for (const rows of [state.customers, state.checkouts, state.subscriptions, state.invoices, state.feedback]) {
      for (const row of rows) if (row.accountId === original) row.accountId = anonId;
    }
    for (const row of state.ledger ?? []) if (row.accountId === original) row.accountId = anonId;
    for (const row of state.winbacks ?? []) if (row.accountId === original) { row.accountId = anonId; if (row.sentAt === null) row.skipped = "closed"; }
    for (const row of state.customers) if (row.accountId === anonId) { row.email = ""; row.providerCustomerId = null; delete row.attribution; }
    for (const row of state.checkouts) if (row.accountId === anonId) { row.email = ""; row.source = null; row.url = null; }
    for (const row of state.feedback) if (row.accountId === anonId) { delete row.expected; delete row.improve; }
    for (const license of state.licenses) {
      if (license.ownerAccountId === original) { license.ownerAccountId = anonId; license.status = "expired"; license.validUntil = closure.startedAt; }
      for (const member of license.members) if (member.accountId === original || emails.has(emailOf(member.email))) { member.accountId = anonId; member.email = ""; }
    }
    for (const row of state.duplicates ?? []) if (row.accountId === original) row.accountId = anonId;
    for (const action of state.cloudActions ?? []) if (action.kind === "order" && action.input.accountId === original) { action.input.accountId = anonId; action.input.name = "Deleted"; }
    // its clouds are destroyed now, so nothing it still holds at the provider may renew or charge
    for (const sub of state.subscriptions) if (sub.accountId === anonId && sub.status !== "ended" && sub.status !== "pending") {
      if (heldAtProvider(sub)) queueProviderCancel(sub.providerSubscriptionId!, true);
      endClosedPlan(sub);
      record(draft({ key: `subscription.expired:${sub.providerSubscriptionId ?? sub.id}`, at: now(), type: "subscription.expired", via: "app", ...subFields(sub), status: "ended", reason: "account_deleted" }));
    }
    closure.accountId = anonId; closure.completedAt ??= now(); closure.steps.push("scrubbed"); store.commit();
    kickProviderCancels();
    destroyDeleted();
  }
  /** every cloud of a deleted account is destroyed: right after the deletion, and again on a timer for any a failed
   *  step or a restart left behind (its machine and archive go through the managed delete, which retries itself) */
  function destroyDeleted() {
    let found = 0;
    for (const closure of state.closures!) {
      if (!closure.steps.includes("scrubbed")) continue;
      for (const cloud of clouds.list(closure.anonId, true)) {
        try { if (clouds.destroyForDeletedAccount(cloud.id)) found++; }
        catch (error) { console.warn(`billing: a deleted account's cloud ${cloud.id} could not be ended (${(error as Error).message})`); }
      }
    }
    return found;
  }
  function scrubDeleted(exists: (accountId: string) => boolean) {
    for (const closure of state.closures!) if (!closure.steps.includes("scrubbed") && !exists(closure.accountId)) accountDeleted(closure.accountId);
  }
  function queueProviderCancel(subscriptionId: string, immediately = false) {
    const entry = state.providerCancels!.find(row => row.id === subscriptionId);
    if (!entry) state.providerCancels!.push({ id: subscriptionId, completedAt: null, ...(immediately ? { immediately: true as const } : {}) });
    else if (immediately && !entry.immediately) { entry.immediately = true; entry.completedAt = null; }
  }
  /** the provider still holds this plan's subscription: made in this provider mode and not already ended by it */
  function heldAtProvider(sub: StoredSubscription) {
    return !!sub.providerSubscriptionId && (sub.mode === undefined || sub.mode === mode) && sub.providerEndedAt === undefined;
  }
  /** a refusal (already cancelled or refunded, say) never blocks the queue: the operator is told instead */
  async function settledAtProvider(call: () => Promise<void>, what: string) {
    try { await call(); }
    catch (error) {
      if (!(error instanceof BillingProviderError) || error.code !== "refused") throw error;
      console.warn(`billing: ALERT the provider refused a duplicate subscription's ${what}; check it by hand`);
    }
  }
  /** cancels a provider subscription outright; a refusal counts as done only when the provider reads it back as over
   *  (or no longer knows it), anything else stays queued for the next drain */
  async function cancelledAtProvider(subscriptionId: string) {
    try { await provider.cancelNow(subscriptionId); return; }
    catch (error) { if (!(error instanceof BillingProviderError) || error.code !== "refused") throw error; }
    let status: string | null;
    try { status = (await provider.subscription(subscriptionId)).status; }
    catch (error) { if (error instanceof BillingProviderError && error.code === "refused") return; throw error; }
    if (status === "cancelled" || status === "expired" || status === "failed") return;
    throw new Error(`the provider refused to cancel ${subscriptionId}, still ${status ?? "unknown"} there`);
  }
  let draining: Promise<void> | null = null;
  /** a call while a drain runs waits for it and then drains again, so a cancel queued meanwhile is never left behind */
  function drainProviderCancels(): Promise<void> {
    if (draining) return draining.then(drainProviderCancels);
    draining = Promise.resolve().then(async () => {
      let failed: unknown = null;
      // one subscription the provider won't settle yet never holds back the rest
      for (const entry of state.providerCancels!) if (entry.completedAt === null) {
        try {
          if (entry.immediately) await cancelledAtProvider(entry.id);
          // one it won't stop renewing is ended there instead: nothing may charge it by itself
          else await provider.cancelAtPeriodEnd(entry.id, true).catch(error => { if (error instanceof BillingProviderError && error.code === "refused") return cancelledAtProvider(entry.id); throw error; });
          entry.completedAt = now(); store.commit();
        } catch (error) { console.warn(`billing: cancelling ${entry.id} at the provider failed, retried later (${(error as Error).message})`); failed ??= error; }
      }
      for (const sub of state.subscriptions.filter(row => row.trialResumed?.pending)) {
        try { await renewAgain(sub.id); }
        catch (error) { console.warn(`billing: renewing the resumed trial ${sub.id} at the provider failed, retried later (${(error as Error).message})`); failed ??= error; }
      }
      for (const entry of state.duplicates!) {
        if (entry.cancelledAt === null) { await cancelledAtProvider(entry.id); entry.cancelledAt = now(); store.commit(); }
        for (const payment of entry.payments) if (payment.refundedAt === null) {
          await settledAtProvider(() => provider.refundPayment(payment.id, "duplicate_subscription"), "refund");
          payment.refundedAt = now(); store.commit();
        }
      }
      if (failed) throw failed;
    }).finally(() => { draining = null; });
    return draining;
  }
  function kickProviderCancels() { void drainProviderCancels().catch(() => {}); }
  /** plans that ended here (a failed charge, a closed account, a trial never paid) whose provider subscription was only
   *  set to end there, read back once each: a live one (on hold, active, pending) is queued for an outright cancel, one the
   *  provider already ended is marked done, so a second run reads nothing. a plan running here is never touched */
  async function reconcileEndedAtProvider() {
    const paid = new Set(state.invoices.filter(row => paidFor(row) && row.subscriptionId).map(row => row.subscriptionId!));
    const due = state.subscriptions.filter(sub => sub.status === "ended" && heldAtProvider(sub)
      && !state.providerCancels!.some(entry => entry.id === sub.providerSubscriptionId && entry.immediately)
      && (sub.paymentProblem !== undefined || !!closureFor(sub.accountId) || sub.trialEndsAt !== undefined && !paid.has(sub.id)));
    let queued = 0, settled = 0, unread = 0;
    for (const sub of due) {
      const id = sub.providerSubscriptionId!;
      let status: string | null;
      try { status = (await provider.subscription(id)).status; }
      catch (error) { if (error instanceof BillingProviderError && error.code === "refused") status = "gone"; else { unread++; continue; } }
      if (state.subscriptions.find(row => row.id === sub.id)?.status !== "ended") continue;
      if (status === "on_hold" || status === "active" || status === "pending") { queueProviderCancel(id, true); queued++; }
      else {
        const entry = state.providerCancels!.find(row => row.id === id);
        if (entry) { entry.immediately = true; entry.completedAt ??= now(); } else state.providerCancels!.push({ id, completedAt: now(), immediately: true });
        settled++;
      }
    }
    if (queued || settled) store.commit();
    if (due.length) console.log(`billing: reconciled ${due.length} ended plans with the provider: ${queued} still live there queued for cancel, ${settled} already over, ${unread} unread (retried next start)`);
    if (queued) kickProviderCancels();
    return { queued, settled, unread };
  }
  /** a closed account's plan the provider has ended: its clouds and licenses already went with the closure */
  function endClosedPlan(sub: StoredSubscription) {
    sub.status = "ended"; sub.cancelAtPeriodEnd = true; delete sub.pendingChange; delete sub.scheduledChange; sub.updatedAt = now(); sub.version++;
  }
  function endClosedSubscription(checkout: StoredCheckout, providerId: string) {
    let sub = state.subscriptions.find(sub => sub.providerSubscriptionId === providerId);
    if (!sub && checkout.cart) {
      sub = { id: id("sub"), accountId: checkout.accountId, providerSubscriptionId: providerId, checkoutId: checkout.id, cart: copy(checkout.cart), totalCents: checkout.amountCents, lines: copy(checkout.lines),
        status: "ended", source: checkout.source, licenseId: null, cloudId: checkout.cloudId, currentPeriodStart: null, currentPeriodEnd: null, cancelAtPeriodEnd: true, createdAt: now(), updatedAt: now(), version: 0, mode };
      state.subscriptions.push(sub); checkout.subscriptionId = sub.id;
      for (const invoice of state.invoices) if (invoice.checkoutId === checkout.id && !invoice.subscriptionId) invoice.subscriptionId = sub.id;
    }
    if (sub) { sub.status = "ended"; sub.cancelAtPeriodEnd = true; delete sub.pendingChange; delete sub.scheduledChange; }
    checkout.providerSubscriptionId = providerId;
    queueProviderCancel(providerId, true);
    return sub;
  }
  function parsed(input: unknown) { const cart = parseCart(input, config); if (!cart) fail(400, "invalid_request"); return cart; }
  /** a team plan's cloud boots as a Team Cloud, named for its owner ("sid's team"); its team id is the cloud's id */
  function teamOf(cart: Cart, accountId: string, email?: string): { team?: string } {
    if (cart.license.kind !== "team") return {};
    const address = email ?? state.customers.find(row => row.accountId === accountId)?.email ?? "";
    const local = address.split("@")[0]!.replace(/[^\p{L}\p{N}._-]/gu, "").slice(0, 40);
    return { team: local ? `${local}'s team` : "team" };
  }
  function purchasable(cart: Cart) { if (cart.license.kind === "none" && cart.desktop.kind === "none") fail(400, "invalid_request"); }
  function returnUrl(path = "/billing") {
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) fail(400, "invalid_request");
    const url = new URL(path, publicUrl); if (url.origin !== publicUrl) fail(400, "invalid_request"); return url.href;
  }
  function products() {
    if (provider.name !== "fake") return config.products;
    return new Proxy(config.products, { get: (target, key) => typeof key === "string" ? target[key] ?? key : undefined });
  }
  /** the cart as provider ids; a key missing from DUSK_DODO_PRODUCTS is named in the log and answers 503 */
  function providerCart(cart: Cart) {
    const ids = products(), lines = dodoCart(cart, ids, config);
    if (lines) return lines;
    console.error(`billing: DUSK_DODO_PRODUCTS has no id for ${dodoCartKeys(cart, config).map(({ key }) => key).filter(key => !ids[key]).join(", ") || "this cart"}`);
    fail(503, "unavailable");
  }
  function desktopPlan(cart: Cart): DesktopPlan {
    if (cart.desktop.kind === "none") fail(400, "invalid_request");
    const option = config.desktops[cart.desktop.kind];
    return { kind: option.kind, placement: option.placement, spec: copy(cart.desktop.spec ?? option.machine), botComputers: option.botComputers };
  }
  function owned(accountId: string, subscriptionId: string) {
    const sub = state.subscriptions.find(sub => sub.id === subscriptionId && sub.accountId === accountId);
    if (!sub) fail(404, "not_found"); return sub;
  }
  function editable(accountId: string, subscriptionId: string) {
    if (closureFor(accountId)) fail(409, "billing_active");
    const sub = owned(accountId, subscriptionId);
    if (sub.status === "ended" || sub.status === "pending" || !sub.providerSubscriptionId) fail(409, "not_subscribed"); return sub;
  }
  function ownedLicense(account: AccountRef, licenseId: string) {
    if (closureFor(account.id)) fail(409, "billing_active");
    const license = state.licenses.find(license => license.id === licenseId && license.ownerAccountId === account.id);
    if (!license) fail(404, "not_found"); return license;
  }
  function customer(accountId: string, email: string, providerCustomerId: string | null = null) {
    let entry = state.customers.find(customer => customer.accountId === accountId);
    if (!entry) { entry = { accountId, email: emailOf(email), providerCustomerId }; state.customers.push(entry); }
    if (providerCustomerId) { entry.providerCustomerId = providerCustomerId; releaseDeletedCustomers(providerCustomerId); }
    return entry;
  }
  /** a paused trial reads as one that is over: its paid time stops at the pause, which is what every app's own check goes by */
  const periodEndOf = (sub: StoredSubscription) => sub.trialHold && sub.currentPeriodEnd !== null ? Math.min(sub.currentPeriodEnd, sub.trialHold.since) : sub.currentPeriodEnd;
  function view(sub: StoredSubscription): SubscriptionView {
    return copy({ id: sub.id, cart: sub.cart, bundle: quote(sub.cart, config).bundle, lines: sub.lines, totalCents: sub.totalCents, status: sub.status,
      licenseId: sub.licenseId, cloudId: sub.cloudId, currentPeriodEnd: periodEndOf(sub), cancelAtPeriodEnd: sub.cancelAtPeriodEnd, createdAt: sub.createdAt,
      ...(sub.trialEndsAt !== undefined && !sub.trialHold && now() < sub.trialEndsAt ? { trialEndsAt: sub.trialEndsAt, ...(sub.trialFeeCents !== undefined ? { trialPaid: true as const } : {}) } : {}),
      ...(sub.status === "payment_problem" && sub.paymentProblem && !sub.cancelAtPeriodEnd ? { fixBy: sub.paymentProblem.fixBy, ...(sub.paymentProblem.trial ? { trialUnpaid: true as const } : {}),
        ...(sub.trialHold ? { trialHold: { since: sub.trialHold.since } } : {}) } : {}),
      ...(sub.scheduledChange ? { scheduledChange: { cart: sub.scheduledChange.cart, bundle: quote(sub.scheduledChange.cart, config).bundle, totalCents: sub.scheduledChange.totalCents, at: sub.scheduledChange.at } } : {}) });
  }
  /** the accounts that are this person by their mailbox */
  function ownersOf(account: AccountRef) {
    const email = trialEmail(account.email);
    return new Set([account.id, ...state.customers.filter(entry => trialEmail(entry.email) === email).map(entry => entry.accountId)]);
  }
  /** the free days a first cloud plan of this account starts with: one trial per account, and per email across accounts
   *  (a closed account's address signing up again); null signed out means the plain offer */
  function firstTrial(account: AccountRef | null, cart?: Cart): number | null {
    if (!config.trial || cart && !trialCovers(cart)) return null;
    if (!account) return config.trial.days;
    const owners = ownersOf(account);
    // a prepaid card's refusal leaves a trial on another card; any other refusal leaves none, so the next checkout is a plain purchase
    // a refusal for the card's kind is about others: it ends with the days it counted, or at the operator's word
    const vouched = guard?.vouched(account.id) === true;
    if (state.checkouts.some(checkout => owners.has(checkout.accountId) && checkout.trialRefused === "card_used" && !(checkout.trialCardGroup && (vouched || checkout.createdAt <= now() - (guard?.caughtMs ?? 0))))) return null;
    return state.subscriptions.some(sub => owners.has(sub.accountId) && usedPlan(sub)) ? null : config.trial.days;
  }
  const trialSize = (cart: Pick<Cart, "desktop">) => cart.desktop.kind === "shared_s" ? "small" as const : "large" as const;
  /** `start`: at the checkout itself, where what analytics saw of the person may count too */
  function trialDays(account: AccountRef | null, cart?: Cart, start?: TrialStart): number | null {
    const days = firstTrial(account, cart);
    if (days === null || !account || !guard) return days;
    const allowed = guard.allowed(account, start);
    return (cart ? allowed[trialSize(cart)] : allowed.small) ? days : null;
  }
  /** what a first plan starts with: the free days, the paid ones for whoever the rules keep the free ones from, or nothing. somebody
   *  who already had a trial or was blocked gets neither */
  function trialTerms(account: AccountRef | null, cart?: Cart, start?: TrialStart): { kind: "free" | "paid"; days: number } | null {
    const free = trialDays(account, cart, start);
    if (free !== null || !account || !config.trial || !config.trialPaid || cart && (!trialCovers(cart) || !trialProduct(cart, config))) return free === null ? null : { kind: "free", days: free };
    const allowed = guard?.allowed(account, start);
    if (allowed?.same) return null;
    // refused on the largest size alone: the free days on the small one stand
    if (firstTrial(account, cart) !== null ? allowed?.small : !refusedForCard(account)) return null;
    return { kind: "paid", days: config.trial.days };
  }
  /** the accounts blocked for abuse, whether or not the trial rules run */
  const blockedIds = (): ReadonlySet<string> => guard?.blockedIds() ?? new Set((clouds.all?.() ?? []).filter(abusive).map(cloud => cloud.accountId));
  /** a card an account blocked for abuse used */
  const blockedCard = (key: string | undefined, accountId: string, blocked = blockedIds()) => key !== undefined && state.checkouts.some(row => row.accountId !== accountId && row.card?.key === key && blocked.has(row.accountId));
  /** its free trials were refused for a card alone, none of a blocked account, and no plan of it ever ran */
  function refusedForCard(account: AccountRef): boolean {
    const owners = ownersOf(account), refusals = state.checkouts.filter(row => owners.has(row.accountId) && row.trialRefused === "card_used");
    return refusals.length > 0 && refusals.every(row => !row.trialFee && !blockedCard(row.card?.key, row.accountId)) && !state.subscriptions.some(sub => owners.has(sub.accountId) && usedPlan(sub));
  }
  /** a paid trial's terms, by account and plan, and when they were said */
  const saidTerms = new Map<string, number>();
  const termsKey = (accountId: string, cart: Cart) => `${accountId} ${dodoCartKeys(cart, config).map(({ key, quantity }) => `${key}x${quantity}`).join(" ")}`;
  const bundleName = (id: string | null) => config.bundles.find(bundle => bundle.id === id)?.label.toLowerCase() ?? "the plan";
  function sayTerms(account: AccountRef, cart: Cart, days: number): never {
    const key = termsKey(account.id, cart), at = saidTerms.get(key), priced = quote(cart, config);
    if (saidTerms.size > 10_000) saidTerms.clear();
    if (at === undefined || now() - at > TERMS_FRESH_MS) saidTerms.set(key, now());
    const error = new BillingError(409, "trial_unavailable");
    error.said = paidTrialWords(bundleName(priced.bundle), days, config.trialPaid!.cents, priced.totalCents, cart.interval, now() + days * day);
    throw error;
  }
  /** said long enough ago that this click is a new decision, and recently enough that its day still holds */
  const termsSaid = (account: AccountRef, cart: Cart) => { const at = saidTerms.get(termsKey(account.id, cart)); return at !== undefined && now() - at >= (guard?.decideMs ?? 3_000) && now() - at <= TERMS_FRESH_MS; };
  /** the free days on this account's page or app, and the desktops they cover when that is not all of them. what it leaves out
   *  counts as shown, so choosing it buys the plan */
  function trialOffer(account: AccountRef | null): { days: number; desktops?: Array<"shared_s" | "shared_m">; note?: string } | { days: null; note?: string; paid?: { days: number; todayCents: number } } {
    const days = firstTrial(account), terms = account && trialTerms(account);
    if (terms?.kind === "paid") {
      // an older notice that a click buys the plan at its price is not this one
      guard?.shown(account!.id, [], ["small", "large"]);
      const prices = config.bundles.filter(bundle => bundle.id !== "free" && trialCovers(bundle.cart)).map(bundle => `${bundle.label.toLowerCase()} is ${(["month", "year"] as const).map(interval => `${dollarsOf(quote({ ...bundle.cart, interval }, config).totalCents)} a ${interval}`).join(" or ")}`).join(", ");
      const todayCents = config.trialPaid!.cents;
      return { days: null, paid: { days: terms.days, todayCents }, note: paidTrialNote(terms.days, dollarsOf(todayCents), prices, dayOf(now() + terms.days * day)) };
    }
    if (days === null || !account || !guard) return { days };
    const allowed = guard.allowed(account);
    const sizes = ["small", "large"] as const;
    guard.shown(account.id, sizes.filter(size => !allowed[size]), sizes.filter(size => allowed[size]));
    if (!allowed.small) return { days: null, note: TRIAL_COPY.trial_unavailable };
    return allowed.large ? { days } : { days, desktops: ["shared_s"], note: TRIAL_COPY.trial_smaller };
  }
  /** why this account's newest trial was ended before it ran, for the app's offer; a week after, nothing */
  function trialRefusal(account: AccountRef): TrialRefusal | "card_region" | null {
    const latest = state.checkouts.filter(checkout => checkout.accountId === account.id && checkout.trialDays !== undefined).sort((a, b) => b.createdAt - a.createdAt)[0];
    // released apps add "nothing was charged" to each reason, and a paid trial was
    if (latest?.trialFee) return null;
    // with a paid trial on offer, "the plan starts paid" is not true: the offer's own words say what is
    if (latest?.trialCardGroup && guard?.vouched(account.id) || trialTerms(account)?.kind === "paid") return null;
    return latest?.trialRefused && latest.createdAt > now() - 7 * day ? latest.trialCardRegion || latest.trialCardGroup ? "card_region" : latest.trialRefused : null;
  }
  const cardKey = (card: ProviderCard) => createHash("sha256").update(`trial-card\n${card.network}\n${card.last4}\n${card.country ?? ""}\n${card.exp ?? ""}`).digest("base64url").slice(0, 32);
  /** a trial checkout's first payment, the provider's card check: a prepaid card, a UnionPay card issued in China or a card that already ran a trial on
   *  another account, ends the trial before it runs. that account may still buy the plan, paid from day one */
  function checkTrialCard(checkout: StoredCheckout, card: ProviderCard) {
    const key = cardKey(card);
    checkout.card = { key, type: card.type, country: card.country, network: card.network };
    const ran = (other: StoredCheckout) => other.id !== checkout.id && other.accountId !== checkout.accountId && other.card?.key === key && other.trialDays !== undefined && !other.trialRefused
      && state.subscriptions.some(sub => sub.checkoutId === other.id && usedPlan(sub));
    // a paid trial was paid for, so it runs, on a card others had a trial with too: only a block for abuse stops it
    if (checkout.trialFee) {
      const blocked = blockedIds(), own = blocked.has(checkout.accountId);
      if (!own && !blockedCard(key, checkout.accountId, blocked)) return;
      checkout.trialRefused = "card_used"; refuseTrial(checkout);
      console.warn(`billing: ALERT paid trial ${checkout.id} was charged and did not start: ${own ? "its account is" : "its card belongs to an account that is"} blocked for abuse. refund it by hand if it looks like a mistake`);
      return;
    }
    const region = card.network === "unionpay" && card.country === "CN";
    if (region) checkout.trialCardRegion = true;
    let refusal: TrialRefusal | null = region ? "card_used" : card.type === "prepaid" ? "prepaid" : state.checkouts.some(ran) ? "card_used" : null;
    if (!refusal && guard?.card(checkout, checkout.card)) { checkout.trialCardGroup = true; refusal = "card_used"; }
    if (refusal) { checkout.trialRefused = refusal; refuseTrial(checkout); }
  }
  /** ends a refused trial's subscription here and at the provider before anything is charged. a cloud that already
   *  started is ended as a plan that ended is, so a paid plan bought next brings it back */
  function refuseTrial(checkout: StoredCheckout) {
    console.warn(`billing: ALERT trial of checkout ${checkout.id} refused (${checkout.trialRefused}); its subscription is cancelled`);
    if (checkout.providerSubscriptionId) queueProviderCancel(checkout.providerSubscriptionId, true);
    const sub = state.subscriptions.find(row => row.checkoutId === checkout.id);
    if (!sub || sub.status === "ended") return;
    delete sub.trialEndsAt; sub.currentPeriodStart = null; sub.currentPeriodEnd = null; sub.cancelAtPeriodEnd = false; sub.trialRefused = checkout.trialRefused; if (checkout.trialCardRegion) sub.trialCardRegion = true; if (checkout.trialCardGroup) sub.trialCardGroup = true;
    const started = sub.cloudId !== null && clouds.get(sub.cloudId)?.status !== "checkout";
    if (!started) dropNeverPaid(sub, checkout);
    else endSubscription(sub, checkout.email);
    checkout.status = "completed"; sub.updatedAt = now(); sub.version++;
  }
  /** what looked off about a trial that started, kept on it for the owner; it refuses nothing */
  function flagTrial(sub: StoredSubscription, checkout: StoredCheckout) {
    if (sub.trialEndsAt === undefined || sub.trialFlags !== undefined || !checkout.card) return;
    const flags: TrialFlag[] = [];
    const stem = emailStem(checkout.email);
    if (stem && state.checkouts.some(other => other.accountId !== checkout.accountId && other.trialDays !== undefined && emailStem(other.email) === stem
      && state.subscriptions.some(row => row.checkoutId === other.id && usedPlan(row)))) flags.push("email_sibling");
    if (state.invoices.some(invoice => invoice.checkoutId === checkout.id && invoice.status === "failed")) flags.push("declined_first");
    sub.trialFlags = flags;
    if (flags.length) console.warn(`billing: WARN trial ${sub.id} started with ${flags.join(", ")}`);
  }
  const bought = (sub: StoredSubscription) => !sub.review && sub.source !== "admin_comp" && sub.source !== "ops_grant";
  /** the free trial this cloud runs on, for an account that never paid for anything. a paying customer's cloud, a grant, a
   *  comp, App Review's cloud and a trial already past its end (its first charge may be on its way) are never one */
  function freeTrialOf(cloud: StoredCloud, paused = false): StoredSubscription | null {
    const sub = state.subscriptions.find(row => row.id === cloud.subscriptionId);
    if (!sub || sub.cloudId !== cloud.id || sub.accountId !== cloud.accountId || cloud.review || cloud.ended || cloud.reopenedUntil !== undefined) return null;
    if (!bought(sub) || closureFor(sub.accountId)) return null;
    if (!inTrial(sub) && !(paused && sub.trialHold && now() < (sub.trialEndsAt ?? 0))) return null;
    return state.invoices.some(row => row.accountId === sub.accountId && paidFor(row)) ? null : sub;
  }
  /** a blocked trial's plan is over at the provider before anything is charged, and here at the trial's end; its files stay
   *  as the block left them. `also` is stored with it */
  function cancelBlockedTrial(sub: StoredSubscription, also?: () => void) {
    const before = copy(state);
    try {
      if (heldAtProvider(sub)) queueProviderCancel(sub.providerSubscriptionId!, true);
      // proven abuse on a paused trial: it is a blocked one from here on
      if (sub.trialHold) { delete sub.trialHold; delete sub.paymentProblem; sub.status = "active"; if (sub.cloudId) cloudAction({ kind: "payment", cloudId: sub.cloudId, problem: false }); }
      delete sub.trialResumed;
      sub.cancelAtPeriodEnd = true; sub.providerEndedAt ??= now(); delete sub.pendingChange; delete sub.scheduledChange; sub.updatedAt = now(); sub.version++;
      for (const row of state.winbacks!) if (row.subscriptionId === sub.id && row.sentAt === null) row.skipped = "closed";
      guard?.blocked(sub.accountId); also?.();
      store.commit();
    } catch (error) { Object.assign(state, before); throw error; }
  }
  /** trials blocked for abuse by anyone, the operator included, whose plan the provider would still charge: whatever the
   *  trial rules' mode, and also the ones blocked before a restart. A cancelled one is no longer held there, so each is done once */
  function cancelBlockedTrials() {
    let cancelled = 0;
    for (const cloud of clouds.all?.() ?? []) {
      if (!abusive(cloud)) continue;
      const sub = freeTrialOf(cloud, true);
      if (!sub || !sub.trialHold && !heldAtProvider(sub)) continue;
      // a change sent a moment ago may be being charged right now: asked again once it settled
      if (sub.pendingChange && (sub.pendingChange.at ?? 0) > now() - PENDING_CHANGE_TTL_MS) continue;
      const email = state.customers.find(row => row.accountId === sub.accountId)?.email || state.checkouts.find(row => row.id === sub.checkoutId)?.email;
      if (!email || options.trials?.exempt(email)) continue;
      try { cancelBlockedTrial(sub); } catch (error) { console.warn(`billing: cancelling the plan of blocked cloud ${cloud.id} failed, tried again (${(error as Error).message})`); continue; }
      cancelled++;
      console.warn(`billing: WARN cloud ${cloud.id} is blocked during its free trial: its plan is cancelled and never charged`);
      options.trials?.onDecision?.({ action: "trial.cancelled", accountId: sub.accountId, cloudId: cloud.id });
    }
    if (cancelled) kickProviderCancels();
    return cancelled;
  }
  /** the provider's abuse check locked a cloud's machine: on a free trial the cloud is blocked, its plan cancelled at the
   *  provider before anything is charged, and the account gets no further trial. true when it is blocked now. safe to run
   *  again at any point: the lock is marked answered last */
  function abuseLocked(cloud: StoredCloud, reason: string | null, since: number): boolean {
    if (guard?.mode !== "on" || !reason?.startsWith("abuse_") || !cloud.backend) return false;
    const sub = freeTrialOf(cloud, true), lock = `${cloud.id}:${since}`;
    // the card may be being charged for it right now: asked again once the provider answered
    if (sub?.pendingChange) return false;
    const email = sub && (state.customers.find(row => row.accountId === sub.accountId)?.email || state.checkouts.find(row => row.id === sub.checkoutId)?.email);
    if (!sub || !email || guard.exempt(email) || guard.lockSeen(sub.accountId, lock)) return abusive(cloud);
    if (cloud.suspended === null) void clouds.suspend(cloud.id, "abuse_auto").catch(error => console.warn(`billing: blocking cloud ${cloud.id} failed, tried again (${(error as Error).message})`));
    if (cloud.suspended === null) return false;
    cancelBlockedTrial(sub, () => guard.lockDone(sub.accountId, lock));
    console.warn(`billing: WARN cloud ${cloud.id} is on a free trial and the provider locked it (${reason}): blocked, its plan is cancelled and never charged`);
    options.trials?.onDecision?.({ action: "cloud.auto_block", accountId: sub.accountId, cloudId: cloud.id, signals: reason });
    kickProviderCancels();
    return true;
  }
  /** a free trial the trial rules act on, blocked or not: the mining guard looks after its cloud, and a blocked one's
   *  machine is not kept */
  function freeTrial(cloud: StoredCloud): boolean {
    const sub = guard?.mode === "on" ? freeTrialOf(cloud) : null;
    const email = sub && (state.customers.find(row => row.accountId === sub.accountId)?.email || state.checkouts.find(row => row.id === sub.checkoutId)?.email);
    return !!email && !guard!.exempt(email);
  }
  /** locks a restart or a failed step left unanswered; a machine the operator lets try again is left alone */
  function answerLocks() {
    let blocked = 0;
    if (guard?.mode === "on") for (const cloud of clouds.all?.() ?? []) {
      // a mining block that stopped the cloud and failed before the plan's cancel was stored
      const mined = cloud.suspended === "abuse_auto" ? cloud.managed?.pools?.seenAt : null;
      if (mined && !guard.lockSeen(cloud.accountId, `${cloud.id}:${mined}`)) try { abuseLocked(cloud, "abuse_pool_tries", mined); } catch (error) { console.warn(`billing: finishing the block of cloud ${cloud.id} failed, tried again (${(error as Error).message})`); }
      const lock = cloud.managed?.providerLock;
      if (!lock || lock.retry || lock.serverId !== cloud.serverId || guard.lockSeen(cloud.accountId, `${cloud.id}:${lock.since}`)) continue;
      try { if (abuseLocked(cloud, lock.reason, lock.since)) blocked++; } catch (error) { console.warn(`billing: answering the lock of cloud ${cloud.id} failed, tried again (${(error as Error).message})`); }
    }
    cancelBlockedTrials();
    // a blocked trial's cancel the provider did not take yet must land before the trial's end
    const waiting = new Set(state.providerCancels!.filter(row => row.completedAt === null).map(row => row.id));
    if (waiting.size && state.subscriptions.some(sub => isPaused(sub) ? waiting.has(sub.providerSubscriptionId ?? "") : sub.status === "active" && sub.providerEndedAt !== undefined && sub.providerSubscriptionId !== null && waiting.has(sub.providerSubscriptionId))) kickProviderCancels();
    else if (state.subscriptions.some(sub => sub.trialResumed?.pending)) kickProviderCancels();
    tellHolds();
    return blocked;
  }
  /** one look of the watcher at a cloud's machine (trial-use.ts). true when the trial is paused now, so its machine should stop */
  function trialUse(cloud: StoredCloud, use: MachineUse, work: HomeWork | null): boolean {
    const live = state.subscriptions.find(row => row.id === cloud.subscriptionId);
    if (live && isPaused(live) && live.cloudId === cloud.id) return true;
    if (!guard || cloud.suspended !== null || use.serverId !== cloud.serverId) return false;
    const sub = freeTrialOf(cloud);
    // the card may be being charged right now, for a change or at the trial's end
    if (!sub || sub.pendingChange || sub.trialEndsAt! - now() < guard.endMs) return false;
    const email = state.customers.find(row => row.accountId === sub.accountId)?.email || state.checkouts.find(row => row.id === sub.checkoutId)?.email;
    if (!email) return false;
    const seen = guard.look(sub, email, cloud, use, work);
    if (!seen) return false;
    if (seen.due) { holdTrial(sub, seen.look); return true; }
    if (seen.changed) store.changed();
    return false;
  }
  /** pauses a trial: its cloud stops with its files kept, the provider is told not to renew it, and it reads as a trial that is
   *  over. One commit holds all of it; the cloud's stop and the provider's cancel wait in their queues, so a crash finishes later */
  function holdTrial(sub: StoredSubscription, look: UseLook) {
    const before = copy(state), at = now(), end = sub.trialEndsAt!;
    try {
      sub.trialHold = { since: at, score: look.score, signals: look.signals, percent: look.percent, ...(sub.cancelAtPeriodEnd ? { cancelled: true as const } : {}) };
      // the date its data would have gone had the trial run out by itself
      sub.paymentProblem = { since: at, fixBy: end + (sub.cancelAtPeriodEnd ? config.graceDays : TRIAL_DATA_DAYS) * day, sent: ["first"], trial: true };
      sub.status = "payment_problem"; sub.cancelAtPeriodEnd = false; delete sub.trialResumed; delete sub.scheduledChange;
      if (heldAtProvider(sub)) queueProviderCancel(sub.providerSubscriptionId!);
      const license = state.licenses.find(row => row.id === sub.licenseId); if (license) { license.status = "grace"; license.validUntil = at; }
      if (sub.cloudId) cloudAction({ kind: "payment", cloudId: sub.cloudId, problem: true });
      sub.updatedAt = at; sub.version++;
      store.commit();
    } catch (error) { Object.assign(state, before); throw error; }
    console.warn(`billing: WARN the free trial on cloud ${sub.cloudId} is paused (${look.score} points: ${look.signals.join(", ")}); nothing is charged and its files are kept`);
    try { options.trials?.onDecision?.({ action: "trial.paused", accountId: sub.accountId, ...(sub.cloudId ? { cloudId: sub.cloudId } : {}), score: look.score, signals: look.signals.join(" ") }); } catch { console.warn("billing: a trial decision was not recorded"); }
    tellHolds(); flushCloudActions(); kickProviderCancels();
  }
  /** the operator hears of each pause once, also when a restart cut in between */
  function tellHolds() {
    const due = state.subscriptions.filter(sub => isPaused(sub) && !sub.trialHold!.told);
    if (!due.length || !options.trials?.onPause) return;
    for (const sub of due) {
      const { since, score, signals, percent } = sub.trialHold!;
      try { options.trials.onPause({ accountId: sub.accountId, cloudId: sub.cloudId ?? "", since, score, line: guard?.line ?? score, signals, percent }); }
      catch (error) { console.warn(`billing: telling of a paused trial failed, tried again (${(error as Error).message})`); continue; }
      sub.trialHold!.told = true;
    }
    store.commit();
  }
  /** a paused trial runs again. `giveBack`: the time it lost is added to its end. nothing is charged before the new end */
  function liftHold(sub: StoredSubscription, giveBack: boolean) {
    const hold = sub.trialHold!, lostMs = giveBack ? Math.max(0, now() - hold.since) : 0, quit = sub.cancelAtPeriodEnd || hold.cancelled === true;
    delete sub.trialHold; delete sub.paymentProblem; sub.status = "active";
    sub.trialEndsAt = sub.trialEndsAt! + lostMs; sub.currentPeriodEnd = Math.max(sub.currentPeriodEnd ?? 0, sub.trialEndsAt);
    // off until the provider renews it again from the new date (renewAgain); one the provider or its owner ended stays off
    const again = giveBack && !quit && heldAtProvider(sub);
    sub.cancelAtPeriodEnd = quit || giveBack;
    if (giveBack) sub.trialResumed = { at: now(), lostMs, ...(again ? { pending: true as const } : {}) };
    const email = state.checkouts.find(row => row.id === sub.checkoutId)?.email ?? "";
    refreshLicense(sub, email);
    if (sub.cloudId) {
      cloudAction({ kind: "payment", cloudId: sub.cloudId, problem: false });
      cloudAction(sub.cancelAtPeriodEnd ? { kind: "schedule", cloudId: sub.cloudId, at: sub.currentPeriodEnd + config.graceDays * day } : { kind: "keep", cloudId: sub.cloudId });
    }
    sub.updatedAt = now(); sub.version++;
    return lostMs;
  }
  /** tells the provider to renew a resumed trial again: its first charge is moved to the new end before the renewal is turned back
   *  on, so no order of failures charges early. one the provider already ended, or won't change, runs its time here and ends without a charge */
  async function renewAgain(subscriptionId: string) {
    const find = () => state.subscriptions.find(row => row.id === subscriptionId && row.trialResumed?.pending && row.status === "active");
    const sub = find();
    const done = (renews: boolean, over = false) => {
      const row = find();
      if (!row) return;
      delete row.trialResumed!.pending;
      if (over) row.providerEndedAt ??= now();
      if (renews) { row.cancelAtPeriodEnd = false; const license = state.licenses.find(item => item.id === row.licenseId); if (license) license.validUntil = row.currentPeriodEnd; if (row.cloudId) cloudAction({ kind: "keep", cloudId: row.cloudId }); }
      row.updatedAt = now(); row.version++; store.commit(); flushCloudActions();
    };
    if (!sub) return;
    const id = sub.providerSubscriptionId!, until = sub.trialEndsAt!, ended = () => cancelledAtProvider(id).then(() => done(false, true));
    if (!heldAtProvider(sub) || until <= now()) return ended();
    try {
      const { status } = await provider.subscription(id);
      if (status === "cancelled" || status === "expired" || status === "failed") return done(false, true);
      if (!provider.setNextBillingDate) return ended();
      await provider.setNextBillingDate(id, until);
      if (!find()) return;
      await provider.cancelAtPeriodEnd(id, false);
      // its owner cancelled, or it was blocked, while the provider answered
      if (!find()) { queueProviderCancel(id, true); store.commit(); return; }
    } catch (error) {
      if (!(error instanceof BillingProviderError) || error.code !== "refused") throw error;
      console.warn(`billing: WARN the provider won't renew the resumed trial ${sub.id} again: it runs to its new end and ends there without a charge`);
      return ended();
    }
    done(true);
  }
  /** the operator's word for an account: never scored again, and a paused trial of it runs again with the time it lost */
  function allowTrial(account: AccountRef) {
    const paused = closureFor(account.id) ? [] : state.subscriptions.filter(sub => sub.accountId === account.id && isPaused(sub));
    if (!guard && !paused.length) fail(503, "unavailable");
    const before = copy(state);
    const resumed: Array<{ subscriptionId: string; cloudId: string | null; lostMs: number; trialEndsAt: number }> = [];
    try {
      guard?.allow(account.id);
      for (const sub of paused) {
        // a cancel the provider was not told yet is not told any more
        state.providerCancels = state.providerCancels!.filter(row => row.id !== sub.providerSubscriptionId || row.completedAt !== null || row.immediately);
        const lostMs = liftHold(sub, true);
        // a checkout opened to buy the paused cloud back has nothing to bring back any more
        for (const row of state.checkouts) if (row.accountId === account.id && row.status === "open" && row.revive && row.cloudId === sub.cloudId) row.status = "expired";
        resumed.push({ subscriptionId: sub.id, cloudId: sub.cloudId, lostMs, trialEndsAt: sub.trialEndsAt! });
      }
      store.commit();
    } catch (error) { Object.assign(state, before); throw error; }
    for (const row of resumed) options.trials?.onDecision?.({ action: "trial.resumed", accountId: account.id, ...(row.cloudId ? { cloudId: row.cloudId } : {}) });
    if (resumed.length) { flushCloudActions(); kickProviderCancels(); void clouds.reconcile().catch(() => {}); }
    return { trialDays: trialDays(account), resumed: resumed[0] ?? null };
  }
  /** a subscription that ran: live now, or ever had a period, a trial or a payment. one whose checkout's card check or
   *  first payment failed ended before any of that and spent nothing */
  function usedPlan(sub: StoredSubscription) {
    return sub.status !== "ended" || sub.currentPeriodStart !== null || sub.trialEndsAt !== undefined
      || state.invoices.some(row => row.checkoutId === sub.checkoutId && paidFor(row));
  }
  function cap(accountId: string) { if (clouds.list(accountId, true).filter(cloud => cloud.status !== "destroyed").length >= config.maxCloudsPerAccount) fail(409, "cap"); }
  /** a live subscription this cart would duplicate: the same plan, or a second work license */
  function duplicateOf(accountId: string, cart: Cart, exceptProviderId: string | null = null, exceptId: string | null = null) {
    return state.subscriptions.find(sub => sub.accountId === accountId && ["pending", "active", "payment_problem"].includes(sub.status) && !sub.trialHold && sub.id !== exceptId
      && (exceptProviderId === null || sub.providerSubscriptionId !== exceptProviderId)
      && (sameCart(sub.cart, cart) || cart.license.kind !== "none" && sub.cart.license.kind !== "none")) ?? null;
  }
  /** the newest of this account's ended clouds whose data is still kept, which a new plan of this cart brings back */
  function revivableCloud(accountId: string, cart: Cart) {
    if (cart.desktop.kind === "none") return null;
    const plan = desktopPlan(cart);
    const paused = clouds.list(accountId, true).find(cloud => pausedOn(cloud.id) && canRevive(cloud.id, plan));
    if (paused) return paused;
    return clouds.list(accountId, true).filter(cloud => cloud.ended && clouds.revivable(cloud.id, plan)
      && !state.subscriptions.some(sub => sub.cloudId === cloud.id && sub.status !== "ended"))
      .sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))[0] ?? null;
  }
  /** the paused trial this cloud waits on, if any */
  const pausedOn = (cloudId: string) => state.subscriptions.find(sub => sub.cloudId === cloudId && isPaused(sub)) ?? null;
  /** the trial a paid checkout takes the place of: the paused one its cloud waits on, or one the operator let run again after the
   *  checkout was opened to buy it back. a trial that was itself paid for is never one */
  const replacedBy = (checkout: Pick<StoredCheckout, "accountId" | "cloudId" | "revive" | "createdAt">) => !checkout.revive || !checkout.cloudId ? null : state.subscriptions.find(sub => sub.accountId === checkout.accountId && sub.cloudId === checkout.cloudId
    && (isPaused(sub) || inTrial(sub) && sub.trialResumed !== undefined && sub.trialResumed.at >= checkout.createdAt && !state.invoices.some(row => row.checkoutId === sub.checkoutId && paidFor(row)))) ?? null;
  const canRevive = (cloudId: string, plan: DesktopPlan, replaces = pausedOn(cloudId)) => clouds.revivable(cloudId, plan, { paused: replaces !== null });
  /** a paid plan takes a trial's place: the trial ends here and at the provider, and its cloud goes over to the plan */
  function replaceTrial(checkout: StoredCheckout) {
    const sub = replacedBy(checkout);
    if (!sub) return;
    if (heldAtProvider(sub)) queueProviderCancel(sub.providerSubscriptionId!, true);
    endSubscription(sub, state.checkouts.find(row => row.id === sub.checkoutId)?.email ?? ""); sub.updatedAt = now(); sub.version++;
    record(draft({ key: `subscription.expired:${sub.providerSubscriptionId ?? sub.id}`, at: now(), type: "subscription.expired", via: "app", ...subFields(sub), status: "ended", reason: "trial_replaced" }));
  }
  /** a signed event for a cart checkout of ours whose account already has this plan under another provider subscription */
  function duplicateEvent(event: Extract<BillingEvent, { kind: "subscription" | "payment" }>, checkout: StoredCheckout): event is typeof event & { subscriptionId: string } {
    if (checkout.kind !== "cart" || !checkout.cart || !event.subscriptionId || event.checkoutId !== checkout.id || event.accountId !== checkout.accountId) return false;
    if (state.subscriptions.some(sub => sub.providerSubscriptionId === event.subscriptionId)) return false;
    if (state.duplicates!.some(row => row.id === event.subscriptionId) || rivalOf(checkout)) return true;
    const twin = duplicateOf(checkout.accountId, checkout.cart, event.subscriptionId, replacedBy(checkout)?.id ?? null);
    // a start still waiting for its charge is no plan yet: whichever is paid first is the one that runs
    return twin !== null && !(twin.feeWait && !state.invoices.some(row => row.checkoutId === twin.checkoutId && row.status === "paid" && row.amountCents > 0));
  }
  /** another page this person had open instead of this one, one of the two a paid trial's, that was already paid or runs */
  function rivalOf(checkout: StoredCheckout) {
    return state.checkouts.find(other => other.id !== checkout.id && other.accountId === checkout.accountId && !!(checkout.trialFee || other.trialFee) && !other.trialRefused
      && (checkout.replaces?.includes(other.id) || other.replaces?.includes(checkout.id)) && !state.duplicates!.some(row => row.checkoutId === other.id)
      && (() => { const plan = state.subscriptions.find(sub => sub.checkoutId === other.id); return plan && plan.status !== "pending" ? plan.status !== "ended" : chargeSeen(other); })());
  }
  function settleDuplicate(checkout: StoredCheckout, providerId: string, input: { paymentId?: string; ended?: boolean; unfound?: boolean; unread?: boolean } = {}) {
    let entry = state.duplicates!.find(row => row.id === providerId), fresh = false;
    if (!entry) {
      entry = { id: providerId, accountId: checkout.accountId, checkoutId: checkout.id, cancelledAt: input.ended ? now() : null, payments: [] };
      state.duplicates!.push(entry); fresh = true;
    }
    for (const invoice of state.invoices) if (invoice.checkoutId === checkout.id && invoice.status === "paid" && !invoice.trialFee && !entry.payments.some(row => row.id === invoice.providerPaymentId)) {
      entry.payments.push({ id: invoice.providerPaymentId, refundedAt: null });
    }
    if (input.paymentId && !entry.payments.some(row => row.id === input.paymentId)) entry.payments.push({ id: input.paymentId, refundedAt: null });
    if (fresh) console.warn(`billing: ALERT duplicate subscription ${providerId} is cancelled; ${entry.payments.length ? "its charge is refunded" : input.unread ? "its charge can't be read yet, so it is not refunded yet: that is tried until it is" : input.unfound ? "no charge of it was found, so it is not refunded: look it up at the provider"
      : checkout.trialFee ? "its trial's charge is not refunded" : "its charge is refunded once it is heard of"}`);
    if (checkout.status === "open") checkout.status = "completed";
    if (checkout.cloudId && !checkout.revive && !checkout.subscriptionId) clouds.abandon(checkout.cloudId);
    return entry;
  }
  function licenseAvailable(accountId: string, cart: Cart, except?: string) {
    if (cart.license.kind !== "none" && state.subscriptions.some(sub => sub.accountId === accountId && sub.id !== except && sub.status !== "ended" && !sub.trialHold && sub.cart.license.kind !== "none")) fail(409, "already_subscribed");
  }
  function refreshLicense(sub: StoredSubscription, email: string) {
    let license = state.licenses.find(license => license.id === sub.licenseId);
    if (sub.cart.license.kind === "none") { if (license) license.status = "expired"; sub.licenseId = null; return; }
    const option = config.licenses[sub.cart.license.kind];
    if (!license) {
      license = { id: id("lic"), ownerAccountId: sub.accountId, kind: sub.cart.license.kind, seats: 1, members: [{ email: emailOf(email), accountId: sub.accountId, role: "owner", addedAt: now() }], priority: option.priority, subscriptionId: sub.id, status: "active", validUntil: sub.currentPeriodEnd };
      state.licenses.push(license); sub.licenseId = license.id;
    }
    Object.assign(license, { kind: sub.cart.license.kind, seats: sub.cart.license.kind === "solo" ? 1 : sub.cart.license.members!, priority: option.priority,
      validUntil: sub.currentPeriodEnd, status: sub.status === "ended" ? "expired" : sub.status === "payment_problem" ? "grace" : "active" });
  }
  function period(sub: StoredSubscription, next: number | null) {
    if (next === null || (sub.currentPeriodEnd !== null && next <= sub.currentPeriodEnd)) return;
    if (sub.currentPeriodEnd !== null) sub.currentPeriodStart = sub.currentPeriodEnd;
    else {
      const start = new Date(next), date = start.getUTCDate(); start.setUTCDate(1); start.setUTCMonth(start.getUTCMonth() - (sub.cart.interval === "year" ? 12 : 1));
      const last = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate(); start.setUTCDate(Math.min(date, last)); sub.currentPeriodStart = start.getTime();
    }
    sub.currentPeriodEnd = next;
  }
  /** a subscription whose first payment never landed: no period was ever paid */
  function neverPaid(sub: StoredSubscription) { return (sub.status === "pending" || sub.status === "payment_problem") && sub.currentPeriodEnd === null; }
  function dropNeverPaid(sub: StoredSubscription, checkout: StoredCheckout) {
    sub.status = "ended"; refreshLicense(sub, checkout.email); delete sub.pendingChange; delete sub.scheduledChange;
    if (checkout.status === "open") checkout.status = "expired";
    if (sub.cloudId && !checkout.revive) clouds.abandon(sub.cloudId);
  }
  function endSubscription(sub: StoredSubscription, email: string) {
    sub.status = "ended"; delete sub.scheduledChange; refreshLicense(sub, email);
    if (!sub.cloudId) return;
    // known risk: a cloud off the managed backend has no archive or final backup, so after a failed payment it is
    // stopped and kept for the operator rather than deleted
    const unarchived = sub.paymentProblem !== undefined && !clouds.get(sub.cloudId)?.backend;
    if (unarchived) console.warn(`billing: ALERT cloud ${sub.cloudId} ended after a failed payment and has no archive; it is stopped and kept, not deleted`);
    cloudAction({ kind: "end", cloudId: sub.cloudId, at: unarchived ? OPEN_ENDED_AT : now() + config.graceDays * day });
  }
  function inTrial(sub: StoredSubscription) { return sub.status === "active" && sub.trialEndsAt !== undefined && now() < sub.trialEndsAt && sub.currentPeriodEnd !== null; }
  /** dodo ends a subscription still in its trial at once when its renewal is turned off (seen 2026-12-03), where a paid
   *  one runs to its period end: the plan keeps the rest of its trial here, as a cancel at the period end does, and ends
   *  at the trial's end with no provider event to come */
  function endAtTrialEnd(sub: StoredSubscription) {
    sub.providerEndedAt ??= now();
    if (!sub.cancelAtPeriodEnd) { notices.push(cancelledNotice({ ...sub, cancelAtPeriodEnd: true })); queueWinback(sub); }
    sub.cancelAtPeriodEnd = true; delete sub.pendingChange; delete sub.scheduledChange;
    const license = state.licenses.find(license => license.id === sub.licenseId); if (license) license.validUntil = sub.currentPeriodEnd;
    if (sub.cloudId) cloudAction({ kind: "schedule", cloudId: sub.cloudId, at: sub.currentPeriodEnd! + config.graceDays * day });
  }
  /** plans the provider already ended in their trial, ended here once the trial is over */
  function endCancelledTrials() {
    const due = state.subscriptions.filter(sub => sub.providerEndedAt !== undefined && sub.status !== "ended" && !(sub.trialHold && !sub.cancelAtPeriodEnd) && (sub.currentPeriodEnd ?? 0) <= now() && !closureFor(sub.accountId));
    if (!due.length) return 0;
    const before = copy(state);
    try {
      for (const sub of due) {
        endSubscription(sub, state.checkouts.find(row => row.id === sub.checkoutId)?.email ?? ""); sub.updatedAt = now(); sub.version++;
        record(draft({ key: `subscription.expired:${sub.providerSubscriptionId ?? sub.id}`, at: now(), type: "subscription.expired", via: "app", ...subFields(sub), status: "ended", reason: "trial_cancelled" }));
      }
      store.commit();
    } catch (error) { Object.assign(state, before); recorded = []; throw error; }
    flushCloudActions();
    return due.length;
  }
  /** a closed account's plans set to end whose period is over: ended here even when the provider's cancel never landed */
  function endLapsedClosedPlans() {
    const due = state.subscriptions.filter(sub => (sub.status === "active" || sub.status === "payment_problem") && sub.cancelAtPeriodEnd
      && sub.currentPeriodEnd !== null && sub.currentPeriodEnd <= now() && !!closureFor(sub.accountId));
    if (!due.length) return 0;
    const before = copy(state);
    try {
      for (const sub of due) {
        endClosedPlan(sub);
        record(draft({ key: `subscription.expired:${sub.providerSubscriptionId ?? sub.id}`, at: now(), type: "subscription.expired", via: "app", ...subFields(sub), status: "ended", reason: "account_closed" }));
      }
      store.commit();
    } catch (error) { Object.assign(state, before); recorded = []; throw error; }
    return due.length;
  }
  function cloudAction(action: CloudAction) { (state.cloudActions ??= []).push(action); }
  function flushCloudActions() {
    while (state.cloudActions?.length) {
      const action = state.cloudActions[0];
      const accountId = action.kind === "order" ? action.input.accountId : clouds.get(action.cloudId)?.accountId;
      if (accountId && closureFor(accountId) && !["end", "schedule"].includes(action.kind)) { state.cloudActions.shift(); store.commit(); continue; }
      if (action.kind === "order") clouds.order({ ...action.input, id: action.cloudId });
      else if (action.kind === "change") {
        const cloud = clouds.get(action.cloudId);
        if (!cloud?.ended && cloud?.status !== "destroyed" && cloud?.status !== "destroying") {
          if (clouds.movable && !clouds.movable(action.cloudId, action.plan)) console.warn(`billing: ALERT cloud ${action.cloudId} is not on the managed backend and can't take a ${action.plan.kind} plan in place; its plan changed, its machine did not`);
          else clouds.changePlan(action.cloudId, action.plan, action.now ? { now: true } : undefined);
        }
      }
      else if (action.kind === "activate") clouds.activate(action.cloudId, action.subscriptionId, action.plan);
      else if (action.kind === "revive") revive(action);
      else if (action.kind === "payment") clouds.setPaymentProblem(action.cloudId, action.problem);
      else if (action.kind === "schedule") clouds.scheduleDestroy(action.cloudId, action.at);
      else if (action.kind === "end") { if (action.from === undefined) clouds.end(action.cloudId, action.at); else clouds.end(action.cloudId, action.at, action.from); }
      else clouds.cancelDestroy(action.cloudId);
      state.cloudActions.shift();
      try { store.commit(); } catch (error) { state.cloudActions.unshift(action); throw error; }
    }
  }
  function revive(action: Extract<CloudAction, { kind: "revive" }>) {
    if (clouds.revive(action.cloudId, action.subscriptionId, action.plan)) return;
    const sub = state.subscriptions.find(row => row.id === action.subscriptionId), previous = clouds.get(action.cloudId);
    if (!sub || sub.cloudId !== action.cloudId || sub.status === "ended" || sub.cart.desktop.kind === "none") return;
    const fresh = clouds.order({ ...action.plan, ...teamOf(sub.cart, sub.accountId), accountId: sub.accountId, name: previous?.name ?? "My Cloud", color: previous?.color ?? null, region: sub.cart.desktop.region! });
    sub.cloudId = fresh.id;
    clouds.activate(fresh.id, sub.id, action.plan);
  }
  /** `nextBillingAt`: the provider's next billing date after a change that started a new cycle */
  function applyChange(sub: StoredSubscription, change: PendingChange, email: string, nextBillingAt: number | null = null) {
    const previous = sub.cart, cart = change.cart, before = monthlyOf(sub);
    if (change.newCycle && nextBillingAt !== null && nextBillingAt > now()) { sub.currentPeriodStart = now(); sub.currentPeriodEnd = nextBillingAt; }
    if (change.endsTrial && sub.trialEndsAt !== undefined && sub.trialEndsAt > now()) sub.trialEndsAt = now();
    sub.cart = copy(cart); sub.totalCents = change.totalCents; sub.lines = copy(change.lines); sub.updatedAt = now(); sub.version++;
    const after = monthlyOf(sub);
    const type = after > before ? "subscription.upgraded" : after < before ? "subscription.downgraded" : "subscription.plan_changed";
    record(draft({ key: `${type}:${sub.id}:${sub.version}`, at: now(), type, via: provider.name === "fake" ? "app" : "webhook", ...subFields(sub), previousMrrCents: before, status: sub.status }));
    refreshLicense(sub, email);
    if (cart.desktop.kind !== "none") {
      const plan = desktopPlan(cart);
      if (previous.desktop.kind === "none") {
        sub.cloudId = change.cloudId;
        cloudAction({ kind: "order", cloudId: sub.cloudId!, input: { ...plan, ...teamOf(cart, sub.accountId, email), accountId: sub.accountId, name: "My Cloud", color: null, region: cart.desktop.region! } });
        cloudAction({ kind: "activate", cloudId: sub.cloudId!, subscriptionId: sub.id, plan });
      } else if (!sameCart({ ...cart, license: previous.license, interval: previous.interval }, previous) && sub.cloudId) cloudAction({ kind: "change", cloudId: sub.cloudId, plan, ...(change.resizeNow ? { now: true } : {}) });
    } else if (previous.desktop.kind !== "none" && sub.cloudId) {
      // the desktop is paid to the period's end (a downgrade refunds nothing): it runs until then, and the grace starts there
      const paidTo = sub.currentPeriodEnd !== null && sub.currentPeriodEnd > now() ? sub.currentPeriodEnd : now();
      cloudAction({ kind: "end", cloudId: sub.cloudId, at: paidTo + config.graceDays * day, ...(paidTo > now() ? { from: paidTo } : {}) }); sub.cloudId = null;
    }
    if (sub.cloudId && sub.cancelAtPeriodEnd && sub.currentPeriodEnd !== null) cloudAction({ kind: "schedule", cloudId: sub.cloudId, at: sub.currentPeriodEnd + config.graceDays * day });
    if (sub.pendingChange === change) delete sub.pendingChange;
    if (sub.scheduledChange === change) delete sub.scheduledChange;
  }
  function matchesProduct(event: Extract<BillingEvent, { kind: "subscription" }>, product: PendingChange["products"]) {
    const addons = (items: typeof event.addons) => JSON.stringify([...items].sort((a, b) => a.addonId.localeCompare(b.addonId)));
    return event.productId === product.productId && addons(event.addons) === addons(product.addons);
  }
  /** why a signed event may not touch this checkout, or null when it may. a deleted account's checkout may still take its
   *  own subscription's events from a customer the next account of that email now holds: they only end that subscription */
  function unbound(event: Extract<BillingEvent, { kind: "subscription" | "payment" }>, checkout: StoredCheckout) {
    if (event.checkoutId !== null && event.checkoutId !== checkout.id) return "names another checkout";
    const closure = closureFor(checkout.accountId);
    if (event.accountId !== checkout.accountId && (!closure || !event.accountId || closure.id !== closureId(event.accountId))) return "names another account";
    if (event.customerId === null) return "has no customer";
    const owner = state.customers.find(customer => customer.accountId === checkout.accountId);
    if (owner?.providerCustomerId && owner.providerCustomerId !== event.customerId) return "is from a customer other than the account's";
    if (!deleted(checkout.accountId) && state.customers.some(customer => customer.accountId !== checkout.accountId && customer.providerCustomerId === event.customerId && !deleted(customer.accountId))) {
      return "is from a customer another account holds";
    }
    return null;
  }
  function refused(event: Extract<BillingEvent, { kind: "subscription" | "payment" }>, why: string) {
    const ref = event.kind === "subscription" ? event.subscriptionId : event.paymentId;
    console.warn(`billing: WARN ${event.kind}.${event.type} ${ref} (checkout ${event.checkoutId ?? "none"}) not applied: it ${why}`);
  }
  function applySubscription(event: Extract<BillingEvent, { kind: "subscription" }>, at: number) {
    let sub = state.subscriptions.find(sub => sub.providerSubscriptionId === event.subscriptionId);
    const checkout = sub ? state.checkouts.find(checkout => checkout.id === sub!.checkoutId) : state.checkouts.find(checkout => checkout.id === event.checkoutId);
    if (!checkout || checkout.kind !== "cart") return refused(event, "names no cart checkout of ours");
    if (!sub && !closureFor(checkout.accountId) && duplicateEvent(event, checkout)) {
      settleDuplicate(checkout, event.subscriptionId, { ended: event.type === "cancelled" || event.type === "expired" }); return;
    }
    const why = unbound(event, checkout);
    if (why) return refused(event, why);
    if (checkout.providerSubscriptionId && checkout.providerSubscriptionId !== event.subscriptionId) return refused(event, "is for a checkout bound to another subscription");
    if (!sub) {
      const plan = checkout.cart && dodoCart(checkout.cart, products(), config)?.[0], expected = plan && checkout.trialFee ? { ...plan, productId: checkout.trialFee.productId } : plan;
      if (!expected || !matchesProduct(event, expected)) return refused(event, "does not match the checkout's products");
    }
    if (closureFor(checkout.accountId)) {
      if (["active", "renewed", "plan_changed"].includes(event.type) || event.status === "active") endClosedSubscription(checkout, event.subscriptionId);
      else if (sub && sub.status !== "ended" && (event.type === "cancelled" || event.type === "expired")) endClosedPlan(sub);
      return;
    }
    if ((event.type === "active" || event.type === "renewed") && (event.nextBillingAt === null || event.nextBillingAt <= now())) return;
    if (!sub && checkout?.cart && checkout.kind === "cart" && !checkout.subscriptionId) {
      const previousCloud = checkout.cloudId ? clouds.get(checkout.cloudId) : null;
      const lost = checkout.revive ? !canRevive(checkout.cloudId!, desktopPlan(checkout.cart), replacedBy(checkout)) : previousCloud?.status === "destroyed";
      if (event.type === "active" && lost && previousCloud && checkout.cart.desktop.kind !== "none") {
        delete checkout.revive;
        checkout.cloudId = `c${randomBytes(12).toString("hex")}`;
        cloudAction({ kind: "order", cloudId: checkout.cloudId, input: { ...desktopPlan(checkout.cart), ...teamOf(checkout.cart, checkout.accountId, checkout.email), accountId: checkout.accountId, name: previousCloud.name, color: previousCloud.color, region: checkout.cart.desktop.region! } });
      }
      sub = { id: id("sub"), accountId: checkout.accountId, providerSubscriptionId: event.subscriptionId, checkoutId: checkout.id, cart: copy(checkout.cart), totalCents: checkout.amountCents, lines: copy(checkout.lines),
        status: "pending", source: checkout.source, licenseId: null, cloudId: checkout.cloudId, currentPeriodStart: null, currentPeriodEnd: null, cancelAtPeriodEnd: false, createdAt: now(), updatedAt: now(), version: 0, mode };
      state.subscriptions.push(sub); checkout.subscriptionId = sub.id;
      for (const invoice of state.invoices) if (invoice.checkoutId === checkout.id && !invoice.subscriptionId) invoice.subscriptionId = sub.id;
    }
    if (!sub || !checkout) return;
    if (sub.status === "ended" || at < (sub.lastEventAt ?? 0)) return;
    checkout.providerSubscriptionId = event.subscriptionId;
    if (checkout.trialRefused) { refuseTrial(checkout); return; }
    // a plan that has not started takes nothing from these, not even their time: its start may still be on its way, and be older
    if (sub.status === "pending" && (event.type === "updated" || event.type === "plan_changed")) return;
    customer(sub.accountId, checkout.email, event.customerId);
    // a paid trial starts with its charge, whichever of the two is heard first
    if (checkout.trialFee && sub.status === "pending" && (event.type === "active" || event.type === "renewed") && !chargeSeen(checkout)) {
      if (sub.feeWait && sub.feeWait.at > at) return;
      sub.feeWait = { since: sub.feeWait?.since ?? now(), at, nextBillingAt: event.nextBillingAt, customerId: event.customerId, productId: event.productId, addons: copy(event.addons), ...(sub.feeWait?.lookedAt === undefined ? {} : { lookedAt: sub.feeWait.lookedAt }) };
      checkout.status = "completed"; sub.updatedAt = now(); sub.version++;
      return;
    }
    // another page of this person's was paid while this one waited: one plan runs, and it is that one
    if (checkout.trialFee && sub.status === "pending" && (event.type === "active" || event.type === "renewed") && rivalOf(checkout)) {
      console.warn(`billing: ALERT paid trial ${checkout.id} was charged beside a plan this person already has: it does not start. refund it by hand if it looks like a mistake`);
      delete sub.feeWait; dropNeverPaid(sub, checkout); queueProviderCancel(event.subscriptionId, true);
      sub.updatedAt = now(); sub.version++; return;
    }
    // dodo follows each cancel with an "updated" that no longer says it was cancelled (2026-12-28): what has ended there stays ended,
    // and its time counts for nothing, so a cancel that arrives after it still lands
    if ((event.type === "updated" || event.type === "plan_changed") && (sub.providerEndedAt !== undefined || event.status === "cancelled" || event.status === "expired")) return;
    sub.lastEventAt = at;
    if (sub.trialHold && !pausedEvent(sub, event)) { sub.updatedAt = now(); sub.version++; return; }
    const changing = ["plan_changed", "active", "renewed"].includes(event.type) && event.status === "active";
    if (sub.pendingChange && changing && matchesProduct(event, sub.pendingChange.products)) applyChange(sub, sub.pendingChange, checkout.email, event.nextBillingAt);
    // a scheduled change lands with the renewal that bills it; a renewal of the old plan past its date means the provider dropped it
    // a renewal billing the scheduled plan is the switch, whenever it comes (a renewal moved earlier brings it forward)
    if (sub.scheduledChange && changing && (event.type === "renewed" || now() >= sub.scheduledChange.at - SCHEDULED_EARLY_MS) && matchesProduct(event, sub.scheduledChange.products)) applyChange(sub, sub.scheduledChange, checkout.email);
    else if (sub.scheduledChange && event.type === "renewed" && event.nextBillingAt !== null && laterPeriod(sub.cart.interval, sub.scheduledChange.at, event.nextBillingAt) && !matchesProduct(event, sub.scheduledChange.products)) {
      console.warn(`billing: subscription ${sub.id} renewed on its old plan; its scheduled change was dropped by the provider`);
      delete sub.scheduledChange;
    }
    const first = sub.status === "pending" || sub.cloudId !== null && clouds.get(sub.cloudId)?.status === "checkout";
    if (event.type === "active" || event.type === "renewed") {
      if (sub.status === "payment_problem") notices.push({ kind: "payment_recovered", accountId: sub.accountId, description: planLabel(sub), cloudId: sub.cloudId });
      delete sub.paymentProblem;
      const trialStarts = first && checkout.trialDays !== undefined && sub.trialEndsAt === undefined && sub.currentPeriodEnd === null;
      // a renewal that starts a period past the trial's end ends the trial, even one charged early; dodo also sends renewed as a
      // trial starts and for a plan change inside it (do_not_bill, 2026-11), with the trial's end as its next date
      const next = event.nextBillingAt!, inside = sub.trialEndsAt !== undefined && sub.trialEndsAt > now(), end = inside ? sub.trialEndsAt! : sub.currentPeriodEnd;
      if (end !== null && next > end && !laterPeriod(sub.cart.interval, end, next)) {
        if (inside) sub.trialEndsAt = next;
        sub.currentPeriodEnd = Math.max(sub.currentPeriodEnd ?? 0, next);
      } else if (event.type === "renewed" && inside && next > end!) {
        sub.trialEndsAt = now(); if (sub.currentPeriodEnd !== null && sub.currentPeriodEnd > now()) sub.currentPeriodEnd = now();
      }
      sub.status = "active"; delete sub.feeWait; period(sub, event.nextBillingAt); if (event.type === "active") sub.cancelAtPeriodEnd = event.cancelAtPeriodEnd; checkout.status = "completed";
      // dodo sends subscription.active at checkout with next_billing_date at the trial's end: that first period is the trial
      if (trialStarts && sub.currentPeriodEnd !== null) { sub.currentPeriodStart = now(); sub.trialEndsAt = sub.currentPeriodEnd; if (checkout.trialSmall) sub.trialSmall = true; if (checkout.trialFee) sub.trialFeeCents = checkout.trialFee.cents; flagTrial(sub, checkout); guard?.ran(checkout);
        // the words "your trial started" are true from here on, whichever of its charge and its start came last
        const fee = checkout.trialFee && state.invoices.find(row => row.checkoutId === checkout.id && row.trialFee && row.status === "paid");
        if (fee) receipt(fee, sub, checkout); }
      refreshLicense(sub, checkout.email);
      if (sub.cloudId && sub.cart.desktop.kind !== "none") {
        if (first && checkout.revive && sub.cloudId === checkout.cloudId) replaceTrial(checkout);
        if (first) cloudAction({ kind: checkout.revive && sub.cloudId === checkout.cloudId ? "revive" : "activate", cloudId: sub.cloudId, subscriptionId: sub.id, plan: desktopPlan(sub.cart) });
        cloudAction({ kind: "payment", cloudId: sub.cloudId, problem: false });
        if (!sub.cancelAtPeriodEnd) cloudAction({ kind: "keep", cloudId: sub.cloudId });
        else if (sub.currentPeriodEnd !== null) cloudAction({ kind: "schedule", cloudId: sub.cloudId, at: sub.currentPeriodEnd + config.graceDays * day });
      }
    } else if ((event.type === "on_hold" || event.type === "failed" || sub.feeWait && (event.type === "cancelled" || event.type === "expired")) && neverPaid(sub)) {
      // the first payment never went through: a checkout that failed, not a plan. on_hold is cancelled at the provider
      // so it can't charge later for a cloud we already let go
      delete sub.feeWait; dropNeverPaid(sub, checkout);
      if (event.type === "on_hold") queueProviderCancel(event.subscriptionId, true);
    } else if (event.type === "on_hold" || event.type === "failed") {
      if (sub.status !== "payment_problem" || !sub.paymentProblem) {
        const trial = unpaidTrial(sub);
        sub.paymentProblem = { since: now(), fixBy: trial ? (sub.trialEndsAt ?? now()) + TRIAL_DATA_DAYS * day : now() + config.graceDays * day, sent: ["first"], ...(trial ? { trial: true as const } : {}) };
        if (!sub.cancelAtPeriodEnd) notices.push(failedNotice(sub));
      }
      sub.status = "payment_problem"; refreshLicense(sub, checkout.email);
      if (sub.cloudId) cloudAction({ kind: "payment", cloudId: sub.cloudId, problem: true });
    } else if ((event.type === "cancelled" || event.type === "expired") && inTrial(sub)) endAtTrialEnd(sub);
    else if (event.type === "cancelled" || event.type === "expired") endSubscription(sub, checkout.email);
    else {
      // a change that started a new billing cycle (monthly to yearly) moves the period with it
      if (event.type === "plan_changed" && event.status === "active" && event.nextBillingAt !== null && event.nextBillingAt > now() && sub.currentPeriodEnd !== null
        && event.nextBillingAt > sub.currentPeriodEnd && (sub.trialEndsAt === undefined || now() >= sub.trialEndsAt)) { sub.currentPeriodStart = now(); sub.currentPeriodEnd = event.nextBillingAt; }
      if (event.cancelAtPeriodEnd && !sub.cancelAtPeriodEnd && sub.status === "active") { notices.push(cancelledNotice({ ...sub, cancelAtPeriodEnd: true })); queueWinback(sub); }
      sub.cancelAtPeriodEnd = event.cancelAtPeriodEnd;
      const license = state.licenses.find(license => license.id === sub!.licenseId); if (license) license.validUntil = sub.currentPeriodEnd;
      if (sub.cloudId) {
        if (sub.cancelAtPeriodEnd && sub.currentPeriodEnd !== null) cloudAction({ kind: "schedule", cloudId: sub.cloudId, at: sub.currentPeriodEnd + config.graceDays * day });
        else if (!sub.cancelAtPeriodEnd && sub.status === "active" && sub.currentPeriodEnd !== null && sub.currentPeriodEnd > now()) cloudAction({ kind: "keep", cloudId: sub.cloudId });
      }
    }
    sub.updatedAt = now(); sub.version++;
  }
  /** an event of a paused trial's subscription: true when it goes on as usual. the provider ending it, or repeating what it was, changes
   *  nothing here; a charge that beat our cancel is the person's money, so they get the plan they paid for */
  function pausedEvent(sub: StoredSubscription, event: Extract<BillingEvent, { kind: "subscription" }>): boolean {
    if (event.type === "cancelled" || event.type === "expired") { sub.providerEndedAt ??= now(); return false; }
    if (event.type === "on_hold" || event.type === "failed") { if (heldAtProvider(sub)) queueProviderCancel(event.subscriptionId, true); return false; }
    if (event.type !== "renewed" || event.nextBillingAt === null || !laterPeriod(sub.cart.interval, sub.trialEndsAt!, event.nextBillingAt)) return false;
    paidWhilePaused(sub); return true;
  }
  function paidWhilePaused(sub: StoredSubscription) {
    console.warn(`billing: WARN the paused trial ${sub.id} was charged before its cancel landed: the plan runs again`);
    liftHold(sub, false);
    state.providerCancels = state.providerCancels!.filter(row => row.id !== sub.providerSubscriptionId || row.completedAt !== null);
  }
  /** whether a payment is its checkout's own paid trial charge, with whatever tax came on top: its first one, and not the plan's price */
  const trialCharge = (checkout: StoredCheckout, event: { paymentId: string; amountCents: number; taxCents?: number | null }) => !!checkout.trialFee && event.amountCents > 0 && event.amountCents - (event.taxCents ?? 0) <= checkout.trialFee.cents * 1.5
    && !state.invoices.some(row => row.checkoutId === checkout.id && row.providerPaymentId !== event.paymentId && row.amountCents > 0 && (row.status === "paid" || row.status === "refunded"));
  const chargeSeen = (checkout: StoredCheckout) => state.invoices.some(row => row.checkoutId === checkout.id && row.status === "paid" && row.amountCents > 0);
  /** the charge of a paid trial is here: what the provider said about its start is played again, and now it starts */
  function startAfterFee(checkout: StoredCheckout, sub: StoredSubscription) {
    const { feeWait: wait } = sub;
    if (!wait || checkout.trialRefused || !chargeSeen(checkout)) return;
    const prior = copy(sub);
    const event: Extract<BillingEvent, { kind: "subscription" }> = { kind: "subscription", type: "active", subscriptionId: sub.providerSubscriptionId!, customerId: wait.customerId, checkoutId: checkout.id, accountId: checkout.accountId,
      productId: wait.productId, addons: wait.addons, nextBillingAt: wait.nextBillingAt, cancelAtPeriodEnd: false, status: "active" };
    applySubscription(event, wait.at); ledgerOf(`fee:${sub.id}`, wait.at, event, prior);
  }
  /** the charge of a checkout's subscription among the provider's listed payments, as its webhook would have told it */
  async function readCharge(rows: Array<Record<string, unknown>>, checkout: StoredCheckout, subscriptionId: string, customerId: string | null): Promise<Extract<BillingEvent, { kind: "payment" }> | null> {
    const found = rows.find(row => row.subscription_id === subscriptionId && row.status === "succeeded" && Number.isSafeInteger(row.total_amount) && (row.total_amount as number) > 0 && typeof row.payment_id === "string");
    if (!found) return null;
    // the list leaves out the tax and what a charge in another currency settles for: only the payment itself has them
    const full = provider.payment ? await provider.payment(found.payment_id as string).catch(error => { console.warn(`billing: reading the charge of checkout ${checkout.id} failed, tried again (${(error as Error).message})`); return null; }) : found;
    if (!full) return null;
    const own = found.customer && typeof found.customer === "object" ? (found.customer as Record<string, unknown>).customer_id : null;
    return { kind: "payment", type: "succeeded", paymentId: found.payment_id as string, subscriptionId, customerId: typeof own === "string" ? own : customerId, checkoutId: checkout.id, accountId: checkout.accountId,
      amountCents: found.total_amount as number, currency: typeof found.currency === "string" ? found.currency : config.currency, ...detailsOf(full) };
  }
  /** paid trials the provider started whose charge we never heard of: asked of the provider, and let go, cancelled there first, when it
   *  does not come. nothing of them ever ran, and none may reach the plan's price */
  async function settleFees() {
    let started = 0, dropped = 0;
    for (const sub of state.subscriptions.filter(row => row.feeWait && row.status === "pending")) {
      const wait = sub.feeWait!, checkout = state.checkouts.find(row => row.id === sub.checkoutId);
      if (!checkout || now() - wait.since < FEE_WAIT.lookMs) continue;
      if (provider.list && now() - (wait.lookedAt ?? 0) >= FEE_WAIT.againMs) {
        wait.lookedAt = now();
        const rows = await provider.list("payments", 0).catch(error => { console.warn(`billing: looking for the charge of paid trial ${checkout.id} failed, tried again (${(error as Error).message})`); return []; });
        const event = chargeSeen(checkout) ? null : await readCharge(rows, checkout, sub.providerSubscriptionId!, wait.customerId);
        if (event && sub.feeWait && sub.status === "pending") {
          const before = copy(state);
          try { applyPayment(event); ledgerOf(`recover:${event.paymentId}`, now(), event, null); store.commit(); }
          catch (error) { Object.assign(state, before); notices = []; recorded = []; throw error; }
          sendNotices(); flushCloudActions(); kickProviderCancels(); started++;
          console.warn(`billing: WARN the charge of paid trial ${checkout.id} was read back from the provider: its webhook never came`);
        }
      }
      const live = state.subscriptions.find(row => row.id === sub.id);
      if (!live?.feeWait || live.status !== "pending" || chargeSeen(checkout) || now() < Math.min(wait.since + FEE_WAIT.giveUpMs, (wait.nextBillingAt ?? Infinity) - 3_600_000)) continue;
      const before = copy(state);
      try { if (heldAtProvider(live)) queueProviderCancel(live.providerSubscriptionId!, true); delete live.feeWait; dropNeverPaid(live, state.checkouts.find(row => row.id === live.checkoutId)!); live.updatedAt = now(); live.version++; store.commit(); }
      catch (error) { Object.assign(state, before); throw error; }
      kickProviderCancels(); dropped++;
      console.warn(`billing: ALERT paid trial ${checkout.id} was let go: the provider started it and no charge for it was ever seen. look it up there`);
    }
    return { started, dropped };
  }
  /** the charge of a second plan: refunded, once whoever tells of it. a refund of a paid trial's costs as much as the charge, so the
   *  operator decides that one */
  function settleSecondCharge(checkout: StoredCheckout, subscriptionId: string, charge: { paymentId: string; amountCents: number; taxCents?: number | null }) {
    const fee = trialCharge(checkout, charge), entry = settleDuplicate(checkout, subscriptionId, fee ? {} : { paymentId: charge.paymentId });
    delete entry.chargeOwed;
    if (!fee || entry.feeTold === charge.paymentId) return;
    entry.feeTold = charge.paymentId;
    console.warn(`billing: ALERT payment ${charge.paymentId} is the charge of a second paid trial that never starts; refund it by hand if it looks like a mistake`);
  }
  /** what a second plan was charged, by the list alone: an id is all a refund takes. null when it can't be read */
  async function secondCharges(subscriptionId: string) {
    const rows = await (provider.paymentsOf ? provider.paymentsOf(subscriptionId) : provider.list!("payments", 0)).catch(error => { console.warn(`billing: looking for the charge of a second plan failed, tried again (${(error as Error).message})`); return null; });
    return rows && rows.filter(row => row.subscription_id === subscriptionId && row.status === "succeeded" && Number.isSafeInteger(row.total_amount) && (row.total_amount as number) > 0 && typeof row.payment_id === "string")
      .map(row => ({ paymentId: row.payment_id as string, amountCents: row.total_amount as number }));
  }
  /** second plans cancelled before their charge could be read: read again however old they are, until it is settled */
  async function settleOwed() {
    const due = state.duplicates!.filter(row => row.chargeOwed && now() - (triedAt.get(row.id) ?? 0) >= FEE_WAIT.againMs).slice(0, RECOVER_PER_PASS);
    for (const { id: providerId, checkoutId } of due) {
      triedAt.set(providerId, now());
      const charges = await secondCharges(providerId), entry = state.duplicates!.find(row => row.id === providerId), checkout = state.checkouts.find(row => row.id === checkoutId);
      if (!charges || !entry?.chargeOwed || !checkout) continue;
      const before = copy(state);
      try {
        for (const charge of charges) settleSecondCharge(checkout, providerId, charge);
        if (!charges.length) { delete entry.chargeOwed; console.warn(`billing: WARN no charge of duplicate subscription ${providerId} was found: there is nothing to refund`); }
        store.commit();
      } catch (error) { Object.assign(state, before); throw error; }
      kickProviderCancels();
    }
  }
  function applyPayment(given: Extract<BillingEvent, { kind: "payment" }>) {
    let event = given;
    let sub = state.subscriptions.find(sub => sub.providerSubscriptionId === event.subscriptionId);
    const checkout = state.checkouts.find(checkout => checkout.id === (sub?.checkoutId ?? event.checkoutId));
    if (checkout && !sub && !closureFor(checkout.accountId) && duplicateEvent(event, checkout)) {
      if (event.type === "succeeded") settleSecondCharge(checkout, event.subscriptionId, event);
      return;
    }
    if (!checkout || checkout.kind !== "cart" || !checkout.cart) return refused(event, "names no cart checkout of ours");
    const why = unbound(event, checkout);
    if (why) return refused(event, why);
    // a trial's charge paid in the person's own currency counts at what it settles for: their trial waits on it
    if (event.currency !== config.currency && checkout.trialFee && event.settlementCurrency === config.currency && event.settlementCents != null) {
      event = { ...event, currency: config.currency, amountCents: event.settlementCents, taxCents: event.settlementTaxCents ?? 0 };
    }
    if (event.currency !== config.currency) return refused(event, `is in ${event.currency}`);
    if (event.subscriptionId === null) return refused(event, "has no subscription");
    if (checkout.providerSubscriptionId && checkout.providerSubscriptionId !== event.subscriptionId) return refused(event, "is for a checkout bound to another subscription");
    let invoice = state.invoices.find(invoice => invoice.providerPaymentId === event.paymentId), paidNow = false;
    if (invoice && (invoice.accountId !== checkout.accountId || invoice.checkoutId !== checkout.id)) return refused(event, "names an invoice of another checkout");
    if (closureFor(checkout.accountId) && event.type === "succeeded" && event.subscriptionId) sub = endClosedSubscription(checkout, event.subscriptionId);
    if (event.subscriptionId) checkout.providerSubscriptionId = event.subscriptionId;
    customer(checkout.accountId, checkout.email, event.customerId);
    if (!invoice) {
      invoice = { id: id("inv"), accountId: checkout.accountId, providerPaymentId: event.paymentId, subscriptionId: sub?.id ?? checkout.subscriptionId, checkoutId: checkout.id,
        amountCents: event.amountCents, ...taxOf(event), currency: event.currency, status: event.type === "succeeded" ? "paid" : "failed", ...(trialCharge(checkout, event) ? { trialFee: true as const } : {}),
        description: (trialCharge(checkout, event) ? `${checkout.trialDays}-day trial, ` : "") + (sub?.lines ?? checkout.lines).filter(line => line.kind !== "discount").map(line => line.label).join(", "), createdAt: now(), mode };
      state.invoices.push(invoice);
      paidNow = invoice.status === "paid";
    } else if (event.type === "succeeded" && invoice.status === "failed") { Object.assign(invoice, { status: "paid", amountCents: event.amountCents, ...taxOf(event), currency: event.currency }); paidNow = true; }
    if (paidNow && !invoice.trialFee) receipt(invoice, sub ?? null);
    if (event.type === "succeeded" && (event.amountCents === 0 || trialCharge(checkout, event)) && checkout.trialDays !== undefined && !checkout.card && event.card) {
      checkTrialCard(checkout, event.card);
      if (event.payerName && event.payerName !== checkoutName(null, checkout.email)) guard?.payer(checkout.accountId, event.payerName, event.country ?? null);
      const row = state.subscriptions.find(row => row.checkoutId === checkout.id);
      if (row && !checkout.trialRefused) flagTrial(row, checkout);
    }
    if (sub && isPaused(sub) && event.type === "succeeded" && event.amountCents > 0 && !invoice.trialFee) paidWhilePaused(sub);
    const waiting = event.type === "succeeded" ? state.subscriptions.find(row => row.checkoutId === checkout.id && row.feeWait) : undefined;
    if (waiting) startAfterFee(checkout, waiting);
    // after the card's own check: a trial that did not start gets no "you're all set"
    // and one that waits for its start gets it then (applySubscription)
    const landed = invoice.trialFee && !checkout.trialRefused ? state.subscriptions.find(row => row.checkoutId === checkout.id) : undefined;
    if (paidNow && landed?.status === "ended") receipt(invoice, landed, checkout);
    settleRefunds(event.paymentId);
  }
  // the tax inside a charge in its own currency (prices are tax exclusive), kept so revenue can count before tax
  function taxOf(event: { amountCents: number; taxCents?: number | null }) {
    return typeof event.taxCents === "number" && event.taxCents > 0 ? { taxCents: Math.min(event.taxCents, event.amountCents) } : {};
  }
  function receipt(invoice: (typeof state.invoices)[number], sub: StoredSubscription | null, trialOf?: StoredCheckout) {
    if (invoice.amountCents === 0) return;
    // money for a plan that already ended here buys nothing: no receipt for a plan that isn't running; the admin lists it for a refund
    if (sub?.status === "ended") { console.warn(`billing: ALERT payment ${invoice.providerPaymentId} landed on plan ${sub.id}, which already ended; review it for a refund`); return; }
    const end = sub?.trialEndsAt ?? now() + (trialOf?.trialDays ?? 0) * day;
    const paidBefore = state.invoices.some(other => other !== invoice && paidFor(other) && other.checkoutId === invoice.checkoutId);
    notices.push({ kind: "receipt", accountId: invoice.accountId, invoiceId: invoice.id, amountCents: invoice.amountCents, currency: invoice.currency, description: invoice.description, paidAt: now(),
      ...(trialOf ? { trialCharge: { days: trialOf.trialDays!, thenCents: trialOf.amountCents, at: end } } : {}),
      periodStart: sub?.currentPeriodStart ?? (trialOf ? now() : null), periodEnd: sub?.currentPeriodEnd ?? (trialOf ? end : null), renews: sub && sub.status !== "pending" ? !sub.cancelAtPeriodEnd : !!trialOf, first: !paidBefore, cloudId: sub?.cloudId ?? null,
      revived: !paidBefore && state.checkouts.some(checkout => checkout.id === invoice.checkoutId && checkout.revive === true) });
  }
  function applyRefund(event: Extract<BillingEvent, { kind: "refund" }>) {
    const refunds = state.refunds ??= [];
    if (state.invoices.some(invoice => invoice.providerPaymentId === event.paymentId && invoice.status === "refunded") && !refunds.some(refund => refund.paymentId === event.paymentId)) return;
    if (!refunds.some(refund => refund.id === event.refundId)) refunds.push({ id: event.refundId, paymentId: event.paymentId, amountCents: event.amountCents, currency: event.currency });
    settleRefunds(event.paymentId);
  }
  function settleRefunds(paymentId: string) {
    const invoice = state.invoices.find(invoice => invoice.providerPaymentId === paymentId);
    if (!invoice || invoice.status === "failed" || invoice.amountCents <= 0) return;
    let refunded = 0;
    for (const refund of state.refunds ?? []) if (refund.paymentId === paymentId && refund.currency === invoice.currency) refunded += Math.min(refund.amountCents, invoice.amountCents - refunded);
    if (refunded === invoice.amountCents) invoice.status = "refunded";
  }
  function handleWebhook(headers: WebhookHeaders, rawBody: Buffer): { duplicate: boolean } {
    let verified;
    try { verified = provider.verifyWebhook(headers, rawBody); }
    catch (error) { if (error instanceof BillingProviderError && error.code === "refused") fail(400, "invalid_request"); fail(401, "bad_signature"); }
    flushCloudActions();
    if (state.webhookEvents.some(event => event.id === verified.id)) { kickProviderCancels(); return { duplicate: true }; }
    const before = copy(state);
    try {
      const event = verified.event;
      const prior = event.kind === "subscription" ? copy(state.subscriptions.find(sub => sub.providerSubscriptionId === event.subscriptionId) ?? null) : null;
      if (event.kind === "subscription") applySubscription(event, verified.at);
      else if (event.kind === "payment") applyPayment(event);
      else if (event.kind === "refund") applyRefund(event);
      ledgerOf(verified.id, verified.at, event, prior);
      state.webhookEvents.push({ id: verified.id, at: now(), type: event.kind === "refund" ? "refund.succeeded" : event.kind === "ignored" || event.kind === "dispute" ? (event.kind === "dispute" ? `dispute.${event.type}` : event.type) : `${event.kind}.${event.type}` });
      state.webhookEvents = state.webhookEvents.filter(event => event.at >= now() - 30 * day).sort((a, b) => a.at - b.at);
      store.commit();
    } catch (error) { Object.assign(state, before); notices = []; recorded = []; throw error; }
    sendNotices();
    flushCloudActions();
    kickProviderCancels();
    return { duplicate: false };
  }
  /** the ledger rows one verified delivery adds: only for records of ours, so a stray or duplicate subscription stays out */
  function ledgerOf(webhookId: string, sentAt: number, event: BillingEvent, prior: StoredSubscription | null) {
    const base = { via: "webhook" as const, webhookId };
    if (event.kind === "payment") {
      const invoice = state.invoices.find(row => row.providerPaymentId === event.paymentId);
      if (!invoice) return;
      const sub = state.subscriptions.find(row => row.id === invoice.subscriptionId);
      record(draft({ ...base, key: `payment.${event.type}:${event.paymentId}`, at: event.createdAt ?? sentAt, type: `payment.${event.type}`, ...(sub ? subFields(sub) : { accountId: invoice.accountId }),
        providerPaymentId: event.paymentId, providerCustomerId: event.customerId, amountCents: event.amountCents, currency: event.currency, ...moneyOf(event),
        country: event.country ?? null, reason: event.errorCode ?? null, status: event.type }));
      return;
    }
    if (event.kind === "refund" || event.kind === "dispute") {
      const invoice = state.invoices.find(row => row.providerPaymentId === event.paymentId);
      const sub = invoice ? state.subscriptions.find(row => row.id === invoice.subscriptionId) : undefined;
      const type = event.kind === "refund" ? "refund.succeeded" : `dispute.${event.type}`, ref = event.kind === "refund" ? event.refundId : event.disputeId;
      record(draft({ ...base, key: `${type}:${ref}`, at: event.createdAt ?? sentAt, type, ...(sub ? subFields(sub) : { accountId: invoice?.accountId ?? null }), providerPaymentId: event.paymentId,
        providerRef: ref, amountCents: event.amountCents, currency: event.currency, reason: event.reason ?? null, status: event.kind === "dispute" ? event.stage : null }));
      return;
    }
    if (event.kind === "ignored") {
      if (!event.data) return;
      const data = event.data, text = (value: unknown) => typeof value === "string" && value ? value.slice(0, 80) : null;
      const metadata = data.metadata && typeof data.metadata === "object" ? data.metadata as Record<string, unknown> : {};
      const checkout = state.checkouts.find(row => row.id === text(metadata.checkoutId));
      const ref = text(data.checkout_session_id) ?? text(data.payment_id) ?? text(data.subscription_id) ?? webhookId;
      record(draft({ ...base, key: `${event.type}:${ref}`, at: sentAt, type: event.type, accountId: checkout?.accountId ?? null, providerRef: ref,
        providerPaymentId: text(data.payment_id), providerSubscriptionId: text(data.subscription_id), amountCents: Number.isSafeInteger(data.total_amount) ? data.total_amount as number : null,
        currency: text(data.currency) }));
      return;
    }
    const sub = state.subscriptions.find(row => row.providerSubscriptionId === event.subscriptionId);
    if (!sub || sub.status === "pending") return;
    const fields = { ...base, ...subFields(sub), at: sentAt, providerCustomerId: event.customerId, country: event.country ?? null, previousMrrCents: prior && prior.status !== "pending" ? monthlyOf(prior) : null };
    const was = prior?.status ?? "pending";
    if (event.type === "active" && sub.status === "active" && was === "pending") record(draft({ ...fields, key: `subscription.active:${sub.providerSubscriptionId}`, type: "subscription.active", at: event.createdAt ?? sentAt, status: "active" }));
    if ((event.type === "active" || event.type === "renewed") && sub.status === "active" && was === "payment_problem") {
      record(draft({ ...fields, key: `subscription.recovered:${sub.providerSubscriptionId}:${sub.currentPeriodEnd ?? webhookId}`, type: "subscription.recovered", status: "active" }));
    }
    // one inside the trial, or as a plan without one starts, billed no new period: it is no renewal
    const firstPeriod = sub.trialEndsAt !== undefined ? sub.trialEndsAt > now() : was === "pending" || prior?.currentPeriodStart === sub.currentPeriodStart && !laterPeriod(sub.cart.interval, sub.createdAt, sub.currentPeriodStart ?? 0);
    if (event.type === "renewed" && sub.status === "active" && !firstPeriod) record(draft({ ...fields, key: `subscription.renewed:${sub.providerSubscriptionId}:${event.nextBillingAt ?? webhookId}`, type: "subscription.renewed", status: "active" }));
    if ((event.type === "on_hold" || event.type === "failed") && was !== "payment_problem" && sub.status === "payment_problem") {
      record(draft({ ...fields, key: `subscription.${event.type}:${sub.providerSubscriptionId}:${sub.currentPeriodEnd ?? webhookId}`, type: `subscription.${event.type}`, status: event.status, reason: event.reason ?? null }));
    }
    if ((event.type === "cancelled" || event.type === "expired") && was !== "ended" && sub.status === "ended") {
      record(draft({ ...fields, key: `subscription.${event.type}:${sub.providerSubscriptionId}`, type: `subscription.${event.type}`, at: event.cancelledAt ?? sentAt, status: "ended", reason: event.reason ?? null }));
    }
    if (prior && prior.status !== "pending" && sub.status !== "ended" && prior.cancelAtPeriodEnd !== sub.cancelAtPeriodEnd) {
      const type = sub.cancelAtPeriodEnd ? "subscription.cancel_scheduled" : "subscription.cancel_undone";
      record(draft({ ...fields, key: `${type}:${sub.providerSubscriptionId}:${webhookId}`, type, status: sub.status, reason: event.reason ?? null }));
    }
  }
  kickProviderCancels();
  const reconcileAtStart = setTimeout(() => { void reconcileEndedAtProvider().catch(error => console.warn(`billing: reconciling ended plans with the provider failed (${(error as Error).message})`)); }, options.reconcileDelayMs ?? 60_000);
  reconcileAtStart.unref?.();
  try { flushCloudActions(); } catch {}
  const retryCloudActions = setInterval(() => { try { flushCloudActions(); } catch {} }, 15_000);
  retryCloudActions.unref();
  const sweepDeleted = setInterval(() => { try { destroyDeleted(); } catch {} }, 10 * 60_000);
  sweepDeleted.unref();
  /** checkouts nobody paid before they lapsed: expired with the cloud each reserved, so nothing of them lingers. a late
   *  payment still lands and orders a fresh cloud (the subscription event's lost-cloud path) */
  function expireLapsed() {
    const lapsed = state.checkouts.filter(checkout => checkout.status === "open" && checkout.openUntil <= now());
    if (!lapsed.length) return 0;
    for (const checkout of lapsed) {
      const cloud = checkout.cloudId ? clouds.get(checkout.cloudId) : null;
      checkout.status = "expired"; if (checkout.cloudId) clouds.abandon(checkout.cloudId);
      console.log(`billing: expired unpaid checkout ${checkout.id} (account ${checkout.accountId}, started ${new Date(checkout.createdAt).toISOString()})${cloud?.status === "destroyed" && !checkout.revive ? `, retired its pending cloud ${cloud.id} "${cloud.name}" in ${cloud.region}` : ""}`);
    }
    store.commit();
    return lapsed.length;
  }
  /** heals subscriptions an earlier build left in payment_problem after a failed first payment */
  function healNeverPaid() {
    const stuck = state.subscriptions.filter(sub => sub.status === "payment_problem" && neverPaid(sub));
    for (const sub of stuck) {
      const checkout = state.checkouts.find(row => row.id === sub.checkoutId);
      if (!checkout) continue;
      dropNeverPaid(sub, checkout);
      console.log(`billing: ended never-paid subscription ${sub.id} (account ${sub.accountId}, checkout ${checkout.id})`);
    }
    if (stuck.length) store.commit();
  }
  try { healNeverPaid(); } catch (error) { console.warn(`billing: healing never-paid subscriptions failed (${(error as Error).message})`); }
  try { if (releaseDeletedCustomers()) store.commit(); } catch (error) { console.warn(`billing: releasing deleted accounts' customers failed (${(error as Error).message})`); }
  const lookedFor = new Map<string, number>(), triedAt = new Map<string, number>();
  let askedUnheard = 0;
  /** the payment of a checkout that went through while its plan never started */
  const paidUnstarted = (row: StoredCheckout) => row.trialRefused || state.duplicates!.some(entry => entry.checkoutId === row.id) || state.subscriptions.some(sub => sub.checkoutId === row.id && sub.status !== "pending") ? undefined
    : state.invoices.find(invoice => invoice.checkoutId === row.id && invoice.status === "paid");
  /** a live provider subscription of a recent checkout of ours that never became a plan here (its webhook was refused or
   *  lost): read back from the provider and applied as its subscription.active would have been */
  async function recoverUnapplied({ timer = false, only }: { /** the minute's pass: what was charged, and every ten minutes the last two days' pages nothing was heard of */ timer?: boolean; only?: string } = {}): Promise<{ recovered: number }> {
    if (!provider.list) return { recovered: 0 };
    if (timer) await settleOwed();
    const since = now() - RECOVER_WINDOW_MS, waiting = new Set<string>(), unheard = timer && now() - askedUnheard >= FEE_WAIT.againMs;
    let oldestAsked = now();
    for (const row of state.checkouts) {
      if (row.kind !== "cart" || !row.cart || row.createdAt < since || closureFor(row.accountId) || only !== undefined && row.id !== only) continue;
      const paid = paidUnstarted(row);
      if (paid && timer) {
        if (now() - paid.createdAt < FEE_WAIT.lookMs || now() - (lookedFor.get(row.id) ?? 0) < FEE_WAIT.againMs) continue;
        lookedFor.set(row.id, now());
        if (paid.amountCents > 0 && !row.unstartedTold && now() - paid.createdAt >= FEE_WAIT.giveUpMs) {
          row.unstartedTold = true; store.commit();
          console.warn(`billing: ALERT checkout ${row.id} was charged a day ago and its plan never started: look payment ${paid.providerPaymentId} up at the provider`);
        }
      }
      const silent = !row.subscriptionId && !row.providerSubscriptionId && !state.duplicates!.some(entry => entry.checkoutId === row.id);
      if (!paid && !(silent && (!timer || unheard && row.providerSessionId && (row.secondSince !== undefined || row.createdAt > now() - PAGE_ASKED_MS && (lookedFor.get(row.id) ?? 0) < row.createdAt + PAGE_QUIET_MS) && now() - row.createdAt >= FEE_WAIT.lookMs))) continue;
      waiting.add(row.id); oldestAsked = Math.min(oldestAsked, row.createdAt);
    }
    if (!waiting.size) return { recovered: 0 };
    if (unheard) askedUnheard = now();
    let found: Array<Record<string, unknown>> = [];
    for (let page = 0; page < 20; page++) {
      const items = await provider.list("subscriptions", page);
      for (const item of items) {
        const metadata = item.metadata && typeof item.metadata === "object" ? item.metadata as Record<string, unknown> : {};
        if (item.status === "active" && typeof item.subscription_id === "string" && typeof metadata.checkoutId === "string" && waiting.has(metadata.checkoutId)
          && !state.subscriptions.some(sub => sub.providerSubscriptionId === item.subscription_id && sub.status !== "pending") && !state.duplicates!.some(row => row.id === item.subscription_id)) found.push(item);
      }
      const oldest = Date.parse(String(items.at(-1)?.created_at ?? ""));
      if (items.length < SYNC_PAGE || Number.isFinite(oldest) && oldest < oldestAsked - 3_600_000) break;
    }
    // whoever the provider knows nothing of has been asked about; the rest stay on the list
    if (unheard) for (const id of waiting) if (!found.some(item => (item.metadata as Record<string, unknown>).checkoutId === id)) lookedFor.set(id, now());
    // each is one more read, and the provider turns a burst away: a few a pass, the ones not tried yet first
    if (timer) {
      const tried = (item: Record<string, unknown>) => triedAt.get(item.subscription_id as string) ?? 0;
      found = found.sort((a, b) => tried(a) - tried(b)).slice(0, RECOVER_PER_PASS);
      for (const item of found) triedAt.set(item.subscription_id as string, now());
    }
    let recovered = 0;
    for (const item of found) {
      const providerId = item.subscription_id as string, metadata = item.metadata as Record<string, unknown>;
      // a second plan beside the one this person has: its charge is read in place of the subscription and settled as its webhook would.
      // a free trial has none; one that can't be read or is not there is looked for half a day more, then the plan is cancelled so it can't
      // bill again, and one that can't be read is still looked for after that (settleOwed)
      const twice = state.checkouts.find(row => row.id === metadata.checkoutId)!, isSecond = () => duplicateEvent({ kind: "subscription", type: "active", subscriptionId: providerId, checkoutId: twice.id, accountId: twice.accountId } as Extract<BillingEvent, { kind: "subscription" }>, twice);
      if (isSecond()) {
        const nothing = twice.trialDays !== undefined && !twice.trialFee;
        if (twice.secondSince === undefined) { twice.secondSince = now(); store.commit(); }
        const charges = nothing ? [] : await secondCharges(providerId);
        if (!isSecond() || !charges?.length && !nothing && now() - twice.secondSince < SECOND_LOOK_MS) continue;
        const before = copy(state);
        try {
          if (charges?.length) for (const charge of charges) settleSecondCharge(twice, providerId, charge);
          else { const entry = settleDuplicate(twice, providerId, charges ? { unfound: !nothing } : { unread: true }); if (!charges) { entry.chargeOwed = true; triedAt.set(providerId, now()); } }
          store.commit();
        } catch (error) { Object.assign(state, before); throw error; }
        kickProviderCancels(); continue;
      }
      const seen = await provider.subscription(providerId);
      if (seen.status !== "active") continue;
      const customer = item.customer && typeof item.customer === "object" ? (item.customer as Record<string, unknown>).customer_id : null;
      const event: Extract<BillingEvent, { kind: "subscription" }> = { kind: "subscription", type: "active", subscriptionId: providerId, customerId: typeof customer === "string" ? customer : null,
        checkoutId: metadata.checkoutId as string, accountId: typeof metadata.accountId === "string" ? metadata.accountId : null, productId: seen.productId, addons: seen.addons,
        nextBillingAt: seen.nextBillingAt, cancelAtPeriodEnd: item.cancel_at_next_billing_date === true, status: seen.status };
      const before = copy(state);
      try { applySubscription(event, now()); ledgerOf(`recover:${providerId}`, now(), event, null); store.commit(); }
      catch (error) { Object.assign(state, before); notices = []; recorded = []; throw error; }
      sendNotices(); flushCloudActions(); kickProviderCancels();
      if (state.subscriptions.some(sub => sub.providerSubscriptionId === providerId && sub.status !== "ended" && sub.status !== "pending")) {
        recovered++; console.warn(`billing: WARN recovered provider subscription ${providerId} for checkout ${event.checkoutId}: its webhook never applied`);
      }
    }
    return { recovered };
  }
  void recoverUnapplied().catch(error => console.warn(`billing: recovering unapplied subscriptions failed (${(error as Error).message})`));
  try { expireLapsed(); } catch {}
  const sweepLapsed = setInterval(() => { try { expireLapsed(); } catch {} try { if (guard?.sweep()) store.commit(); } catch {} }, 10 * 60_000);
  sweepLapsed.unref();
  const sweepLocks = setInterval(() => { try { answerLocks(); } catch {} void settleFees().then(() => recoverUnapplied({ timer: true })).catch(error => console.warn(`billing: settling paid trials failed (${(error as Error).message})`)); }, 60_000);
  sweepLocks.unref();
  /** a failed charge's emails (the first, and for a paid plan 14 days in and 3 days before the data goes), and at the fix-by
   *  date the plan ends as a cancelled one does: cancelled at the provider, so it never charges for a cloud already gone */
  function dunning() {
    const trialsEnded = endCancelledTrials() + endLapsedClosedPlans();
    // a plan already set to end gets no reminders: it ends at its period end, as it would have
    const lapsed = (sub: StoredSubscription) => sub.cancelAtPeriodEnd ? (sub.currentPeriodEnd ?? 0) <= now() : !!sub.paymentProblem && now() >= sub.paymentProblem.fixBy;
    const due = state.subscriptions.filter(sub => sub.status === "payment_problem" && !closureFor(sub.accountId)
      && (lapsed(sub) || !sub.cancelAtPeriodEnd && !!sub.paymentProblem && dunningStep(sub.paymentProblem) !== null));
    if (!due.length) return { ended: trialsEnded, reminded: 0 };
    const before = copy(state);
    let ended = 0, reminded = 0;
    try {
      for (const sub of due) {
        const email = state.checkouts.find(row => row.id === sub.checkoutId)?.email ?? "";
        if (lapsed(sub)) {
          // on hold at the provider even when set to end there: only a cancel stops a card update from charging it
          if (heldAtProvider(sub)) queueProviderCancel(sub.providerSubscriptionId!, true);
          endSubscription(sub, email); sub.updatedAt = now(); sub.version++; ended++;
          record(draft({ key: `subscription.expired:${sub.providerSubscriptionId ?? sub.id}`, at: now(), type: "subscription.expired", via: "app", ...subFields(sub), status: "ended", reason: "payment_failed" }));
          continue;
        }
        const problem = sub.paymentProblem!, step = dunningStep(problem)!;
        problem.sent = [...new Set([...problem.sent, ...(step === "final" ? ["day_14" as const] : []), step])];
        notices.push(step === "first" ? failedNotice(sub) : { kind: "payment_reminder", step, accountId: sub.accountId, amountCents: sub.totalCents, currency: config.currency, description: planLabel(sub), cloudId: sub.cloudId, fixBy: problem.fixBy });
        reminded++;
      }
      store.commit();
    } catch (error) { Object.assign(state, before); notices = []; recorded = []; throw error; }
    sendNotices(); flushCloudActions(); kickProviderCancels();
    return { ended: ended + trialsEnded, reminded };
  }
  function failedNotice(sub: StoredSubscription): BillingNotice {
    return { kind: "payment_failed", accountId: sub.accountId, amountCents: sub.totalCents, currency: config.currency, description: planLabel(sub), cloudId: sub.cloudId,
      fixBy: sub.paymentProblem?.fixBy ?? null, trial: sub.paymentProblem?.trial === true };
  }
  function dunningStep(problem: PaymentProblem): DunningStep | null {
    if (!problem.sent.includes("first")) return "first";
    if (problem.trial) return null;
    const step = now() >= problem.fixBy - DUNNING.finalDaysBefore * day ? "final" : now() >= problem.since + DUNNING.reminderDay * day ? "day_14" : null;
    return step && !problem.sent.includes(step) ? step : null;
  }
  /** 7 days after the trial ended, and never less than 3 days after its email goes out */
  const trialDeletion = (trialEnd: number) => Math.max(trialEnd + TRIAL_DATA_DAYS * day, now() + 3 * day);
  /** a trial whose first charge failed: no payment of it ever went through */
  function unpaidTrial(sub: StoredSubscription) {
    return sub.trialEndsAt !== undefined && !state.invoices.some(row => row.checkoutId === sub.checkoutId && paidFor(row));
  }
  /** a payment problem from before the clock was stored: it started at its first failure on the ledger; a paid plan's data
   *  is kept 30 days from then, a trial's 7 days from its end but at least 3 days from now, so nobody loses data
   *  without a warning; the first email of the new story goes out once (the sweep sends it) */
  function healPaymentProblems() {
    const missing = state.subscriptions.filter(sub => sub.status === "payment_problem" && !sub.paymentProblem && !neverPaid(sub) && !sub.cancelAtPeriodEnd);
    for (const sub of missing) {
      const rows = state.ledger!.filter(row => row.subscriptionId === sub.id);
      const recovered = Math.max(0, ...rows.filter(row => row.type === "subscription.recovered").map(row => row.at));
      const failures = rows.filter(row => (row.type === "subscription.on_hold" || row.type === "subscription.failed") && row.at >= recovered).map(row => row.at);
      const since = failures.length ? Math.min(...failures) : sub.currentPeriodEnd ?? sub.updatedAt;
      sub.paymentProblem = unpaidTrial(sub)
        ? { since, fixBy: trialDeletion(sub.trialEndsAt ?? since), sent: [], trial: true }
        : { since, fixBy: since + config.graceDays * day, sent: [] };
    }
    if (missing.length) store.commit();
  }
  try { healPaymentProblems(); } catch (error) { console.warn(`billing: storing payment problems' fix-by dates failed (${(error as Error).message})`); }
  // the first sweep waits for the service's owner to finish wiring its notices
  /** charges a failed renewal again on PAYMENT_RETRY_DAYS while its plan waits for a fix; a charge that goes through
   *  arrives as the provider's subscription.active, the same as a fixed card */
  let retrying = false;
  const retryMode: PaymentRetryMode = options.retry ?? "off";
  async function retryPayments() {
    if (!provider.retryPayment || retrying || retryMode === "off") return { sent: 0 };
    retrying = true; let sent = 0;
    try {
      const due = state.subscriptions.filter(sub => retryDue(sub) !== null);
      for (const sub of due) {
        const problem = sub.paymentProblem!, attempt = problem.retries ?? 0;
        const failed = state.invoices.filter(row => row.subscriptionId === sub.id && row.status === "failed" && row.createdAt >= problem.since - 3_600_000).sort((a, b) => b.createdAt - a.createdAt)[0];
        if (!failed) continue;
        let answer: Awaited<ReturnType<NonNullable<BillingProvider["retryPayment"]>>>;
        try { answer = await provider.retryPayment(failed.providerPaymentId); }
        catch (error) { console.warn(`billing: retrying the failed charge of subscription ${sub.id} failed (${(error as Error).message})`); continue; }
        const live = state.subscriptions.find(row => row.id === sub.id);
        if (answer === "later" || !live?.paymentProblem || live.status !== "payment_problem" || live.paymentProblem.since !== problem.since) continue;
        live.paymentProblem.retries = answer === "sent" ? Math.max(attempt + 1, live.paymentProblem.retries ?? 0) : PAYMENT_RETRY_DAYS.length;
        if (answer === "sent") live.paymentProblem.retriedAt = now();
        live.updatedAt = now(); store.commit();
        if (answer === "sent") { sent++; console.log(`billing: charged subscription ${sub.id} again after its failed payment (retry ${attempt + 1} of ${PAYMENT_RETRY_DAYS.length})`); }
        else console.log(`billing: no more retries for subscription ${sub.id}: ${answer === "automatic" ? "the provider retries it" : "the provider can't retry it"}`);
      }
    } finally { retrying = false; }
    return { sent };
  }
  function retryDue(sub: StoredSubscription) {
    const problem = sub.paymentProblem, attempt = problem?.retries ?? 0;
    if (sub.status !== "payment_problem" || !problem || sub.trialHold || sub.cancelAtPeriodEnd || !sub.providerSubscriptionId || closureFor(sub.accountId)) return null;
    if (retryMode === "off" || retryMode === "paid" && (problem.trial || unpaidTrial(sub))) return null;
    if (attempt >= PAYMENT_RETRY_DAYS.length || now() >= problem.fixBy || now() < problem.since + PAYMENT_RETRY_DAYS[attempt] * day) return null;
    // retries stay spaced from the last one sent, even when several are past due
    if (attempt > 0 && problem.retriedAt !== undefined && now() < problem.retriedAt + (PAYMENT_RETRY_DAYS[attempt] - PAYMENT_RETRY_DAYS[attempt - 1]) * day) return null;
    return attempt;
  }
  const sweep = () => {
    try { dunning(); } catch (error) { console.warn(`billing: the payment reminders failed (${(error as Error).message})`); }
    try { winbacks(); } catch (error) { console.warn(`billing: the winback emails failed (${(error as Error).message})`); }
    void retryPayments().catch(error => console.warn(`billing: the payment retries failed (${(error as Error).message})`));
  };
  setTimeout(sweep, 1000).unref();
  const sweepDunning = setInterval(sweep, 10 * 60_000);
  sweepDunning.unref();
  /** `all`: an operator's grant replaces an open checkout the person never paid */
  function expireCheckouts(accountId: string, all = false) {
    for (const checkout of state.checkouts) if (checkout.accountId === accountId && checkout.status === "open" && (all || checkout.openUntil <= now())) {
      checkout.status = "expired"; if (checkout.cloudId) clouds.abandon(checkout.cloudId);
    }
  }
  /** the pages a new one stands in for are closed at the provider, where they would stay payable for a day. true when one of them was
   *  just paid: its plan is on its way, and no second page may open */
  async function closePages(entry: StoredCheckout): Promise<boolean> {
    if (!provider.expireCheckout) return false;
    const answers = await Promise.all((entry.replaces ?? []).map(async id => {
      const row = state.checkouts.find(checkout => checkout.id === id)!;
      if (row.pageClosed) return "closed";
      try { const answer = await provider.expireCheckout!(row.providerSessionId!); if (answer === "closed") row.pageClosed = true;
        // paid, and nothing of it was heard here: its start is asked for now
        else void recoverUnapplied({ only: id }).catch(error => console.warn(`billing: recovering the paid checkout ${id} failed (${(error as Error).message})`));
        return answer; }
      // still payable then: a second payment is caught when it lands (rivalOf)
      catch (error) { console.warn(`billing: closing the replaced page of checkout ${id} failed (${(error as Error).message})`); return "closed"; }
    }));
    return answers.includes("paid");
  }
  async function checkout(account: AccountRef, item: CheckoutItem, input: { source?: unknown; returnPath?: string; operator?: OperatorGrant; from?: Pick<TrialStart, "web" | "declined"> } = {}): Promise<CheckoutAnswer> {
    if (closureFor(account.id)) fail(409, "billing_active");
    if (!item || typeof item !== "object" || item.kind !== "cart") fail(400, "invalid_request");
    const url = returnUrl(input.returnPath);
    const looking = guard && !input.operator && firstTrial(account) !== null ? guard.ready(account, { web: input.from?.web === true, declined: false, app: false }) : undefined;
    if (looking) await looking;
    const source = input.operator?.source ?? checkoutSource(input.source);
    // a caller that does not say is taken for an app: only a browser's own checkout is ever judged by what analytics saw
    const start: TrialStart = { web: input.from?.web === true, declined: input.from?.declined === true, app: source?.startsWith("app_") === true };
    expireCheckouts(account.id, input.operator !== undefined);
    const cart = parsed(item.cart);
    const amount = (priced: number) => input.operator?.amountCents ?? priced;
    const open = state.checkouts.find(checkout => checkout.accountId === account.id && checkout.kind === "cart" && checkout.status === "open" && checkout.openUntil > now());
    // the same plan again within a minute, from any surface (a double click, a click that seemed to do nothing, a
    // retry loop) gets the page just made, never another provider session
    const name = typeof item.name === "string" ? item.name.trim() : item.name, cloudOf = open?.cloudId ? clouds.get(open.cloudId) : null;
    const reused = input.operator ? null : open && open.url && open.createdAt > now() - CHECKOUT_REUSE_MS && open.cart && sameCart(open.cart, cart)
      && (!open.cloudId || ((name === undefined || cloudOf?.name === name) && (item.color === undefined || cloudOf?.color === item.color))) ? open : null;
    const started = (within: number) => state.checkouts.filter(checkout => checkout.accountId === account.id && checkout.createdAt > now() - within).length;
    if (!reused && (started(3_600_000) >= config.checkoutsPerHour || started(CHECKOUT_BURST.windowMs) >= CHECKOUT_BURST.count)) fail(429, "rate_limited");
    if (queues.has(account.id) || state.subscriptions.some(sub => sub.accountId === account.id && sub.pendingChange)) fail(409, "change_in_progress");
    purchasable(cart); licenseAvailable(account.id, cart);
    // a request still waiting on the provider holds its place; one that already has a page is replaced below
    if (state.checkouts.some(checkout => checkout.accountId === account.id && checkout.status === "open" && checkout.openUntil > now() && !checkout.url)) throw new BillingError(409, "checkout_open", null);
    if (duplicateOf(account.id, cart)) fail(409, "already_subscribed");
    if (((item.name !== undefined && (typeof item.name !== "string" || !item.name.trim() || item.name.trim().length > 100)) || (item.color !== undefined && !CLOUD_SWATCHES.includes(item.color)))) fail(400, "invalid_request");
    if (reused) return { v: 1, checkoutId: reused.id, checkoutUrl: reused.url!, cloudId: reused.cloudId, revives: reused.revive === true };
    const first = input.operator ? null : firstTrial(account, cart), terms = input.operator ? null : trialTerms(account, cart, start), trial = terms?.days ?? null;
    const paid = terms?.kind === "paid" ? { cents: config.trialPaid!.cents, productId: trialProduct(cart, config)! } : null, lines = providerCart(cart);
    if (paid) lines[0].productId = paid.productId;
    if (first !== null && guard) {
      const size = trialSize(cart), allowed = guard.allowed(account, start);
      guard.noted(account, size, start); store.commit();
      // nobody is taken to a page that charges today after a button that said free: said once, then the next click buys it
      if (trial === null && !guard.told(account.id, size)) {
        guard.shown(account.id, allowed.small ? ["large"] : ["small", "large"]);
        fail(409, allowed.small ? "trial_smaller" : "trial_unavailable");
      }
    }
    // the charge today and the one after are said before a page that takes them opens: by the button itself, or by this answer
    if (paid && item.trialPaid !== true && !termsSaid(account, cart)) sayTerms(account, cart, terms!.days);
    // the button said the trial's charge and it is not what this page would take: nothing opens, whatever was said before
    if (!paid && item.trialPaid !== undefined && !input.operator) {
      const error = new BillingError(409, "trial_unavailable"), priced = quote(cart, config);
      error.said = otherTermsWords(bundleName(priced.bundle), priced.totalCents, cart.interval, trial === null ? null : { days: trial, at: now() + trial * day }, state.subscriptions.some(sub => sub.accountId === account.id && ["active", "payment_problem"].includes(sub.status) && !sub.trialHold));
      throw error;
    }
    // past its first minute an unpaid checkout is never handed out again: a dodo page someone already tried to pay on sends them straight back
    // (status=pending) until it lapses. each try gets a fresh page; a late payment on the old one still lands, and a
    // second plan of the same cart is cancelled and refunded (settleDuplicate)
    if (open) expireCheckouts(account.id, true);
    const revive = revivableCloud(account.id, cart);
    if (cart.desktop.kind !== "none" && !revive) cap(account.id);
    const cloud = revive ?? (cart.desktop.kind !== "none" ? clouds.order({ ...desktopPlan(cart), ...teamOf(cart, account.id, account.email), accountId: account.id, name: item.name?.trim() ?? "My Cloud", color: item.color ?? null, region: cart.desktop.region! }) : null);
    const entry: StoredCheckout = { id: id("chk"), accountId: account.id, email: emailOf(account.email), kind: "cart", cart,
      cloudId: cloud?.id ?? null, ...(revive ? { revive: true } : {}), providerSessionId: null, url: null, status: "open", source, ...(paid ? { trialFee: paid } : {}), ...(trial ? { trialDays: trial, ...(!paid && guard && !guard.allowed(account, start).large ? { trialSmall: true as const } : {}) } : {}), createdAt: now(), openUntil: now() + config.checkoutOpenMinutes * 60_000,
      subscriptionId: null, amountCents: amount(quote(cart, config).totalCents), lines: quote(cart, config).lines };
    const replaces = input.operator ? [] : state.checkouts.filter(row => row.accountId === account.id && row.kind === "cart" && row.providerSessionId && !row.subscriptionId && !row.providerSubscriptionId && !!(paid || row.trialFee) && row.createdAt > now() - PAGE_LIVES_MS
      // a second payment already settled keeps answering "paid" for its page, and nothing of it is on its way
      && !state.duplicates!.some(entry => entry.checkoutId === row.id)).map(row => row.id);
    if (replaces.length) entry.replaces = replaces;
    state.checkouts.push(entry); const owner = customer(account.id, account.email);
    if (!input.operator) record(draft({ key: `checkout.started:${entry.id}`, at: entry.createdAt, type: "checkout.started", via: "app", accountId: account.id, providerRef: entry.id,
      amountCents: entry.amountCents, currency: config.currency, plan: quote(cart, config).bundle ?? "custom", interval: cart.interval, reason: source }));
    store.commit(); sendNotices();
    if (await closePages(entry)) {
      entry.status = "expired"; store.commit(); if (entry.cloudId && !entry.revive) clouds.abandon(entry.cloudId);
      throw new BillingError(409, "checkout_open", null);
    }
    try {
      const session = await provider.createCheckout({ checkoutId: entry.id, accountId: account.id, email: entry.email, customerId: owner.providerCustomerId, cart: lines, returnUrl: url, ...(trial ? { trialDays: trial } : {}), ...(paid ? { trialCents: paid.cents } : {}),
        billing: { interval: cart.interval, amountCents: entry.amountCents, currency: config.currency } });
      entry.providerSessionId = session.sessionId;
      if (closureFor(account.id)) { entry.status = "expired"; entry.url = null; store.commit(); fail(409, "billing_active"); }
      entry.url = session.url; store.commit();
      return { v: 1, checkoutId: entry.id, checkoutUrl: session.url, cloudId: entry.cloudId, revives: entry.revive === true };
    } catch (error) {
      if (error instanceof BillingProviderError) console.warn(`billing: WARN checkout ${entry.id} didn't open: the provider said ${error.code}`);
      entry.status = "expired"; store.commit(); if (entry.cloudId && !entry.revive) clouds.abandon(entry.cloudId); fail(503, "unavailable");
    }
  }
  /** its cloud still runs: paid to a date ahead, or active past it because the renewal's event is late or nothing sends one.
   *  the managed backend keeps such a cloud up (retention.ts entitlementOf), so no app may call it stopped or free */
  function runsOn(sub: StoredSubscription): boolean {
    if (sub.currentPeriodEnd === null || sub.trialHold) return false;
    if (sub.currentPeriodEnd > now()) return true;
    const cloud = sub.cloudId === null ? null : clouds.get(sub.cloudId);
    return sub.status === "active" && !sub.cancelAtPeriodEnd && sub.providerEndedAt === undefined && !cloud?.ended && !(cloud?.endsAt !== undefined && cloud.endsAt <= now());
  }
  /** the date an app is told: apps refuse an active plan whose date has passed, so an overdue one is told a day ahead */
  const paidTo = (sub: StoredSubscription) => sub.currentPeriodEnd! > now() ? sub.currentPeriodEnd! : now() + day;
  function licenseCheck(account: AccountRef): LicenseCheck {
    const email = emailOf(account.email); let changed = false;
    for (const license of state.licenses) for (const member of license.members) if (member.email === email && member.accountId === null) { member.accountId = account.id; changed = true; }
    if (changed) store.commit();
    const license = state.licenses.find(license => license.members.some(member => member.accountId === account.id) &&
      (["active", "grace"].includes(license.status) && license.validUntil !== null && now() < license.validUntil));
    const until = config.freeWorkUntil !== null && now() < config.freeWorkUntil ? config.freeWorkUntil : null;
    return { v: 1, work: license ? "licensed" : until !== null ? "free_until" : "unlicensed",
      license: license ? { id: license.id, kind: license.kind, status: license.status, validUntil: license.validUntil, role: license.ownerAccountId === account.id ? "owner" : "member" } : null,
      freeWorkUntil: until, checkedAt: now() };
  }
  function licenses(accountId: string) {
    const email = state.customers.find(customer => customer.accountId === accountId)?.email;
    return copy(state.licenses.filter(license => license.ownerAccountId === accountId || license.members.some(member => member.accountId === accountId || member.accountId === null && email !== undefined && member.email === email)));
  }
  function addMember(account: AccountRef, licenseId: string, input: string): LicenseView {
    const license = ownedLicense(account, licenseId);
    if (typeof input !== "string" || input.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim())) fail(400, "invalid_request");
    const email = emailOf(input); if (license.members.some(member => member.email === email)) return copy(license);
    if (license.members.length >= license.seats) fail(409, "seats_full");
    license.members.push({ email, accountId: null, role: "member", addedAt: now() }); store.commit(); return copy(license);
  }
  function removeMember(account: AccountRef, licenseId: string, input: string): LicenseView {
    const license = ownedLicense(account, licenseId); if (typeof input !== "string") fail(400, "invalid_request");
    const email = emailOf(input); if (license.members.some(member => member.email === email && member.role === "owner")) fail(403, "forbidden");
    license.members = license.members.filter(member => member.email !== email); store.commit(); return copy(license);
  }
  function saveFeedback(account: AccountRef, cloudId: string | null, subscriptionId: string | null, survey: CancelSurvey) {
    const entry = { id: id("fb"), accountId: account.id, cloudId, subscriptionId, ...survey, at: now() }; state.feedback.push(entry); store.commit();
  }
  async function serialized<T>(subscriptionId: string, fn: () => Promise<T>): Promise<T> {
    const previous = queues.get(subscriptionId) ?? Promise.resolve();
    const current = previous.catch(() => {}).then(fn); queues.set(subscriptionId, current);
    try { return await current; } finally { if (queues.get(subscriptionId) === current) queues.delete(subscriptionId); }
  }
  async function setCancel(account: AccountRef, subscriptionId: string, cancel: boolean, survey?: CancelSurvey) {
    return serialized(account.id, async () => {
      let sub = editable(account.id, subscriptionId);
      if (sub.trialResumed?.pending) {
        // cancelled by its owner before the provider renews it again: it stays off. a keep waits for the renewal's own turn
        if (cancel) { delete sub.trialResumed.pending; store.commit(); }
        else { await drainProviderCancels(); sub = editable(account.id, subscriptionId); }
      }
      if (!cancel && (sub.status !== "active" || sub.currentPeriodEnd === null || sub.currentPeriodEnd <= now() || sub.providerEndedAt !== undefined)) fail(409, "not_subscribed");
      const cancelledBefore = sub.cancelAtPeriodEnd;
      const answer = survey === undefined ? undefined : surveyOf(survey);
      if (answer) saveFeedback(account, sub.cloudId, sub.id, cancel ? { ...answer, outcome: "cancelled" } : answer);
      if (heldAtProvider(sub)) await provider.cancelAtPeriodEnd(sub.providerSubscriptionId!, cancel);
      sub = owned(account.id, subscriptionId);
      if (sub.status === "ended" || !cancel && (sub.status !== "active" || sub.currentPeriodEnd === null || sub.currentPeriodEnd <= now())) fail(409, "not_subscribed");
      const before = copy(state);
      const wasCancelled = sub.cancelAtPeriodEnd;
      try {
        sub.cancelAtPeriodEnd = cancel; sub.updatedAt = now(); sub.version++;
        if (sub.cloudId) {
          if (cancel && sub.currentPeriodEnd !== null) cloudAction({ kind: "schedule", cloudId: sub.cloudId, at: sub.currentPeriodEnd + config.graceDays * day });
          else if (!cancel) cloudAction({ kind: "keep", cloudId: sub.cloudId });
        }
        store.commit();
      } catch (error) { Object.assign(state, before); throw error; }
      if (cancel && !cancelledBefore && answer) saveRetention(account, sub.id, { reason: answer.answer, step: "confirm", outcome: "cancelled" });
      else if (cancel && !cancelledBefore) closeSurvey(account, sub);
      if (cancel && !wasCancelled && sub.status === "active") { notices.push(cancelledNotice(sub)); queueWinback(sub); store.commit(); sendNotices(); }
      flushCloudActions(); return view(sub);
    });
  }
  /** the desktop sends its survey (POST feedback) before its cancel, which carries none: the survey it sent for this plan a
   *  moment ago is the one this cancel ends, so it counts as a cancel with its reason, as the dashboard's does */
  function closeSurvey(account: AccountRef, sub: StoredSubscription) {
    const since = now() - SURVEY_MATCH_MS;
    const survey = state.feedback.filter(row => row.accountId === account.id && row.subscriptionId === sub.id && row.outcome === undefined && row.at >= since).at(-1);
    if (!survey) return;
    survey.outcome = "cancelled"; store.commit();
    const logged = state.retention!.some(row => row.subscriptionId === sub.id && row.step === "confirm" && row.outcome === "cancelled" && row.at >= since);
    if (!logged) saveRetention(account, sub.id, { reason: survey.answer, step: "confirm", outcome: "cancelled" });
  }
  /** a person turned renewal off: one winback, due WINBACK.afterDays from now. a plan that was resumed and is cancelled again
   *  before its email went starts the wait over; one already sent is never sent again */
  function queueWinback(sub: StoredSubscription) {
    const row = state.winbacks!.find(item => item.subscriptionId === sub.id);
    if (!row) { state.winbacks!.push({ id: id("wb"), accountId: sub.accountId, subscriptionId: sub.id, cancelledAt: now(), sentAt: null, skipped: null }); return; }
    if (row.sentAt === null) { row.cancelledAt = now(); row.skipped = null; }
  }
  /** why a due winback is let go instead of sent: the plan renews again, another plan started since, the account is
   *  closing, its cloud is gone, or the sweep reached it too late */
  function winbackSkip(row: StoredWinback): StoredWinback["skipped"] {
    const sub = state.subscriptions.find(item => item.id === row.subscriptionId);
    if (!sub || closureFor(row.accountId)) return "closed";
    if (now() >= row.cancelledAt + WINBACK.lateDays * day) return "late";
    if (!sub.cancelAtPeriodEnd && sub.status !== "ended") return "resumed";
    if (state.subscriptions.some(item => item.accountId === row.accountId && item.id !== sub.id && item.createdAt > row.cancelledAt && item.status !== "pending" && item.status !== "ended")) return "new_plan";
    const cloud = sub.cloudId ? clouds.get(sub.cloudId) : null;
    if (sub.cloudId && (!cloud || cloud.status === "destroyed" || cloud.status === "destroying")) return "gone";
    return null;
  }
  /** the winbacks that are due: each one stored as sent (or let go) before its email goes, so a restart, a second sweep or
   *  a webhook retry never sends it twice */
  function winbacks() {
    const due = state.winbacks!.filter(row => row.sentAt === null && row.skipped === null && now() >= row.cancelledAt + WINBACK.afterDays * day);
    if (!due.length) return { sent: 0, skipped: 0 };
    const before = copy(state);
    let sent = 0, skipped = 0;
    try {
      for (const row of due) {
        const reason = winbackSkip(row);
        if (reason) { row.skipped = reason; skipped++; continue; }
        const sub = state.subscriptions.find(item => item.id === row.subscriptionId)!;
        row.sentAt = now(); sent++;
        notices.push({ kind: "winback", accountId: sub.accountId, description: planLabel(sub), cloudId: sub.cloudId, endsAt: sub.currentPeriodEnd, graceDays: config.graceDays });
      }
      store.commit();
    } catch (error) { Object.assign(state, before); notices = []; recorded = []; throw error; }
    sendNotices();
    return { sent, skipped };
  }
  function saveRetention(account: AccountRef, subscriptionId: string, input: RetentionInput) {
    const entry = { id: id("rt"), accountId: account.id, subscriptionId, reason: input.reason, step: input.step, outcome: input.outcome, at: now() };
    state.retention!.push(entry); store.commit();
    try { options.onRetention?.({ accountId: account.id, reason: input.reason, step: input.step, outcome: input.outcome }); } catch { console.warn("billing: a retention listener failed"); }
  }
  function retentionStep(account: AccountRef, subscriptionId: string, input: unknown) {
    const sub = owned(account.id, subscriptionId), value = input as Record<string, unknown> | null;
    if (!value || typeof value !== "object" || !CANCEL_ANSWERS.includes(value.reason as CancelAnswer) || !RETENTION_STEPS.includes(value.step as RetentionInput["step"])
      || !RETENTION_OUTCOMES.includes(value.outcome as RetentionInput["outcome"]) || (value.offer !== undefined && !RETENTION_OFFERS.includes(value.offer as NonNullable<RetentionInput["offer"]>))
      || (value.note !== undefined && (typeof value.note !== "string" || value.note.trim().length > 2000))) fail(400, "invalid_request");
    const entry = { reason: value.reason as CancelAnswer, step: value.step as RetentionInput["step"], outcome: value.outcome as RetentionInput["outcome"] };
    saveRetention(account, sub.id, entry);
    const note = typeof value.note === "string" ? value.note.trim() : "";
    if (entry.outcome !== "shown") saveFeedback(account, sub.cloudId, sub.id, { answer: entry.reason, ...(note ? { improve: note } : {}), ...(value.offer ? { offer: value.offer as NonNullable<RetentionInput["offer"]> } : {}), outcome: entry.outcome });
    return { ok: true as const };
  }
  /** a cancel flow step from an app, for the plan of a cloud the account owns */
  function cloudRetentionStep(account: AccountRef, cloudId: string, input: unknown) {
    if (!clouds.owned(account.id, cloudId)) fail(404, "not_found");
    const subs = state.subscriptions.filter(sub => sub.accountId === account.id && sub.cloudId === cloudId);
    const sub = subs.filter(item => item.status !== "ended" && item.status !== "pending").at(-1) ?? subs.at(-1);
    if (!sub) fail(409, "not_subscribed");
    return retentionStep(account, sub.id, input);
  }
  const discountable = (sub: StoredSubscription) => sub.status === "active" && !sub.cancelAtPeriodEnd && !sub.pendingChange && !sub.scheduledChange && sub.cart.interval === "month" && sub.totalCents > 0
    && !!sub.providerSubscriptionId && !sub.review && sub.source !== "admin_comp" && sub.source !== "ops_grant" && sub.currentPeriodEnd !== null && sub.currentPeriodEnd > now();
  function retentionView(accountId: string): RetentionView {
    const taken = state.retentionDiscounts!.find(entry => entry.accountId === accountId);
    if (taken) return { offer: null, applied: { percent: taken.percent, cycles: taken.cycles, at: taken.at } };
    const live = state.subscriptions.some(sub => sub.accountId === accountId && discountable(sub));
    return { offer: live ? { ...RETENTION_DISCOUNT } : null, applied: null };
  }
  async function retentionDiscount(account: AccountRef, subscriptionId: string, reason: unknown) {
    if (!CANCEL_ANSWERS.includes(reason as CancelAnswer)) fail(400, "invalid_request");
    return serialized(account.id, async () => {
      if (state.retentionDiscounts!.some(entry => entry.accountId === account.id)) fail(409, "discount_used");
      let sub = editable(account.id, subscriptionId);
      if (!discountable(sub)) fail(409, "discount_unavailable");
      const line = providerCart(sub.cart)[0];
      const { code } = await provider.applyDiscount({ subscriptionId: sub.providerSubscriptionId!, productId: line.productId, addons: line.addons, ...RETENTION_DISCOUNT, accountId: account.id });
      sub = owned(account.id, subscriptionId);
      state.retentionDiscounts!.push({ id: id("disc"), accountId: account.id, subscriptionId: sub.id, code, ...RETENTION_DISCOUNT, at: now() });
      store.commit();
      saveRetention(account, sub.id, { reason: reason as CancelAnswer, step: "help", outcome: "discount" });
      saveFeedback(account, sub.cloudId, sub.id, { answer: reason as CancelAnswer, offer: "discount", outcome: "discount" });
      return { subscription: view(sub), retention: retentionView(account.id) };
    });
  }
  function feedback(account: AccountRef, input: { cloudId?: string | null; survey: CancelSurvey }) {
    if (!input || typeof input !== "object") fail(400, "invalid_request");
    const cloudId = input.cloudId ?? null;
    if (cloudId !== null && typeof cloudId !== "string") fail(400, "invalid_request");
    if (cloudId && !clouds.owned(account.id, cloudId)) fail(404, "not_found");
    const sub = cloudId ? state.subscriptions.find(sub => sub.accountId === account.id && sub.cloudId === cloudId) : null;
    saveFeedback(account, cloudId, sub?.id ?? null, surveyOf(input.survey));
  }
  /** a plan switch keeps the cloud where it is: a region is never part of it */
  function sameRegion(sub: StoredSubscription, cart: Cart): Cart {
    return cart.desktop.kind !== "none" && sub.cart.desktop.kind !== "none" && cart.desktop.region !== sub.cart.desktop.region ? { ...cart, desktop: { ...cart.desktop, region: sub.cart.desktop.region } } : cart;
  }
  const trialing = (sub: StoredSubscription) => sub.trialEndsAt !== undefined && now() < sub.trialEndsAt;
  function changeAllowed(account: AccountRef, sub: StoredSubscription, cart: Cart) {
    if (sub.status !== "active" || sub.currentPeriodEnd === null || sub.currentPeriodEnd <= now() || sub.providerEndedAt !== undefined) fail(409, "not_subscribed");
    if (state.subscriptions.some(other => other.accountId === account.id && other.pendingChange)) fail(409, "change_in_progress");
    purchasable(cart); licenseAvailable(account.id, cart, sub.id);
    if (cart.license.kind !== "none" && sub.cart.license.kind === "none") {
      const open = state.checkouts.find(checkout => checkout.accountId === account.id && checkout.status === "open" && checkout.openUntil > now() && checkout.cart && checkout.cart.license.kind !== "none");
      if (open) throw new BillingError(409, "checkout_open", open.url);
    }
    if (sameCart(sub.cart, cart) || sub.scheduledChange && sameCart(sub.scheduledChange.cart, cart)) fail(409, "already_on_plan");
    if (cart.desktop.kind !== "none" && sub.cart.desktop.kind === "none") cap(account.id);
    const license = state.licenses.find(license => license.id === sub.licenseId);
    if (license && cart.license.kind !== "none" && license.members.length > quote(cart, config).members) fail(409, "seats_full");
  }
  /** a change sent to the provider whose webhook has not come: read back from the provider, applied once it shows there,
   *  dropped once it is clearly not coming */
  async function settlePending(accountId: string) {
    for (const sub of state.subscriptions.filter(row => row.accountId === accountId && row.pendingChange && row.providerSubscriptionId)) {
      const pending = sub.pendingChange!;
      const seen = await provider.subscription(sub.providerSubscriptionId!);
      const current = owned(accountId, sub.id);
      if (current.pendingChange !== pending) continue;
      const shows = seen.productId === pending.products.productId && JSON.stringify(sortAddons(seen.addons)) === JSON.stringify(sortAddons(pending.products.addons));
      if (shows) settleChange(current, pending, seen.nextBillingAt);
      else if ((pending.at ?? 0) <= now() - PENDING_CHANGE_TTL_MS) { delete current.pendingChange; current.updatedAt = now(); current.version++; store.commit(); }
    }
  }
  const sortAddons = (items: Array<{ addonId: string; quantity: number }>) => [...items].sort((a, b) => a.addonId.localeCompare(b.addonId));
  function settleChange(sub: StoredSubscription, change: PendingChange, nextBillingAt: number | null) {
    const before = copy(state), email = state.checkouts.find(checkout => checkout.id === sub.checkoutId)?.email ?? state.customers.find(row => row.accountId === sub.accountId)?.email ?? "";
    try { applyChange(sub, change, email, nextBillingAt); store.commit(); }
    catch (error) { Object.assign(state, before); recorded = []; throw error; }
    sendNotices(); flushCloudActions();
  }
  /** one interval after `at`, on the same day of the month where it has one */
  function oneInterval(at: number, interval: Cart["interval"]) {
    const date = new Date(at), dayOfMonth = date.getUTCDate(); date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() + (interval === "year" ? 12 : 1));
    date.setUTCDate(Math.min(dayOfMonth, new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate())); return date.getTime();
  }
  /** what a change does, priced by the provider: the charge now is the provider's own, tax included */
  async function planChange(sub: StoredSubscription, cart: Cart) {
    if (sub.scheduledChange && sameCart(sub.cart, cart)) return { timing: "undo" as const, mode: null, priced: quote(cart, config), lines: null, chargeCents: 0, taxCents: 0 };
    // a trial kept to the small size: the largest one is paid from the day it starts, as a plan no trial covers is
    const outgrows = trialing(sub) && sub.trialSmall === true && cart.desktop.kind !== "shared_s";
    const { timing, mode } = outgrows ? { timing: "now" as const, mode: "end_trial" as const } : changeTiming(sub.cart, cart, trialing(sub), config);
    const priced = quote(cart, config), lines = providerCart(cart);
    const charge = timing === "now" ? await provider.previewChange({ subscriptionId: sub.providerSubscriptionId!, productId: lines[0].productId, addons: lines[0].addons, mode, billing: { interval: cart.interval, amountCents: priced.totalCents, currency: config.currency } })
      : { chargeCents: 0, taxCents: 0 };
    return { timing, mode, priced, lines, chargeCents: charge.chargeCents, taxCents: charge.taxCents };
  }
  /** `operator`: asked for by an admin, so the confirmation the customer has open on their own page stays good */
  async function previewChange(account: AccountRef, subscriptionId: string, input: unknown, { operator = false }: { operator?: boolean } = {}): Promise<ChangePreview> {
    let sub = editable(account.id, subscriptionId);
    const cart = sameRegion(sub, parsed(input));
    await settlePending(account.id);
    sub = editable(account.id, subscriptionId);
    if (!(sub.scheduledChange && sameCart(sub.cart, cart))) changeAllowed(account, sub, cart);
    else if (sub.status !== "active") fail(409, "not_subscribed");
    const plan = await planChange(sub, cart);
    sub = editable(account.id, subscriptionId);
    const expiresAt = now() + 600_000, confirmation = random(32), periodEnd = sub.currentPeriodEnd!;
    for (const [token, preview] of confirmations) if (preview.expiresAt <= now() || !operator && preview.accountId === account.id && preview.subscriptionId === sub.id) confirmations.delete(token);
    confirmations.set(confirmation, { accountId: account.id, subscriptionId, cart, total: plan.priced.totalCents, expiresAt, version: sub.version, timing: plan.timing, chargeCents: plan.chargeCents });
    const nextChargeAt = plan.mode === "new_cycle" || plan.mode === "end_trial" ? oneInterval(now(), cart.interval) : periodEnd;
    return { v: 1, quote: plan.priced, timing: plan.timing, chargeNowCents: plan.chargeCents, taxCents: plan.taxCents, ...(plan.timing === "trial" && sub.trialFeeCents !== undefined ? { trialPaid: true as const } : {}), ...(plan.mode === "end_trial" ? { endsTrial: true as const } : {}), effectiveAt: plan.timing === "scheduled" ? periodEnd : now(),
      nextChargeCents: plan.priced.totalCents, nextChargeAt, confirmation, expiresAt };
  }
  async function change(account: AccountRef, subscriptionId: string, confirmation: string): Promise<{ subscription: SubscriptionView; paymentUrl?: string }> {
    return serialized(account.id, async () => {
      let sub = editable(account.id, subscriptionId);
      const preview = confirmations.get(confirmation);
      if (!preview || preview.accountId !== account.id || preview.subscriptionId !== subscriptionId) fail(409, "confirmation_required");
      confirmations.delete(confirmation);
      if (preview.expiresAt <= now() || preview.version !== sub.version) fail(409, "confirmation_required");
      const cart = preview.cart;
      if (quote(cart, config).totalCents !== preview.total) fail(409, "price_changed");
      if (preview.timing === "undo") {
        if (!sub.scheduledChange || !sameCart(sub.cart, cart)) fail(409, "confirmation_required");
        await provider.cancelScheduledChange(sub.providerSubscriptionId!);
        sub = owned(account.id, subscriptionId);
        delete sub.scheduledChange; sub.updatedAt = now(); sub.version++; store.commit();
        return { subscription: view(sub) };
      }
      changeAllowed(account, sub, cart);
      // the plan as it is now: a trial that ended or a price that moved since the preview asks again
      const plan = await planChange(sub, cart);
      sub = editable(account.id, subscriptionId);
      if (plan.timing !== preview.timing) fail(409, "confirmation_required");
      if (plan.chargeCents > preview.chargeCents) fail(409, "price_changed");
      const lines = plan.lines!, mode = plan.mode as ChangeMode;
      const pending: PendingChange = { cart: copy(cart), totalCents: plan.priced.totalCents, lines: plan.priced.lines, products: copy(lines[0]), at: now(),
        cloudId: cart.desktop.kind !== "none" && sub.cart.desktop.kind === "none" ? `c${randomBytes(12).toString("hex")}` : sub.cloudId,
        ...(mode === "new_cycle" || mode === "end_trial" ? { newCycle: true } : {}), ...(mode === "end_trial" ? { endsTrial: true } : {}), resizeNow: true };
      const scheduled = plan.timing === "scheduled";
      if (!scheduled) { sub.pendingChange = pending; try { store.commit(); } catch (error) { delete sub.pendingChange; throw error; } }
      let answer: { paymentUrl: string | null };
      try {
        answer = await provider.changePlan({ subscriptionId: sub.providerSubscriptionId!, productId: lines[0].productId, addons: lines[0].addons, mode, billing: { interval: cart.interval, amountCents: plan.priced.totalCents, currency: config.currency } });
      } catch (error) {
        if (error instanceof BillingProviderError && error.code === "refused") {
          const row = owned(account.id, subscriptionId); if (row.pendingChange === pending) delete row.pendingChange; store.commit();
          fail(402, "payment_failed");
        }
        throw error;
      }
      sub = owned(account.id, subscriptionId);
      if (sub.status !== "active") fail(409, "not_subscribed");
      if (scheduled) {
        const at: ScheduledChange = { ...pending, at: sub.currentPeriodEnd! };
        sub.scheduledChange = at; sub.updatedAt = now(); sub.version++; store.commit();
        return { subscription: view(sub) };
      }
      // the provider replaced any scheduled change with this one
      if (sub.scheduledChange) { delete sub.scheduledChange; store.commit(); }
      if (answer.paymentUrl) return { subscription: view(sub), paymentUrl: answer.paymentUrl };
      if (sub.pendingChange === pending) {
        const seen = await provider.subscription(sub.providerSubscriptionId!).catch(() => null);
        sub = owned(account.id, subscriptionId);
        const shows = seen && seen.productId === pending.products.productId && JSON.stringify(sortAddons(seen.addons)) === JSON.stringify(sortAddons(pending.products.addons));
        if (shows && sub.pendingChange === pending) settleChange(sub, pending, seen.nextBillingAt);
      }
      flushCloudActions(); return { subscription: view(owned(account.id, subscriptionId)) };
    });
  }
  /** the operator's change of a live plan: the owner's own preview and change, without the round trip through their page, and never for
   *  more than `maxChargeCents` now */
  async function operatorChange(account: AccountRef, subscriptionId: string, input: unknown, maxChargeCents = Infinity) {
    const shown = await previewChange(account, subscriptionId, input, { operator: true });
    if (shown.chargeNowCents > maxChargeCents) { confirmations.delete(shown.confirmation); fail(409, "price_changed"); }
    const changed = await change(account, subscriptionId, shown.confirmation);
    const sub = owned(account.id, subscriptionId);
    if (sub.source === "admin_comp" && sub.totalCents !== 0) { sub.totalCents = 0; sub.updatedAt = now(); sub.version++; store.commit(); return view(sub); }
    return changed.subscription;
  }
  /** made in the provider's other mode (a test plan from before live billing): this provider never renews, charges or ends it */
  const leftover = (sub: StoredSubscription) => sub.mode !== undefined && sub.mode !== mode && !sub.review;
  /** the operator turns a leftover plan into a free, open-ended comp: only here, the provider is never asked */
  function compLeftover(account: AccountRef, subscriptionId: string) {
    const sub = editable(account.id, subscriptionId);
    if (!leftover(sub)) fail(409, "invalid_request");
    const before = copy(state);
    try {
      sub.source = "admin_comp"; sub.totalCents = 0; sub.status = "active"; sub.cancelAtPeriodEnd = false;
      delete sub.trialEndsAt; delete sub.trialHold; delete sub.trialResumed; delete sub.paymentProblem; delete sub.pendingChange; delete sub.scheduledChange; delete sub.providerEndedAt;
      if (sub.cloudId) { cloudAction({ kind: "payment", cloudId: sub.cloudId, problem: false }); cloudAction({ kind: "keep", cloudId: sub.cloudId }); }
      store.commit();
    } catch (error) { Object.assign(state, before); throw error; }
    return setPeriodEnd(account, subscriptionId, OPEN_ENDED_AT);
  }
  /** moves a live plan's period end either way; `OPEN_ENDED_AT` makes it open-ended */
  function setPeriodEnd(account: AccountRef, subscriptionId: string, until: number) {
    const sub = editable(account.id, subscriptionId);
    if (!Number.isSafeInteger(until) || until <= now()) fail(400, "invalid_request");
    const before = copy(state);
    try {
      sub.currentPeriodEnd = until;
      if (sub.scheduledChange) sub.scheduledChange.at = until;
      if (sub.currentPeriodStart === null || sub.currentPeriodStart >= until) sub.currentPeriodStart = Math.min(sub.currentPeriodStart ?? now(), now());
      sub.updatedAt = now(); sub.version++;
      refreshLicense(sub, state.checkouts.find(checkout => checkout.id === sub.checkoutId)?.email ?? account.email);
      if (sub.cloudId && sub.cancelAtPeriodEnd) cloudAction({ kind: "schedule", cloudId: sub.cloudId, at: until + config.graceDays * day });
      store.commit();
    } catch (error) { Object.assign(state, before); throw error; }
    flushCloudActions(); return view(sub);
  }
  /** the operator's move of a paid plan's next renewal, either way: the provider reschedules it (nothing is charged or
   *  credited), then the period here follows */
  async function moveRenewal(account: AccountRef, subscriptionId: string, until: number) {
    return serialized(account.id, async () => {
      const sub = editable(account.id, subscriptionId);
      if (sub.status !== "active" || !Number.isSafeInteger(until) || until <= now() || until >= OPEN_ENDED_AT) fail(400, "invalid_request");
      if (!provider.setNextBillingDate) fail(503, "unavailable");
      await provider.setNextBillingDate(sub.providerSubscriptionId!, until);
      return setPeriodEnd(account, subscriptionId, until);
    });
  }
  /** ends a live plan today: the provider stops billing, and its cloud gets the usual grace from now */
  async function endNow(account: AccountRef, subscriptionId: string) {
    return serialized(account.id, async () => {
      let sub = editable(account.id, subscriptionId);
      if (heldAtProvider(sub)) await provider.cancelNow(sub.providerSubscriptionId!);
      sub = owned(account.id, subscriptionId);
      if (sub.status === "ended") return view(sub);
      const before = copy(state);
      try {
        delete sub.pendingChange; delete sub.scheduledChange;
        endSubscription(sub, state.checkouts.find(checkout => checkout.id === sub.checkoutId)?.email ?? account.email);
        sub.updatedAt = now(); sub.version++; store.commit();
      } catch (error) { Object.assign(state, before); throw error; }
      flushCloudActions(); return view(sub);
    });
  }
  function invoices(accountId: string, cursor?: string | null, limit = 20): InvoicePage {
    if (!Number.isInteger(limit) || limit < 1) fail(400, "invalid_request"); limit = Math.min(limit, 50);
    let after: { at: number; id: string } | null = null;
    if (cursor) {
      if (cursor.length > 512 || !/^[A-Za-z0-9_-]+$/.test(cursor)) fail(400, "invalid_request");
      try {
        const decoded: unknown = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
        if (!decoded || typeof decoded !== "object" || !Number.isSafeInteger((decoded as { at: number }).at) || typeof (decoded as { id: string }).id !== "string") fail(400, "invalid_request");
        after = decoded as { at: number; id: string };
      } catch { fail(400, "invalid_request"); }
    }
    const rows = state.invoices.filter(invoice => invoice.accountId === accountId && (!after || invoice.createdAt < after.at || invoice.createdAt === after.at && invoice.id < after.id))
      .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
    const selected = rows.slice(0, limit), last = selected.at(-1);
    return { invoices: selected.map(invoice => ({ id: invoice.id, at: invoice.createdAt, amountCents: invoice.amountCents, currency: invoice.currency, status: invoice.status, description: invoice.description, downloadUrl: `/v1/billing/invoices/${invoice.id}/download` })),
      nextCursor: rows.length > limit && last ? Buffer.from(JSON.stringify({ at: last.createdAt, id: last.id })).toString("base64url") : null };
  }
  async function invoiceDownload(accountId: string, invoiceId: string) {
    const invoice = state.invoices.find(invoice => invoice.id === invoiceId && invoice.accountId === accountId); if (!invoice) fail(404, "not_found");
    const url = await provider.invoiceUrl(invoice.providerPaymentId); if (url) return { redirect: url };
    const pdf = await provider.invoicePdf(invoice.providerPaymentId); if (!pdf) fail(404, "not_found"); return { pdf };
  }
  function overview(account: AccountRef): BillingOverview {
    const license = licenseCheck(account);
    return { v: 1, subscriptions: state.subscriptions.filter(sub => sub.accountId === account.id).map(view), licenses: licenses(account.id), license,
      clouds: clouds.list(account.id).filter(paidCloud).map(cloud => clouds.view(cloud)), invoices: invoices(account.id), retention: retentionView(account.id) };
  }
  function appState(account: AccountRef) {
    const live = state.subscriptions.filter(sub => sub.accountId === account.id && sub.cart.desktop.kind !== "none" && ["active", "payment_problem", "cancelled"].includes(sub.status));
    const primary = live.find(sub => !sub.trialHold) ?? live[0] ?? null;
    const active = primary !== null && runsOn(primary);
    if (!active) {
      // an operator's no-charge reopen of an ended cloud: the app's entitlement runs with it, to its end
      const reopened = clouds.list(account.id).map(cloud => ({ cloud, until: reopenedUntil(cloud, now()) })).filter(row => row.until !== null).sort((a, b) => b.until! - a.until!)[0];
      if (reopened) {
        const sub = state.subscriptions.find(item => item.id === reopened.cloud.subscriptionId) ?? null;
        return { primary: primary ? view(primary) : null, entitlement: { plan: "pro" as const, tier: sub ? quote(sub.cart, config).bundle ?? "custom" : "custom",
          status: "active" as const, expiresAt: reopened.until!, version: primary?.version ?? sub?.version ?? 0 } };
      }
    }
    return { primary: primary ? view(primary) : null, entitlement: { plan: active ? "pro" as const : "free" as const, tier: primary ? quote(primary.cart, config).bundle ?? "custom" : "free",
      status: active ? "active" as const : "inactive" as const, expiresAt: active ? paidTo(primary!) : null, version: primary?.version ?? 0 } };
  }
  /** checkouts opened in [from, to) by where they started: paid once a subscription or a top-up landed */
  function funnel(from: number, to: number): FunnelView {
    const rows = new Map<FunnelRow["source"], FunnelRow>();
    for (const row of state.checkouts) {
      if (row.createdAt < from || row.createdAt >= to) continue;
      const source = (row.source as FunnelRow["source"] | null) ?? "unknown";
      const entry = rows.get(source) ?? { source, started: 0, paid: 0, active: 0 };
      entry.started++;
      const sub = row.subscriptionId ? state.subscriptions.find(item => item.id === row.subscriptionId) : undefined;
      if (row.status === "completed" || sub && sub.status !== "pending") entry.paid++;
      if (sub && (sub.status === "active" || sub.status === "payment_problem")) entry.active++;
      rows.set(source, entry);
    }
    const list = [...rows.values()].sort((a, b) => b.started - a.started || a.source.localeCompare(b.source));
    const totals = list.reduce((sum, row) => ({ started: sum.started + row.started, paid: sum.paid + row.paid, active: sum.active + row.active }), { started: 0, paid: 0, active: 0 });
    return { v: 1, from, to, rows: list, totals };
  }
  let syncing: Promise<{ scanned: number; added: number }> | null = null;
  /** reads the provider's past payments, refunds, disputes and subscriptions onto the ledger; what is already there stays as it is */
  function syncFromProvider(): Promise<{ scanned: number; added: number }> {
    if (!provider.list) return Promise.reject(new BillingError(409, "unavailable"));
    syncing ??= (async () => {
      let scanned = 0, added = 0;
      const text = (value: unknown) => typeof value === "string" && value ? value.slice(0, 120) : null;
      const time = (value: unknown) => { const at = typeof value === "string" ? Date.parse(value) : NaN; return Number.isFinite(at) ? at : null; };
      const cents = (value: unknown) => Number.isSafeInteger(value) ? value as number : typeof value === "string" && /^\d{1,12}$/.test(value) ? Number(value) : null;
      const accountOf = (item: Record<string, unknown>) => {
        const customerId = text((item.customer as Record<string, unknown> | undefined)?.customer_id);
        const metadata = item.metadata && typeof item.metadata === "object" ? item.metadata as Record<string, unknown> : {};
        const known = (id: string | null) => id && state.customers.some(row => row.accountId === id) ? id : null;
        return state.customers.find(row => customerId && row.providerCustomerId === customerId)?.accountId ?? known(text(metadata.accountId));
      };
      const add = (input: LedgerDraft) => { if (record(input)) added++; };
      async function each(resource: "payments" | "subscriptions" | "refunds" | "disputes", fn: (item: Record<string, unknown>) => void) {
        for (let page = 0; page < 50; page++) {
          const items = await provider.list!(resource, page);
          for (const item of items) { scanned++; fn(item); }
          if (items.length < SYNC_PAGE) return;
        }
      }
      await each("payments", item => {
        const paymentId = text(item.payment_id), status = item.status === "succeeded" || item.status === "failed" ? item.status : null, at = time(item.created_at);
        if (!paymentId || !status || at === null) return;
        const invoice = state.invoices.find(row => row.providerPaymentId === paymentId);
        const sub = state.subscriptions.find(row => (invoice && row.id === invoice.subscriptionId) || (text(item.subscription_id) && row.providerSubscriptionId === text(item.subscription_id)));
        const settlement = cents(item.settlement_amount), tax = cents(item.settlement_tax) ?? cents(item.tax);
        add(draft({ key: `payment.${status}:${paymentId}`, at, type: `payment.${status}`, via: "sync", ...(sub ? subFields(sub) : { accountId: invoice?.accountId ?? accountOf(item) }),
          providerPaymentId: paymentId, providerSubscriptionId: text(item.subscription_id), providerCustomerId: text((item.customer as Record<string, unknown> | undefined)?.customer_id),
          amountCents: cents(item.total_amount), currency: text(item.currency), netCents: settlement === null ? null : Math.max(0, settlement - (cents(item.settlement_tax) ?? 0)), taxCents: tax,
          country: text((item.billing as Record<string, unknown> | undefined)?.country)?.toUpperCase().slice(0, 2) ?? null, reason: text(item.error_code), status }));
      });
      await each("refunds", item => {
        const refundId = text(item.refund_id), paymentId = text(item.payment_id), at = time(item.created_at);
        if (!refundId || !paymentId || at === null || item.status !== "succeeded") return;
        const invoice = state.invoices.find(row => row.providerPaymentId === paymentId), sub = state.subscriptions.find(row => invoice && row.id === invoice.subscriptionId);
        const paid = state.ledger!.find(row => row.providerPaymentId === paymentId && row.type === "payment.succeeded");
        add(draft({ key: `refund.succeeded:${refundId}`, at, type: "refund.succeeded", via: "sync", ...(sub ? subFields(sub) : { accountId: invoice?.accountId ?? paid?.accountId ?? null }),
          providerPaymentId: paymentId, providerRef: refundId, amountCents: cents(item.amount), currency: text(item.currency), reason: text(item.reason) }));
      });
      await each("disputes", item => {
        const disputeId = text(item.dispute_id), paymentId = text(item.payment_id), at = time(item.created_at);
        if (!disputeId || !paymentId || at === null) return;
        const invoice = state.invoices.find(row => row.providerPaymentId === paymentId);
        const paid = state.ledger!.find(row => row.providerPaymentId === paymentId && row.type === "payment.succeeded");
        const fields = { via: "sync" as const, at, accountId: invoice?.accountId ?? paid?.accountId ?? null, providerPaymentId: paymentId, providerRef: disputeId, amountCents: cents(item.amount), currency: text(item.currency), status: text(item.dispute_stage) };
        add(draft({ ...fields, key: `dispute.opened:${disputeId}`, type: "dispute.opened" }));
        const now = text(item.dispute_status)?.replace(/^dispute_/, "");
        if (now && now !== "opened" && ["challenged", "accepted", "cancelled", "expired", "won", "lost"].includes(now)) add(draft({ ...fields, key: `dispute.${now}:${disputeId}`, type: `dispute.${now}` }));
      });
      await each("subscriptions", item => {
        const providerId = text(item.subscription_id), at = time(item.created_at);
        if (!providerId || at === null || item.status === "pending") return;
        const sub = state.subscriptions.find(row => row.providerSubscriptionId === providerId);
        const fields = { via: "sync" as const, ...(sub ? subFields(sub) : { accountId: accountOf(item), providerSubscriptionId: providerId, mrrCents: cents(item.recurring_pre_tax_amount) }),
          providerCustomerId: text((item.customer as Record<string, unknown> | undefined)?.customer_id), country: text((item.billing as Record<string, unknown> | undefined)?.country)?.toUpperCase().slice(0, 2) ?? null };
        add(draft({ ...fields, key: `subscription.active:${providerId}`, type: "subscription.active", at, status: "active" }));
        const ended = time(item.cancelled_at);
        if ((item.status === "cancelled" || item.status === "expired") && ended !== null) add(draft({ ...fields, key: `subscription.${item.status}:${providerId}`, type: `subscription.${item.status}`, at: ended, status: "ended" }));
      });
      state.lastSync = { at: now(), added, scanned };
      store.commit(); sendNotices();
      return { scanned, added };
    })().finally(() => { syncing = null; });
    return syncing;
  }
  /** App Review's demo plan, made here and never through the payment provider (no provider subscription, nothing to bill or
   *  cancel there), whatever billing runs on: an open-ended plan of `bundle` with its cloud, both marked review. Idempotent. */
  function grantReview(account: AccountRef, input: { bundle: string; name: string }) {
    const live = state.subscriptions.find(sub => sub.accountId === account.id && sub.review && sub.status === "active");
    if (live) return { subscriptionId: live.id, cloudId: live.cloudId, created: false };
    const bundle = config.bundles.find(item => item.id === input.bundle && item.id !== "free");
    if (!bundle || bundle.cart.desktop.kind === "none") fail(400, "invalid_request");
    const cart = quote({ ...copy(bundle.cart), interval: "month" }, config).cart;
    cart.desktop.region ??= config.defaultRegion;
    cap(account.id);
    const priced = quote(cart, config), plan = desktopPlan(cart);
    const cloud = clouds.order({ ...plan, ...teamOf(cart, account.id, account.email), accountId: account.id, name: input.name, color: null, region: cart.desktop.region! });
    clouds.setReview(cloud.id, true);
    const checkout: StoredCheckout = { id: id("chk"), accountId: account.id, email: emailOf(account.email), kind: "cart", cart: copy(cart), cloudId: cloud.id, providerSessionId: null, url: null,
      status: "completed", source: "ops_grant", createdAt: now(), openUntil: now(), subscriptionId: null, amountCents: 0, lines: priced.lines };
    const sub: StoredSubscription = { id: id("sub"), accountId: account.id, providerSubscriptionId: null, checkoutId: checkout.id, cart: copy(cart), totalCents: 0, lines: priced.lines,
      status: "active", source: "ops_grant", review: true, licenseId: null, cloudId: cloud.id, currentPeriodStart: now(), currentPeriodEnd: OPEN_ENDED_AT, cancelAtPeriodEnd: false,
      createdAt: now(), updatedAt: now(), version: 0, mode };
    checkout.subscriptionId = sub.id;
    state.checkouts.push(checkout); state.subscriptions.push(sub);
    refreshLicense(sub, account.email);
    cloudAction({ kind: "activate", cloudId: cloud.id, subscriptionId: sub.id, plan });
    store.commit(); flushCloudActions();
    return { subscriptionId: sub.id, cloudId: cloud.id, created: true };
  }
  /** App Review's demo account: its plans and clouds are marked (or cleared) so no billing, retention or revenue path counts them */
  function markReview(accountId: string, review: boolean) {
    for (const sub of state.subscriptions) if (sub.accountId === accountId && !!sub.review !== review) {
      if (review) sub.review = true; else delete sub.review;
      sub.updatedAt = now(); sub.version++;
    }
    store.commit();
    for (const cloud of clouds.list(accountId, true)) if (cloud.status !== "destroyed" && cloud.status !== "checkout") clouds.setReview(cloud.id, review);
    return {
      subscriptions: state.subscriptions.filter(sub => sub.accountId === accountId).map(sub => ({ id: sub.id, status: sub.status, cloudId: sub.cloudId, review: sub.review === true })),
      clouds: clouds.list(accountId, true).filter(cloud => cloud.status !== "destroyed").map(cloud => ({ id: cloud.id, name: cloud.name, status: cloud.status, origin: cloud.origin, review: cloud.review === true })),
    };
  }
  /** keeps a customer's first touch once; later calls never move it */
  function setAttribution(accountId: string, attribution: Attribution) {
    const row = state.customers.find(item => item.accountId === accountId);
    if (!row || row.attribution) return false;
    row.attribution = attribution; store.changed(); return true;
  }
  return {
    syncFromProvider: guarded(syncFromProvider), recoverUnapplied: guarded(recoverUnapplied), setAttribution: guarded(setAttribution),
    funnel: guarded(funnel), markReview: guarded(markReview), grantReview: guarded(grantReview),
    deletionBlockers: guarded(deletionBlockers), closeAccount: guarded(closeAccount), accountDeleted: guarded(accountDeleted), scrubDeleted: guarded(scrubDeleted), withdrawStalled: guarded(withdrawStalled), destroyDeleted: guarded(destroyDeleted), drainProviderCancels: guarded(drainProviderCancels), reconcileEndedAtProvider: guarded(reconcileEndedAtProvider),
    expireLapsed: guarded(expireLapsed), dunning: guarded(dunning), winbacks: guarded(winbacks),
    catalog: guarded((account?: AccountRef | null) => {
      const offer = trialOffer(account ?? null);
      return { ...catalogView(now(), config), ...(offer.days ? { trialDays: offer.days } : {}), ...("desktops" in offer && offer.desktops ? { trialDesktops: offer.desktops } : {}), ...(offer.note ? { trialNote: offer.note } : {}), ...("paid" in offer && offer.paid ? { trialPaid: offer.paid } : {}) };
    }),
    trialOffer: guarded(trialOffer),
    /** resolves within a moment, whatever the lookup does */
    trialReady: guarded(async (account: AccountRef) => { if (guard && firstTrial(account) !== null) await guard.ready(account); }),
    allowTrial: guarded(allowTrial), trialUse: guarded(trialUse), trialAttack: () => guard?.attack() ?? null,
    seenDevice: guarded((accountId: string, install: string) => { if (guard?.device(accountId, install)) store.changed(); }),
    trialNotes: guarded((): Map<string, TrialNote> => guard?.notes() ?? new Map()),
    abuseLocked: guarded(abuseLocked), freeTrial: guarded(freeTrial), answerLocks: guarded(answerLocks), settleFees: guarded(settleFees),
    trialDays: guarded((account: AccountRef | null, cart?: Cart) => trialDays(account, cart)), trialRefusal: guarded((account: AccountRef) => trialRefusal(account)), quote: guarded((input: unknown) => quote(parsed(input), config)), checkout: guarded(checkout), handleWebhook: guarded(handleWebhook),
    subscriptions: guarded((accountId: string) => state.subscriptions.filter(sub => sub.accountId === accountId).map(view)), licenses: guarded(licenses), licenseCheck: guarded(licenseCheck), addMember: guarded(addMember), removeMember: guarded(removeMember),
    cancel: guarded((account: AccountRef, subscriptionId: string, survey?: CancelSurvey) => setCancel(account, subscriptionId, true, survey)), keep: guarded((account: AccountRef, subscriptionId: string) => setCancel(account, subscriptionId, false)),
    feedback: guarded(feedback), retentionStep: guarded(retentionStep), cloudRetentionStep: guarded(cloudRetentionStep), retentionDiscount: guarded(retentionDiscount), previewChange: guarded(previewChange), change: guarded(change),
    operatorChange: guarded(operatorChange), setPeriodEnd: guarded(setPeriodEnd), leftover, compLeftover: guarded(compLeftover), moveRenewal: guarded(moveRenewal), endNow: guarded(endNow), mode,
    updateCard: guarded(async (account: AccountRef, subscriptionId: string, path?: string) => {
      const paused = owned(account.id, subscriptionId);
      // released apps' "upgrade" on a trial that is over asks for the card page: a paused trial has no charge to fix, so it is a new checkout
      if (isPaused(paused)) return { url: (await checkout(account, { kind: "cart", cart: paused.cart }, { source: "dash_billing", ...(path === undefined ? {} : { returnPath: path }) })).checkoutUrl };
      const url = returnUrl(path), sub = editable(account.id, subscriptionId);
      try { return await provider.updatePaymentMethod(sub.providerSubscriptionId!, url); }
      catch (error) { console.warn(`billing: the card page for subscription ${sub.id} (${sub.status}) did not open (${(error as Error).message})`); throw error; }
    }),
    retryPayments: guarded(retryPayments),
    invoices: guarded(invoices), invoiceDownload: guarded(invoiceDownload), overview: guarded(overview), appState: guarded(appState), close: guarded(() => { clearTimeout(reconcileAtStart); clearInterval(retryCloudActions); clearInterval(sweepDeleted); clearInterval(sweepLapsed); clearInterval(sweepLocks); clearInterval(sweepDunning); confirmations.clear(); store.close(); }),
  };
}
