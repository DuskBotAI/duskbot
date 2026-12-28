import { randomBytes } from "node:crypto";
import type { StoredCloud } from "../clouds/types.ts";
import type { BillingState, StoredCheckout, TrialCheck } from "./store.ts";
import { domainOf, keyUntil, kindOf, liveKeys, personKeys, TRIAL_SIGNALS, trialEmail, trialKey, trialSignals, trialVerdict } from "./trial-risk.ts";
import type { MailLookup, TrialLevel, TrialMode, TrialPerson, TrialRules, TrialSignal, TrialVerdict } from "./trial-risk.ts";

export interface TrialGuardOptions {
  mode: TrialMode; rules: TrialRules;
  /** keys every stored hash; without the service's secret nothing stored matches anything */
  secret: Buffer;
  mail: MailLookup;
  /** what the accounts service knows of an account, or null once it is gone */
  person(accountId: string): { createdAt: number; identities: string[] } | null;
  /** the caller's address during a request, else null */
  address(): string | null;
  /** accounts the rules never look at: test mail, App Review, admins */
  exempt(email: string): boolean;
  /** what the rules did, for the admin's audit trail */
  onDecision?(entry: TrialDecision): void;
  /** the hour's new trials reached rules.trialsPerHour */
  onSurge?(count: number): void;
}
export interface TrialDecision { action: "trial.none" | "trial.small" | "trial.flagged" | "trial.allowed" | "trial.cancelled" | "cloud.auto_block"; accountId: string; cloudId?: string; score?: number; signals?: string }
/** what the operator reads beside a person or a cloud */
export interface TrialNote { level: TrialLevel | null; signals: string[]; blocked: boolean; allowed: boolean; linked: Array<{ accountId: string; by: string[] }> }

const DAY = 86_400_000;
export const abusive = (cloud: Pick<StoredCloud, "suspended">) => cloud.suspended?.startsWith("abuse") === true;
const LINK_KINDS = new Set(["email", "identity", "device"]);

export function createTrialGuard(options: TrialGuardOptions, deps: { state: BillingState; now(): number; clouds(): readonly StoredCloud[] }) {
  const { rules, secret, mail } = options, { state, now } = deps;
  const checks = () => state.trialChecks ??= [];
  const rowOf = (accountId: string) => checks().find(row => row.accountId === accountId);
  const enforced = options.mode === "on";
  /** the plans each account was already shown without a trial, so its next click on one buys it */
  const told = new Map<string, Set<"small" | "large">>();
  const emailKeys = new Map<string, string>();
  function emailKey(email: string) {
    const mailbox = trialEmail(email), hit = emailKeys.get(mailbox);
    if (hit) return hit;
    if (emailKeys.size >= 50_000) emailKeys.clear();
    const key = trialKey(secret, "email", mailbox); emailKeys.set(mailbox, key); return key;
  }
  function emailOf(accountId: string) { return state.customers.find(row => row.accountId === accountId)?.email || null; }
  function person(account: { id: string; email: string }): TrialPerson {
    const known = options.person(account.id);
    return { accountId: account.id, email: account.email, createdAt: known?.createdAt ?? null, identities: known?.identities ?? [], address: options.address(), device: null, mail: mail.peek(domainOf(account.email)) };
  }
  function blockedAccounts() {
    const ids = new Set(checks().filter(row => row.blockedAt !== undefined).map(row => row.accountId));
    for (const cloud of deps.clouds()) if (abusive(cloud)) ids.add(cloud.accountId);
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
  function assess(account: { id: string; email: string }): { keys: string[]; verdict: TrialVerdict; blocked: ReadonlySet<string> } {
    const who = person(account), keys = personKeys(secret, who);
    for (const { k } of liveKeys(rowOf(account.id) ?? { keys: [] }, now())) if (kindOf(k) === "device") keys.push(k);
    const others = blockedAccounts(); others.delete(account.id);
    const blocked = new Set(keysOf(others).keys());
    const signals = trialSignals(who, keys, { at: now(), checkouts: state.checkouts, invoices: state.invoices, checks: checks(), blocked }, rules);
    const fresh = trialVerdict(signals, rules), row = rowOf(account.id);
    // a decision made stands for a while: waiting for the account to age does not undo it
    const held = row && row.at > now() - rules.windowHours.hold * 3_600_000 ? trialVerdict(known(row.signals), rules) : null;
    return { keys, blocked, verdict: held && held.score > fresh.score ? held : fresh };
  }
  /** the same mailbox or sign-in already ran a trial or was blocked, on whatever account, a deleted one included */
  function samePerson(account: { id: string }, keys: readonly string[], blocked: ReadonlySet<string>) {
    const mine = new Set(keys.filter(key => ["email", "identity"].includes(kindOf(key))));
    return [...mine].some(key => blocked.has(key)) || checks().some(row => row.accountId !== account.id && row.ranAt !== undefined && liveKeys(row, now()).some(({ k }) => mine.has(k)));
  }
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

  function decide(account: { id: string; email: string }) {
    const { keys, verdict, blocked } = assess(account);
    const same = blockedAccounts().has(account.id) || samePerson(account, keys, blocked);
    return { keys, verdict, same, small: !same && verdict.trialOnSmall, large: !same && verdict.trialOnLarge };
  }
  /** which trials this account may start; every failure in here reads as "all of them" */
  function allowed(account: { id: string; email: string }): { small: boolean; large: boolean } {
    const all = { small: true, large: true };
    return safely("so the trial is offered", () => { if (!enforced || skip(account)) return all; const { small, large } = decide(account); return { small, large }; }, all);
  }
  /** a rule that breaks never stops a checkout, a payment's webhook or an account's deletion */
  function safely<T>(then: string, work: () => T, otherwise: T): T {
    try { return work(); } catch (error) { console.warn(`billing: a trial check failed, ${then} (${(error as Error).message})`); return otherwise; }
  }
  return {
    allowed,
    /** waits a moment, once, for the domain's mail host; nothing to wait for answers undefined */
    ready(account: { id: string; email: string }) { return safely("so nothing is waited for", () => skip(account) ? undefined : mail.ready(domainOf(account.email)), undefined); },
    shown(accountId: string, sizes: Array<"small" | "large">) {
      if (!sizes.length) return;
      if (told.size > 10_000) told.clear();
      const set = told.get(accountId) ?? new Set(); for (const size of sizes) set.add(size); told.set(accountId, set);
    },
    told: (accountId: string, size: "small" | "large") => told.get(accountId)?.has(size) === true,
    /** stores what was seen as a trial checkout opens; the caller commits */
    noted(account: { id: string; email: string }, size: "small" | "large") {
      if (options.mode === "off" || options.exempt(account.email)) return;
      safely("so it is not stored", () => {
        const { keys, verdict, same, small } = decide(account), row = touch(account.id), before = row.level;
        keep(row, keys);
        row.at = now(); row.score = verdict.score; row.signals = [...verdict.signals, ...(same ? ["same_person"] : [])];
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
    allow(accountId: string) { const row = touch(accountId); row.allowedAt = now(); delete row.blockedAt; row.expiresAt = Math.max(row.expiresAt, now() + rules.keepDays.email * DAY); told.delete(accountId); options.onDecision?.({ action: "trial.allowed", accountId }); },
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
      Object.assign(row, { accountId: anonId, score: 0, signals: [] }); delete row.level; delete row.locks;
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
        if (row.level || row.allowedAt !== undefined || blocked.has(row.accountId)) Object.assign(note(row.accountId), { level: (row.level ?? null) as TrialLevel | null, signals: row.signals, allowed: row.allowedAt !== undefined });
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
