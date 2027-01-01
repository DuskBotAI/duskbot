import { randomBytes } from "node:crypto";
import type { StoredCloud } from "../clouds/types.ts";
import type { BillingState, StoredCheckout, StoredSubscription, TrialCheck } from "./store.ts";
import type { ClientActivity } from "./client-activity.ts";
import { domainOf, isCaught, keyUntil, kindOf, levelOf, liveKeys, NO_FACTS, personKeys, SILENT_SIGNALS, TRAIT_SIGNALS, TRIAL_SIGNALS, traitKeys, trialEmail, trialKey, trialSignals, trialVerdict } from "./trial-risk.ts";
import type { MailLookup, Trait, TraitCount, TrialLevel, TrialMode, TrialPerson, TrialRules, TrialSignal, TrialVerdict } from "./trial-risk.ts";
import { nextLook } from "./trial-use.ts";
import type { HomeWork, MachineUse, UseLook } from "./trial-use.ts";

export interface TrialGuardOptions {
  mode: TrialMode; rules: TrialRules;
  /** what the score of a running trial's use does; `watch` when left out */
  useMode?: TrialMode;
  /** keys every stored hash; without the service's secret nothing stored matches anything */
  secret: Buffer;
  mail: MailLookup;
  /** what the accounts service knows of an account, or null once it is gone */
  person(accountId: string): { createdAt: number; identities: string[]; email?: string;
    /** an app is or was signed in to it, or its sign-up started in one */
    app?: boolean } | null;
  /** the caller's address during a request, else null */
  address(): string | null;
  /** accounts the rules never look at: test mail, App Review, admins */
  exempt(email: string): boolean;
  /** the desktop app sign-ins there are now, for the names several accounts share */
  desktops?(): Iterable<{ accountId: string; name: string; platform: string | null }>;
  /** whether our own analytics ever saw a person or an app behind an account */
  client?: Pick<ClientActivity, "peek" | "ready">;
  /** a running trial was paused; told once per pause (its key stays the same if a restart tells it again) */
  onPause?(pause: { accountId: string; cloudId: string; since: number; score: number; line: number; signals: readonly string[]; percent: number }): void;
  /** what the rules did, for the admin's audit trail */
  onDecision?(entry: TrialDecision): void;
  /** the hour's new trials reached rules.trialsPerHour */
  onSurge?(count: number): void;
}
/** where a checkout comes from */
export interface TrialStart {
  /** a browser's own session, not an app's */
  web: boolean;
  /** the request asked not to be tracked (Global Privacy Control, Do Not Track) */
  declined: boolean;
  /** opened from one of the apps' screens */
  app: boolean;
}
/** whether an attack is on: different trials blocked for abuse in the last hours, against the number it takes */
export interface AttackState { on: boolean; blocked: number; needed: number; hours: number }
export interface TrialDecision { action: "trial.none" | "trial.small" | "trial.flagged" | "trial.allowed" | "trial.cancelled" | "trial.card_group" | "trial.paused" | "trial.would_pause" | "trial.resumed" | "cloud.auto_block"; accountId: string; cloudId?: string; score?: number; signals?: string }
/** what the operator reads beside a person or a cloud */
export interface TrialNote { level: TrialLevel | null; signals: string[]; blocked: boolean; allowed: boolean; linked: Array<{ accountId: string; by: string[] }>;
  /** the sign-up score at the last checkout, and the newest look at the running machine */
  score?: number; use?: UseLook;
  /** facts that were only recorded, for no points */
  uncounted?: string[] }
/** a trial as the shared traits count it */
export interface GroupTrial { accountId: string; email: string; card: StoredCheckout["card"] | null; blocked: boolean }
/** every trait's trials and blocks among these, a person's several desktops with one name counting once */
export function countTraits(trials: readonly GroupTrial[], desktops: ReadonlyMap<string, readonly string[]>): Map<string, TraitCount> {
  const people = new Map<string, { blocked: boolean; traits: Set<string> }>();
  for (const trial of trials) {
    const row = people.get(trial.accountId) ?? { blocked: false, traits: new Set<string>() }; people.set(trial.accountId, row);
    row.blocked ||= trial.blocked;
    for (const key of [trial.card ? traitKeys.card(trial.card) : null, traitKeys.domain(trial.email), ...desktops.get(trial.accountId) ?? []]) if (key) row.traits.add(key);
  }
  const counts = new Map<string, TraitCount>();
  for (const { blocked, traits } of people.values()) for (const key of traits) {
    const count = counts.get(key) ?? { trials: 0, blocked: 0 }; counts.set(key, count);
    count.trials++; if (blocked) count.blocked++;
  }
  return counts;
}

const DAY = 86_400_000;
export const abusive = (cloud: Pick<StoredCloud, "suspended">) => cloud.suspended?.startsWith("abuse") === true;
/** whether a fact stands with the decision it was part of */
const HELD = (signal: TrialSignal) => !SILENT_SIGNALS.includes(signal) && !TRAIT_SIGNALS.includes(signal);
const LINK_KINDS = new Set(["email", "identity", "device"]);

export function createTrialGuard(options: TrialGuardOptions, deps: { state: BillingState; now(): number; clouds(): readonly StoredCloud[] }) {
  const { rules, secret, mail } = options, { state, now } = deps;
  const checks = () => state.trialChecks ??= [];
  const rowOf = (accountId: string) => checks().find(row => row.accountId === accountId);
  const enforced = options.mode === "on", pauses = enforced && options.useMode === "on";
  /** the plans each account was already shown without a trial, so its next click on one buys it */
  const told = new Map<string, Map<"small" | "large", number>>();
  const emailKeys = new Map<string, string>();
  function emailKey(email: string) {
    const mailbox = trialEmail(email), hit = emailKeys.get(mailbox);
    if (hit) return hit;
    if (emailKeys.size >= 50_000) emailKeys.clear();
    const key = trialKey(secret, "email", mailbox); emailKeys.set(mailbox, key); return key;
  }
  function emailOf(accountId: string) { return state.customers.find(row => row.accountId === accountId)?.email || null; }
  /** each account's desktop names as trait keys */
  function desktopTraits() {
    const names = new Map<string, string[]>();
    for (const session of options.desktops?.() ?? []) { const key = traitKeys.device(session); if (key) names.set(session.accountId, [...names.get(session.accountId) ?? [], key]); }
    return names;
  }
  /** different trials blocked for abuse lately: lifted blocks and vouched-for accounts are none */
  function attack(): AttackState {
    const { blocked: needed, hours } = rules.attack, since = now() - hours * 3_600_000, blocked = blockedAccounts();
    const vouched = new Set(checks().filter(row => row.allowedAt !== undefined).map(row => row.accountId));
    const count = new Set(checks().filter(row => row.blockedAt !== undefined && row.blockedAt > since && blocked.has(row.accountId) && !vouched.has(row.accountId)).map(row => row.accountId)).size;
    return { on: count >= needed, blocked: count, needed, hours };
  }
  const hasDesktop = (accountId: string) => { for (const session of options.desktops?.() ?? []) if (session.accountId === accountId) return true; return false; };
  let counted: { until: number; key: string; counts: Map<string, TraitCount>; common: Set<string> } | null = null;
  /** the shared traits of the last days' trials, refused ones included as never blocked, so a caught trait can come free again.
   *  exempt and vouched-for accounts are in no count */
  function groups() {
    const blocked = blockedAccounts(), refused = new Set(checks().filter(row => row.refusedAt !== undefined).map(row => row.accountId));
    for (const row of state.checkouts) if (row.trialRefused) refused.add(row.accountId);
    const key = `${state.subscriptions.length} ${blocked.size} ${refused.size} ${checks().filter(row => row.allowedAt !== undefined).length}`;
    if (counted && counted.until > now() && counted.key === key) return counted;
    const since = now() - rules.caught.days * DAY, desktops = desktopTraits(), checkouts = new Map(state.checkouts.map(row => [row.id, row]));
    const trials: GroupTrial[] = [];
    for (const sub of state.subscriptions) {
      if (sub.trialEndsAt === undefined || sub.createdAt < since || sub.review || rowOf(sub.accountId)?.allowedAt !== undefined) continue;
      const checkout = checkouts.get(sub.checkoutId);
      if (!checkout || checkout.email && options.exempt(checkout.email)) continue;
      trials.push({ accountId: sub.accountId, email: checkout.email, card: checkout.card ?? null, blocked: blocked.has(sub.accountId) });
    }
    const member = (accountId: string, email: string, card: StoredCheckout["card"] | null) => { if (rowOf(accountId)?.allowedAt === undefined && !(email && options.exempt(email))) trials.push({ accountId, email, card, blocked: blocked.has(accountId) }); };
    for (const row of state.checkouts) if (row.trialRefused && row.createdAt >= since) member(row.accountId, row.email, row.card ?? null);
    for (const row of checks()) if (row.refusedAt !== undefined && row.refusedAt >= since) member(row.accountId, options.person(row.accountId)?.email ?? "", null);
    const users = new Map<string, number>();
    for (const [accountId, names] of desktops) if (!blocked.has(accountId) && !refused.has(accountId)) for (const name of new Set(names)) users.set(name, (users.get(name) ?? 0) + 1);
    return counted = { until: now() + 60_000, key, counts: countTraits(trials, desktops), common: new Set([...users].filter(([, count]) => count >= rules.caught.commonAccounts).map(([name]) => name)) };
  }
  /** the traits of this account that were just caught */
  function caughtOf(account: { id: string; email: string }, card?: StoredCheckout["card"] | null): Trait[] {
    const { counts, common } = groups(), found: Trait[] = [], caught = (key: string | null) => !!key && !common.has(key) && isCaught(counts.get(key), rules);
    if (card && caught(traitKeys.card(card))) found.push("card");
    for (const session of options.desktops?.() ?? []) if (session.accountId === account.id && caught(traitKeys.device(session))) { found.push("device"); break; }
    if (caught(traitKeys.domain(account.email))) found.push("domain");
    return found;
  }
  const facts = (accountId: string) => options.client?.peek(accountId) ?? NO_FACTS;
  const isKnown = (accountId: string, identities: readonly string[]) => identities.length > 0 || facts(accountId).seen === true;
  /** nobody was ever seen on it, for certain: a web checkout of an account no app has anything to do with. a request that asked not
   *  to be tracked, now or before, and every doubt about analytics itself read as not known */
  function unseen(accountId: string, start: TrialStart | undefined) {
    const row = rowOf(accountId), client = facts(accountId), from = start ?? (row?.unseen ? { web: true, declined: false, app: false } : undefined);
    return !!from && from.web && !from.declined && !from.app && !row?.quiet && client.seen === false && !client.paired && !options.person(accountId)?.app;
  }
  function person(account: { id: string; email: string }, start?: TrialStart): TrialPerson {
    const known = options.person(account.id);
    return { ...(unseen(account.id, start) ? { unseen: true } : {}), accountId: account.id, email: account.email, createdAt: known?.createdAt ?? null, identities: known?.identities ?? [], address: options.address(), device: null, mail: mail.peek(domainOf(account.email)) };
  }
  function blockedAccounts() {
    const ids = new Set(checks().filter(row => row.blockedAt !== undefined).map(row => row.accountId)), abused = new Set<string>(), free = new Set<string>();
    for (const cloud of deps.clouds()) if (abusive(cloud)) abused.add(cloud.accountId); else if (cloud.suspended === null && cloud.status !== "checkout" && cloud.subscriptionId !== null) free.add(cloud.accountId);
    // a block the operator lifted is no block any more
    for (const id of free) if (!abused.has(id)) ids.delete(id);
    for (const id of abused) ids.add(id);
    return ids;
  }
  /** the keys of the accounts given: the stored ones, and the ones their address and card still tell */
  function keysOf(ids: ReadonlySet<string>) {
    const owners = new Map<string, Set<string>>();
    const add = (key: string, id: string) => { const set = owners.get(key); if (set) set.add(id); else owners.set(key, new Set([id])); };
    if (!ids.size) return owners;
    for (const row of checks()) if (ids.has(row.accountId)) for (const { k } of liveKeys(row, now())) add(k, row.accountId);
    for (const row of state.customers) if (ids.has(row.accountId) && row.email) {
      add(emailKey(row.email), row.accountId);
      const kind = mail.peek(domainOf(row.email))?.kind;
      if (kind === "own" || kind === "disposable") add(trialKey(secret, "domain", domainOf(row.email)), row.accountId);
    }
    for (const row of state.checkouts) if (row.card && ids.has(row.accountId)) add(`card:${row.card.key}`, row.accountId);
    return owners;
  }
  function assess(account: { id: string; email: string }, start?: TrialStart): { keys: string[]; verdict: TrialVerdict; blocked: ReadonlySet<string>; held: boolean } {
    const who = person(account, start), keys = personKeys(secret, who);
    for (const { k } of liveKeys(rowOf(account.id) ?? { keys: [] }, now())) if (kindOf(k) === "device") keys.push(k);
    const others = blockedAccounts(); others.delete(account.id);
    const blocked = new Set(keysOf(others).keys());
    const signals = trialSignals(who, keys, { at: now(), checkouts: state.checkouts, invoices: state.invoices, checks: checks(), blocked, caught: caughtOf(account) }, rules);
    const context = { attack: attack().on, known: isKnown(account.id, who.identities) }, fresh = trialVerdict(signals, rules, context), row = rowOf(account.id);
    // a decision made stands for a while: waiting for the account to age does not undo it
    const kept = row && (row.heldAt ?? row.at) > now() - rules.windowHours.hold * 3_600_000 ? heldSignals(row.signals) : [];
    const held = kept.length > 0 && trialVerdict(kept, rules, context).score > fresh.score;
    return { keys, blocked, held, verdict: held ? trialVerdict([...new Set([...kept, ...signals.filter(signal => !HELD(signal))])], rules, context) : fresh };
  }
  /** the same mailbox or sign-in already ran a trial or was blocked, on whatever account, a deleted one included */
  function samePerson(account: { id: string }, keys: readonly string[], blocked: ReadonlySet<string>) {
    const mine = new Set(keys.filter(key => ["email", "identity"].includes(kindOf(key))));
    return [...mine].some(key => blocked.has(key)) || checks().some(row => row.accountId !== account.id && row.ranAt !== undefined && liveKeys(row, now()).some(({ k }) => mine.has(k)));
  }
  /** a stored decision's facts that stand for a while; the silent ones and the shared traits are judged anew each time */
  const heldSignals = (signals: readonly string[]) => known(signals).filter(HELD);
  function touch(accountId: string) {
    let row = rowOf(accountId);
    if (!row) { row = { id: `tc_${randomBytes(16).toString("base64url")}`, accountId, at: now(), expiresAt: now(), score: 0, signals: [], keys: [] }; checks().push(row); }
    return row;
  }
  function keep(row: TrialCheck, keys: readonly string[]) {
    const kept = new Map(liveKeys(row, now()).map(key => [key.k, key.until]));
    for (const key of keys) kept.set(key, Math.max(kept.get(key) ?? 0, keyUntil(key, now(), rules)));
    row.keys = [...kept].map(([k, until]) => ({ k, until }));
    row.expiresAt = Math.max(row.expiresAt, ...row.keys.map(key => key.until));
  }
  const known = (signals: readonly string[]) => signals.filter((signal): signal is TrialSignal => (TRIAL_SIGNALS as readonly string[]).includes(signal));
  const skip = (account: { id: string; email: string }) => options.mode === "off" || options.exempt(account.email) || rowOf(account.id)?.allowedAt !== undefined;

  function decide(account: { id: string; email: string }, start?: TrialStart) {
    const { keys, verdict, blocked, held } = assess(account, start);
    const same = blockedAccounts().has(account.id) || samePerson(account, keys, blocked);
    return { keys, verdict, same, held, small: !same && verdict.trialOnSmall, large: !same && verdict.trialOnLarge };
  }
  /** which free trials this account may start, and whether that is because it already had one or was blocked (`same`); every failure in here reads as "all of them" */
  function allowed(account: { id: string; email: string }, start?: TrialStart): { small: boolean; large: boolean; same: boolean } {
    const all = { small: true, large: true, same: false };
    return safely("so the trial is offered", () => { if (!enforced || skip(account)) return all; const { small, large, same } = decide(account, start); return { small, large, same }; }, all);
  }
  /** a rule that breaks never stops a checkout, a payment's webhook or an account's deletion */
  function safely<T>(then: string, work: () => T, otherwise: T): T {
    try { return work(); } catch (error) { console.warn(`billing: a trial check failed, ${then} (${(error as Error).message})`); return otherwise; }
  }
  return {
    allowed,
    /** waits a moment for the domain's mail host, and as a checkout starts for what analytics saw; nothing to wait for answers undefined */
    ready(account: { id: string; email: string }, start?: TrialStart): Promise<void> | undefined {
      return safely("so nothing is waited for", () => {
        if (skip(account)) return undefined;
        const waits = [mail.ready(domainOf(account.email)), start?.web ? options.client?.ready(account.id) : undefined].filter(wait => wait !== undefined);
        return waits.length ? Promise.all(waits).then(() => {}) : undefined;
      }, undefined);
    },
    /** `free`: the sizes offered with free days now, so an older notice about them no longer lets a click buy */
    shown(accountId: string, sizes: Array<"small" | "large">, free: Array<"small" | "large"> = []) {
      for (const size of free) told.get(accountId)?.delete(size);
      if (!sizes.length) return;
      if (told.size > 10_000) told.clear();
      const said = told.get(accountId) ?? new Map<"small" | "large", number>(); for (const size of sizes) if (!said.has(size)) said.set(size, now()); told.set(accountId, said);
    },
    /** it was said long enough ago that a click now is a new decision, not the second half of a double click */
    told: (accountId: string, size: "small" | "large") => { const at = told.get(accountId)?.get(size); return at !== undefined && now() - at >= rules.counts.decideSeconds * 1000; },
    /** stores what was seen as a trial checkout opens; the caller commits */
    noted(account: { id: string; email: string }, size: "small" | "large", start?: TrialStart) {
      if (options.mode === "off" || options.exempt(account.email)) return;
      safely("so it is not stored", () => {
        const quiet = start?.declined === true, { keys, verdict, same, small, held } = decide(account, start), row = touch(account.id), before = row.level;
        keep(row, keys);
        if (quiet) row.quiet = true;
        if (verdict.signals.includes("no_client_activity")) row.unseen = true; else delete row.unseen;
        if (verdict.uncounted.length) row.uncounted = [...verdict.uncounted]; else delete row.uncounted;
        if (small) delete row.refusedAt; else if (enforced && row.allowedAt === undefined) row.refusedAt = now();
        row.heldAt = held ? row.heldAt ?? row.at : now(); row.at = now(); row.score = verdict.score; row.signals = [...verdict.signals, ...(same ? ["same_person"] : [])];
        row.level = same ? "high" : verdict[size];
        if (row.level === "low" || row.allowedAt !== undefined || row.level === before) return;
        options.onDecision?.({ action: !enforced ? "trial.flagged" : small ? "trial.small" : "trial.none", accountId: account.id,
          score: verdict.score + (size === "large" ? rules.weights.largest_size : 0), signals: [...row.signals, ...(size === "large" ? ["largest_size"] : [])].join(" ") });
      }, undefined);
    },
    /** a trial of this checkout runs now: its keys count as used; the caller commits */
    ran(checkout: Pick<StoredCheckout, "accountId" | "email">) { safely("so this trial is not remembered", () => {
      if (options.mode === "off" || options.exempt(checkout.email)) return;
      const row = touch(checkout.accountId), identities = options.person(checkout.accountId)?.identities ?? [];
      keep(row, [emailKey(checkout.email), ...identities.map(value => trialKey(secret, "identity", value))]);
      row.ranAt ??= now();
      const since = now() - 3_600_000;
      const count = state.subscriptions.filter(sub => sub.trialEndsAt !== undefined && sub.createdAt > since && !options.exempt(emailOf(sub.accountId) ?? "")).length;
      if (count >= rules.trialsPerHour) options.onSurge?.(count);
    }, undefined); },
    /** the card of a trial that is about to start, as the provider tells it: true when its group was just caught and the
     *  rest of what is known agrees, so the trial ends before it runs */
    card(checkout: Pick<StoredCheckout, "accountId" | "email" | "cart">, card: NonNullable<StoredCheckout["card"]>): boolean { return safely("so its card group is not compared", () => {
      const account = { id: checkout.accountId, email: checkout.email };
      const caught = skip(account) ? [] : caughtOf(account, card);
      if (!caught.includes("card")) return false;
      const row = touch(account.id), client = facts(account.id), who = options.person(account.id), size = checkout.cart?.desktop.kind === "shared_s" ? "small" as const : "large" as const;
      // what the checkout found, unless somebody was seen on the account since
      const gone = client.seen === true || client.paired || who?.app === true || row.quiet === true;
      row.signals = [...new Set([...known(row.signals).filter(signal => !TRAIT_SIGNALS.includes(signal) && !(gone && SILENT_SIGNALS.includes(signal))), ...caught.map(trait => `caught_${trait}` as const)])];
      const verdict = trialVerdict(known(row.signals), rules, { attack: attack().on, known: isKnown(account.id, who?.identities ?? []) });
      if (verdict.uncounted.length) row.uncounted = [...verdict.uncounted]; else delete row.uncounted;
      row.score = verdict.score; row.level = verdict[size]; keep(row, [emailKey(account.email)]);
      if (verdict[size] !== "high") return false;
      options.onDecision?.({ action: enforced ? "trial.card_group" : "trial.flagged", accountId: account.id, score: verdict.score + (size === "large" ? rules.weights.largest_size : 0), signals: row.signals.join(" ") });
      return enforced;
    }, false); },
    /** one look at a running trial's machine. `due`: over the line enough looks in a row, and the rules act; `changed`: something
     *  worth storing */
    look(sub: StoredSubscription, email: string, cloud: Pick<StoredCloud, "id" | "powerSince" | "createdAt">, use: MachineUse, work: HomeWork | null | undefined): { look: UseLook; due: boolean; changed: boolean } | null {
      const account = { id: sub.accountId, email };
      if (options.useMode === "off" || skip(account)) return null;
      // read again behind this look, for the next one
      void options.client?.ready(account.id);
      const stored = rowOf(account.id), signup = levelOf(trialVerdict(heldSignals(stored?.signals ?? []), rules, { attack: true, known: isKnown(account.id, options.person(account.id)?.identities ?? []) }).score, rules), client = facts(account.id);
      const card = state.checkouts.find(row => row.id === sub.checkoutId)?.card ?? null;
      const look = nextLook(stored?.use, cloud.id, { use, work, at: now(), upSince: cloud.powerSince, createdAt: cloud.createdAt, client: stored?.quiet ? { ...NO_FACTS, bots: client.bots } : client, desktop: hasDesktop(account.id), signup, caught: caughtOf(account, card).length > 0 }, rules, pauses);
      if (!look) return null;
      const before = stored?.use, over = look.over >= rules.use.looks;
      const would = over && !pauses && look.wouldAt === undefined;
      if (would) { look.wouldAt = now(); look.would = { score: look.score, signals: look.signals, percent: look.percent }; console.log(`billing: the free trial on cloud ${cloud.id} would be paused (${look.score} points, ${look.percent}% of the machine: ${look.signals.join(", ")}); only recorded`); options.onDecision?.({ action: "trial.would_pause", accountId: account.id, cloudId: cloud.id, score: look.score, signals: look.signals.join(" ") }); }
      const changed = would || before?.cloudId !== look.cloudId || before.over !== look.over || before.score !== look.score;
      const row = touch(account.id); row.use = look; row.expiresAt = Math.max(row.expiresAt, now() + 30 * DAY);
      return { look, due: over && pauses, changed };
    },
    blockedIds: () => safely("so nobody reads as blocked", blockedAccounts, new Set<string>()),
    attack: () => safely("so no attack is seen", attack, null),
    vouched: (accountId: string) => safely("so the account reads as not vouched for", () => rowOf(accountId)?.allowedAt !== undefined, false), caughtMs: rules.caught.days * DAY,
    decideMs: rules.counts.decideSeconds * 1000, line: rules.use.line, endMs: rules.use.endMinutes * 60_000,
    /** the name and country on a trial's card check: a match with another trial is shown to the operator, never refused */
    payer(accountId: string, name: string, country: string | null) { safely("so its payer is not compared", () => {
      if (options.mode === "off" || options.exempt(emailOf(accountId) ?? "")) return;
      const row = touch(accountId), key = trialKey(secret, "payer", `${name.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim()}\n${country ?? ""}`);
      if (checks().some(other => other !== row && other.ranAt !== undefined && liveKeys(other, now()).some(({ k }) => k === key)) && !row.signals.includes("same_payer")) {
        row.signals.push("same_payer"); row.score += rules.weights.same_payer;
      }
      keep(row, [key]);
    }, undefined); },
    /** an app install this account signed in from; true when something new was stored */
    device(accountId: string, install: string) {
      if (options.mode === "off") return false;
      const key = trialKey(secret, "device", install);
      if (liveKeys(rowOf(accountId) ?? { keys: [] }, now()).some(({ k }) => k === key)) return false;
      keep(touch(accountId), [key]); return true;
    },
    blocked(accountId: string) { touch(accountId).blockedAt ??= now(); keep(rowOf(accountId)!, emailOf(accountId) ? [emailKey(emailOf(accountId)!)] : []); },
    /** a provider lock of this cloud already answered, so an operator's unblock is never undone */
    lockSeen(accountId: string, lock: string) { return rowOf(accountId)?.locks?.includes(lock) === true; },
    lockDone(accountId: string, lock: string) { const row = touch(accountId); row.locks = [...new Set([...(row.locks ?? []), lock])].slice(-20); },
    /** the operator vouches for this account: the rules never look at it again */
    allow(accountId: string) { const row = touch(accountId); row.allowedAt = now(); delete row.blockedAt; delete row.refusedAt; row.expiresAt = Math.max(row.expiresAt, now() + rules.keepDays.email * DAY); told.delete(accountId); options.onDecision?.({ action: "trial.allowed", accountId }); },
    /** a deleted account keeps only what stops the same person's second trial, under its anonymous id */
    forget(accountId: string, anonId: string, usedTrial: boolean) { safely("so nothing of a deleted account is kept", () => {
      told.delete(accountId);
      if (options.mode === "off") return;
      const email = emailOf(accountId), blocked = blockedAccounts().has(accountId);
      if (!rowOf(accountId) && !(email && (usedTrial || blocked)) || email && options.exempt(email)) { state.trialChecks = checks().filter(row => row.accountId !== accountId); return; }
      const row = touch(accountId);
      if (usedTrial) row.ranAt ??= now();
      if (blocked) row.blockedAt ??= now();
      if (row.ranAt === undefined && row.blockedAt === undefined) { state.trialChecks = checks().filter(item => item !== row); return; }
      if (email) keep(row, [emailKey(email)]);
      row.keys = row.keys.filter(({ k }) => LINK_KINDS.has(kindOf(k)));
      Object.assign(row, { accountId: anonId, score: 0, signals: [] }); delete row.level; delete row.locks; delete row.use; delete row.uncounted; delete row.unseen; delete row.refusedAt; delete row.heldAt;
    }, undefined); },
    /** drops hashes past their time; true when something went */
    sweep() {
      const at = now();
      let changed = false;
      for (const row of checks()) { const live = liveKeys(row, at); if (live.length !== row.keys.length) { row.keys = live; changed = true; } }
      const kept = checks().filter(row => row.expiresAt > at);
      if (kept.length !== checks().length) { state.trialChecks = kept; changed = true; }
      return changed;
    },
    /** one pass over what is in memory, for a whole admin list */
    notes(): Map<string, TrialNote> {
      const notes = new Map<string, TrialNote>();
      if (options.mode === "off") return notes;
      const blocked = blockedAccounts(), owners = keysOf(blocked);
      const note = (accountId: string) => { let item = notes.get(accountId); if (!item) notes.set(accountId, item = { level: null, signals: [], blocked: blocked.has(accountId), allowed: false, linked: [] }); return item; };
      const link = (accountId: string, key: string, by: string) => {
        for (const other of owners.get(key) ?? []) if (other !== accountId) {
          const linked = note(accountId).linked, seen = linked.find(item => item.accountId === other);
          if (!seen) linked.push({ accountId: other, by: [by] }); else if (!seen.by.includes(by)) seen.by.push(by);
        }
      };
      for (const row of checks()) {
        if (row.level || row.use || row.allowedAt !== undefined || blocked.has(row.accountId)) Object.assign(note(row.accountId), { level: (row.level ?? null) as TrialLevel | null, signals: row.signals, allowed: row.allowedAt !== undefined, score: row.score, ...(row.uncounted ? { uncounted: row.uncounted } : {}), ...(row.use ? { use: row.use } : {}) });
        if (owners.size) for (const { k } of row.keys) if (LINK_KINDS.has(kindOf(k))) link(row.accountId, k, kindOf(k) === "identity" ? "sign-in" : kindOf(k));
      }
      for (const id of blocked) note(id);
      if (owners.size) {
        for (const row of state.customers) if (row.email) link(row.accountId, emailKey(row.email), "email");
        for (const row of state.checkouts) if (row.card) link(row.accountId, `card:${row.card.key}`, "card");
      }
      return notes;
    },
    exempt: options.exempt, mode: options.mode,
  };
}
export type TrialGuard = ReturnType<typeof createTrialGuard>;
