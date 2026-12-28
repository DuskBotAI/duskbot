// Replays both trial gates (server/billing/trial-risk.ts and trial-use.ts) over stored history and prints counts: how many miners
// each would have stopped, and who else it would have touched. Only ever reads: finds and grouping reads, no write, no index, no
// lease. Prints counts only, never an address, a name, a country or an id.
//
//   MONGODB_URI=... MONGODB_DB=... node apps/dashboard/scripts/trial-risk-replay.mjs [--days 14] [--card-any-network]
//   node apps/dashboard/scripts/trial-risk-replay.mjs --folder <billing.json, auth.json, clouds.json, and optionally activity.json, turns.json, blocks.json>
//
// DUSK_TRIAL_RULES is read as the service reads it, so a table can be tried here first (a refused table stops with its error).
// What history cannot say: network addresses and mail hosts (never stored, so those signals stay silent); a card's network before
// this version (--card-any-network groups by country and kind instead); and what the machine's programs were. Gate B is therefore
// shown twice: `known` with only the stored facts, `at most` as if one detached program with a long connection held the machine.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { APP_EVENTS, PERSON_EVENTS } from "../server/billing/client-activity.ts";
import { countTraits } from "../server/billing/trial-guard.ts";
import { isCaught, keyUntil, knownMail, domainOf, personKeys, traitKeys, trialRules, trialSignals, trialVerdict } from "../server/billing/trial-risk.ts";
import { useScore, useSignals } from "../server/billing/trial-use.ts";

const DAY = 86_400_000, HOUR = 3_600_000;
export const LABELS = ["miner", "paid", "used", "idle"];

/** everything the gates read, as plain rows. `activity`: per account the first person event and the first app event; `turns`: per
 *  account how many turns its bots took; `blocks`: when each cloud was blocked, where the audit log says */
export function replay(data, { rules, now, days = 14, cardAnyNetwork = false }) {
  const by = (rows, key) => { const map = new Map(); for (const row of rows ?? []) { const list = map.get(row[key]); if (list) list.push(row); else map.set(row[key], [row]); } return map; };
  const accounts = new Map(data.accounts.map(row => [row.id, row])), identities = by(data.identities, "accountId"), checks = new Map((data.checks ?? []).map(row => [row.accountId, row]));
  const activity = new Map((data.activity ?? []).map(row => [row.accountId, row])), turns = new Map((data.turns ?? []).map(row => [row.accountId, row.turns])), optOut = new Set(data.optOut ?? []);
  const desktops = by((data.sessions ?? []).filter(row => row.kind === "desktop"), "accountId"), blockedAtOf = new Map((data.blocks ?? []).map(row => [row.cloudId, row.at]));
  const paid = new Set(data.invoices.filter(row => row.status !== "failed" && row.amountCents > 0).map(row => row.accountId));
  const miners = new Map();
  for (const cloud of data.clouds) if (cloud.suspended?.startsWith("abuse") || cloud.managed?.providerLock?.reason?.startsWith("abuse_")) {
    const at = blockedAtOf.get(cloud.id) ?? checks.get(cloud.accountId)?.blockedAt ?? cloud.managed?.providerLock?.since ?? cloud.managed?.pools?.seenAt ?? cloud.updatedAt ?? now;
    miners.set(cloud.accountId, Math.min(at, miners.get(cloud.accountId) ?? Infinity));
  }
  for (const row of checks.values()) if (row.blockedAt !== undefined && !miners.has(row.accountId) && !data.clouds.some(cloud => cloud.accountId === row.accountId && cloud.suspended === null)) miners.set(row.accountId, row.blockedAt);
  const labelOf = id => miners.has(id) ? "miner" : paid.has(id) ? "paid" : (turns.get(id) ?? 0) > 0 ? "used" : "idle";
  const cardOf = card => card ? { ...card, network: cardAnyNetwork ? "any" : card.network ?? null } : null;
  const names = id => (desktops.get(id) ?? []).map(session => traitKeys.device(session)).filter(Boolean);
  const factsAt = (id, at) => {
    const row = activity.get(id), before = value => value !== undefined && value !== null && value <= at;
    return optOut.has(id) ? { seen: null, app: null, bots: null } : { seen: before(row?.person), app: before(row?.app), bots: (turns.get(id) ?? 0) > 0 };
  };
  const subs = data.subscriptions.filter(sub => sub.trialEndsAt !== undefined && !sub.review), checkouts = new Map(data.checkouts.map(row => [row.id, row]));
  /** the traits caught at a moment, by the trials started and the blocks made until then */
  const caughtAt = (id, email, card, at) => {
    const group = subs.filter(sub => sub.createdAt <= at && sub.createdAt > at - rules.caught.days * DAY && sub.accountId !== id && checks.get(sub.accountId)?.allowedAt === undefined)
      .map(sub => { const checkout = checkouts.get(sub.checkoutId); return { accountId: sub.accountId, email: checkout?.email ?? "", card: cardOf(checkout?.card), blocked: (miners.get(sub.accountId) ?? Infinity) <= at }; });
    const counts = countTraits(group, new Map(group.map(row => [row.accountId, names(row.accountId)]))), caught = key => !!key && isCaught(counts.get(key), rules);
    return [...(card && caught(traitKeys.card(card)) ? ["card"] : []), ...(names(id).some(caught) ? ["device"] : []), ...(email && caught(traitKeys.domain(email)) ? ["domain"] : [])];
  };

  const since = now - days * DAY, secret = randomBytes(32), trials = data.checkouts.filter(row => row.trialDays !== undefined && row.email).sort((a, b) => a.createdAt - b.createdAt);
  const kept = [], started = new Map(), a = [];
  for (const row of trials) {
    const at = row.createdAt, client = factsAt(row.accountId, at), mail = knownMail(domainOf(row.email));
    const person = { accountId: row.accountId, email: row.email, createdAt: accounts.get(row.accountId)?.createdAt ?? null, identities: (identities.get(row.accountId) ?? []).map(item => `${item.provider}:${item.subject}`), address: null, device: null, mail,
      client, desktop: desktops.has(row.accountId) };
    const keys = personKeys(secret, person), blocked = new Set(kept.filter(item => (miners.get(item.accountId) ?? Infinity) <= at && item.accountId !== row.accountId).flatMap(item => item.keys.map(({ k }) => k)));
    const evidence = { at, checkouts: trials, invoices: data.invoices, checks: kept, blocked };
    const signals = trialSignals(person, keys, { ...evidence, caught: caughtAt(row.accountId, row.email, null, at) }, rules);
    kept.push({ id: row.id, accountId: row.accountId, at, expiresAt: at, score: 0, signals: [], keys: keys.map(k => ({ k, until: keyUntil(k, at, rules) })), ranAt: at });
    if (at < since || started.has(row.accountId)) continue;
    const size = row.cart?.desktop?.kind === "shared_s" ? "small" : "large", first = trialVerdict(signals, rules);
    const withCard = [...new Set([...signals, ...caughtAt(row.accountId, row.email, cardOf(row.card), at).map(trait => `caught_${trait}`)])], second = trialVerdict(withCard, rules);
    const outcome = !first.trialOnSmall ? "no trial" : withCard.includes("caught_card") && second[size] === "high" ? "no trial, by card" : size === "large" && !first.trialOnLarge ? "small only" : "trial";
    started.set(row.accountId, { level: second.small, caught: withCard.some(signal => signal.startsWith("caught_")), outcome });
    a.push({ label: labelOf(row.accountId), outcome, signals: withCard });
  }

  const b = [];
  for (const cloud of data.clouds) {
    const sub = subs.find(item => item.cloudId === cloud.id || item.id === cloud.subscriptionId), cpu = cloud.managed?.pools?.cpu;
    if (!sub || sub.createdAt < since) continue;
    const label = labelOf(sub.accountId);
    if (!cpu || !(cpu.total > 0)) { b.push({ label, known: null, most: null }); continue; }
    const at = Math.min(now, sub.trialEndsAt), share = cpu.busy / cpu.total, start = started.get(sub.accountId), checkout = checkouts.get(sub.checkoutId);
    const window = minutes => ({ from: at - minutes * 60_000, to: at, seconds: { home: 0, bots: 0, docker: 0, browser: 0, other: share * minutes * 60 } });
    const score = top => {
      const input = { use: { serverId: "", at, cores: 1, tenMinutes: window(10), hour: window(60), top }, work: { readAt: at, workAt: null, upkeepAt: null }, at, upSince: at - 2 * HOUR, createdAt: sub.createdAt,
        client: factsAt(sub.accountId, at), desktop: desktops.has(sub.accountId), signup: start?.level ?? "low", caught: start?.caught || caughtAt(sub.accountId, checkout?.email ?? "", cardOf(checkout?.card), at).length > 0 };
      const signals = useSignals(input, rules);
      return signals.includes("unexplained_use") && useScore(signals, rules) >= rules.use.line;
    };
    // a paying customer, a comp and a vouched-for account are never looked at
    const spared = label === "paid" || checks.get(sub.accountId)?.allowedAt !== undefined || ["admin_comp", "ops_grant"].includes(sub.source);
    b.push({ label, known: !spared && score(null), most: !spared && score({ seconds: share * 600, cores: 1, memoryMb: 0, orphan: true, longConnection: true }) });
  }
  return { a, b, cards: { withNetwork: data.checkouts.filter(row => row.card?.network).length, all: data.checkouts.filter(row => row.card).length } };
}

export function report({ a, b, cards }, days) {
  const lines = [], table = (title, columns, rows) => { lines.push("", title, ["".padEnd(20), ...columns.map(name => name.padStart(8))].join("")); for (const [name, ...counts] of rows) lines.push([name.padEnd(20), ...counts.map(n => String(n).padStart(8))].join("")); };
  const count = (rows, test) => LABELS.map(label => rows.filter(row => row.label === label && test(row)).length);
  lines.push(`trial rules replay: ${a.length} accounts started a trial checkout and ${b.length} trial clouds were made in the last ${days} days`);
  table("gate A, as a trial starts", LABELS, [...["trial", "small only", "no trial", "no trial, by card"].map(outcome => [outcome, ...count(a, row => row.outcome === outcome)]), ["all", ...count(a, () => true)]]);
  const signals = [...new Set(a.flatMap(row => row.signals))].sort();
  table("gate A, facts found", LABELS, signals.map(signal => [signal, ...count(a, row => row.signals.includes(signal))]));
  table("gate B, while it runs", LABELS, [["paused, known", ...count(b, row => row.known === true)], ["paused, at most", ...count(b, row => row.most === true)], ["never measured", ...count(b, row => row.known === null)], ["all", ...count(b, () => true)]]);
  lines.push("", `cards whose network is known: ${cards.withNetwork} of ${cards.all}`);
  return lines.join("\n");
}

function fromFolder(folder) {
  const read = (name, otherwise) => { try { return JSON.parse(readFileSync(join(folder, name), "utf8")); } catch (error) { if (otherwise !== undefined && error.code === "ENOENT") return otherwise; throw error; } };
  const billing = read("billing.json"), auth = read("auth.json");
  return { accounts: auth.accounts, identities: auth.identities, sessions: auth.sessions, checkouts: billing.checkouts, subscriptions: billing.subscriptions, invoices: billing.invoices, checks: billing.trialChecks ?? [], clouds: read("clouds.json").clouds,
    activity: read("activity.json", []), turns: read("turns.json", []), blocks: read("blocks.json", []), optOut: read("analytics.json", { optOut: [] }).optOut };
}
async function fromDatabase(env, since) {
  if (!env.MONGODB_URI || !env.MONGODB_DB) throw new Error("Set MONGODB_URI and MONGODB_DB, or pass --folder.");
  const { MongoClient } = await import("mongodb");
  const client = await MongoClient.connect(env.MONGODB_URI, { readPreference: "secondaryPreferred", retryWrites: false, appName: "trial-risk-replay" });
  try {
    const db = client.db(env.MONGODB_DB), maxTimeMS = 30_000;
    const all = (name, fields, filter = {}) => db.collection(name).find(filter, { projection: { _id: 0, ...Object.fromEntries(fields.map(field => [field, 1])) }, maxTimeMS }).toArray();
    const [accounts, identities, sessions, checkouts, subscriptions, invoices, checks, clouds, switches] = await Promise.all([all("accounts", ["id", "createdAt"]), all("identities", ["accountId", "provider", "subject"]),
      all("sessions", ["accountId", "kind", "name", "platform"], { kind: "desktop" }), all("billing_checkouts", ["id", "accountId", "email", "trialDays", "trialRefused", "createdAt", "cart.desktop.kind", "card.country", "card.type", "card.network"]),
      all("billing_subscriptions", ["id", "accountId", "checkoutId", "cloudId", "trialEndsAt", "createdAt", "source", "review"]), all("billing_invoices", ["accountId", "status", "createdAt", "amountCents"]),
      all("billing_trial_checks", ["accountId", "blockedAt", "allowedAt"]), all("clouds", ["id", "accountId", "subscriptionId", "suspended", "updatedAt", "managed.providerLock", "managed.pools"]),
      db.collection("stores").findOne({ _id: "analytics" }, { projection: { optOut: 1 }, maxTimeMS })]);
    const ids = [...new Set(checkouts.filter(row => row.trialDays !== undefined && row.createdAt >= since).map(row => row.accountId))], activity = [], turns = [];
    // a few accounts at a time, each read answered by the accountId index
    for (let n = 0; n < ids.length; n += 200) {
      const some = ids.slice(n, n + 200);
      const [seen, worked] = await Promise.all([
        db.collection("analytics_events").aggregate([{ $match: { accountId: { $in: some }, name: { $in: [...PERSON_EVENTS] } } }, { $group: { _id: "$accountId", person: { $min: "$at" }, app: { $min: { $cond: [{ $in: ["$name", [...APP_EVENTS]] }, "$at", null] } } } }], { maxTimeMS }).toArray(),
        db.collection("usage_people").aggregate([{ $match: { accountId: { $in: some } } }, { $group: { _id: "$accountId", turns: { $sum: "$turns" } } }], { maxTimeMS }).toArray()]);
      activity.push(...seen.map(row => ({ accountId: row._id, person: row.person?.getTime() ?? null, app: row.app?.getTime() ?? null }))); turns.push(...worked.map(row => ({ accountId: row._id, turns: row.turns })));
    }
    const blocked = await db.collection("admin_audit").find({ action: { $in: ["cloud.block", "cloud.auto_block"] }, at: { $gte: new Date(since - 7 * DAY) } }, { projection: { target: 1, at: 1 }, maxTimeMS }).sort({ at: -1 }).toArray();
    return { accounts, identities, sessions, checkouts, subscriptions, invoices, checks, clouds, activity, turns, optOut: switches?.optOut ?? [], blocks: blocked.map(row => ({ cloudId: row.target, at: row.at.getTime() })) };
  } finally { await client.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), valueOf = name => { const at = args.indexOf(name); return at < 0 ? null : args[at + 1] ?? null; };
  const days = Number(valueOf("--days") ?? 14), folder = valueOf("--folder"), now = Date.now();
  if (!Number.isInteger(days) || days < 1) throw new Error("Invalid --days.");
  const rules = trialRules(process.env.DUSK_TRIAL_RULES), data = folder ? fromFolder(folder) : await fromDatabase(process.env, now - days * DAY);
  console.log(report(replay(data, { rules, now, days, cardAnyNetwork: args.includes("--card-any-network") }), days));
}
