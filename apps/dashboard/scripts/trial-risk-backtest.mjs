// Runs the trial rules over the trials already stored and prints counts, levels and masked rows. Only ever reads: finds
// on five collections, no write, no index, no lease. Addresses and app installs were never stored, so signals built on
// them stay silent here and live scores can only be higher.
//
//   MONGODB_URI=... MONGODB_DB=... node apps/dashboard/scripts/trial-risk-backtest.mjs [--days 60] [--rows 50] [--dns] [--what-if-young 24]
//   node apps/dashboard/scripts/trial-risk-backtest.mjs --folder <data folder of json files>
//
// --dns asks this machine's resolver for each unusual domain's mail host (the domain only); without it such a domain
// reads as unknown, as a failed lookup does, and counts for nothing.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createMailLookup, domainOf, keyUntil, personKeys, systemResolver, trialRules, trialSignals, trialVerdict } from "../server/billing/trial-risk.ts";

const DAY = 86_400_000;
const args = process.argv.slice(2);
const valueOf = name => { const at = args.indexOf(name); return at < 0 ? null : args[at + 1] ?? null; };
const count = (name, fallback) => { const value = Number(valueOf(name) ?? fallback); if (!Number.isInteger(value) || value < 0) throw new Error(`Invalid ${name}.`); return value; };
const days = count("--days", 60), shown = count("--rows", 50), dns = args.includes("--dns"), folder = valueOf("--folder");
/** a what-if, not a rule of the service: accounts younger than this many hours get a trial on the small size only */
const youngHours = count("--what-if-young", 0);
const rules = trialRules(process.env.DUSK_TRIAL_RULES);

async function load() {
  if (folder) {
    const read = name => JSON.parse(readFileSync(join(folder, name), "utf8"));
    const billing = read("billing.json"), auth = read("auth.json");
    return { accounts: auth.accounts, identities: auth.identities, checkouts: billing.checkouts, subscriptions: billing.subscriptions, invoices: billing.invoices, clouds: read("clouds.json").clouds };
  }
  if (!process.env.MONGODB_URI || !process.env.MONGODB_DB) throw new Error("Set MONGODB_URI and MONGODB_DB, or pass --folder.");
  const { MongoClient } = await import("mongodb");
  const client = await MongoClient.connect(process.env.MONGODB_URI, { readPreference: "secondaryPreferred", retryWrites: false, appName: "trial-risk-backtest" });
  try {
    const db = client.db(process.env.MONGODB_DB), all = (name, fields) => db.collection(name).find({}, { projection: { _id: 0, ...Object.fromEntries(fields.map(field => [field, 1])) } }).toArray();
    const [accounts, identities, checkouts, subscriptions, invoices, clouds] = await Promise.all([all("accounts", ["id", "email", "createdAt"]), all("identities", ["accountId", "provider", "subject"]),
      all("billing_checkouts", ["id", "accountId", "email", "trialDays", "trialRefused", "createdAt", "cart.desktop.kind"]), all("billing_subscriptions", ["id", "accountId", "checkoutId", "trialEndsAt"]),
      all("billing_invoices", ["accountId", "status", "createdAt", "amountCents", "trialFee"]), all("clouds", ["accountId", "suspended", "managed.providerLock.reason"])]);
    return { accounts, identities, checkouts, subscriptions, invoices, clouds };
  } finally { await client.close(); }
}
const mask = email => { const [local = "", domain = ""] = email.split("@"), dot = domain.lastIndexOf("."); return `${local.slice(0, 1)}***@${domain.slice(0, 1)}***${dot > 0 ? domain.slice(dot) : ""}`; };

const data = await load(), secret = randomBytes(32), mail = createMailLookup(dns ? systemResolver : null);
const accounts = new Map(data.accounts.map(row => [row.id, row]));
const identities = Map.groupBy(data.identities, row => row.accountId);
const trialSubs = new Set(data.subscriptions.filter(row => row.trialEndsAt !== undefined).map(row => row.checkoutId));
const paid = new Set(data.invoices.filter(row => row.status === "paid" && row.amountCents > 0 && !row.trialFee).map(row => row.accountId));
const locked = new Set(data.clouds.filter(row => row.suspended?.startsWith("abuse") || row.managed?.providerLock?.reason?.startsWith("abuse_")).map(row => row.accountId));
const since = Date.now() - days * DAY;
const trials = data.checkouts.filter(row => row.trialDays !== undefined && row.email).sort((a, b) => a.createdAt - b.createdAt);
const domains = [...new Set(trials.filter(row => row.createdAt >= since).map(row => domainOf(row.email)))];
for (let n = 0; n < domains.length; n += 10) await Promise.all(domains.slice(n, n + 10).map(domain => mail.ready(domain)));

const checks = [], results = new Map();
for (const row of trials) {
  const at = row.createdAt, account = accounts.get(row.accountId);
  const person = { accountId: row.accountId, email: row.email, createdAt: account?.createdAt ?? null, identities: (identities.get(row.accountId) ?? []).map(item => `${item.provider}:${item.subject}`), address: null, device: null, mail: mail.peek(domainOf(row.email)) };
  const keys = personKeys(secret, person), verdict = trialVerdict(trialSignals(person, keys, { at, checkouts: trials, invoices: data.invoices, checks, blocked: new Set() }, rules), rules);
  checks.push({ id: row.id, accountId: row.accountId, at, expiresAt: at, score: 0, signals: [], keys: keys.map(k => ({ k, until: keyUntil(k, at, rules) })), ...(trialSubs.has(row.id) ? { ranAt: at } : {}) });
  if (at < since || results.has(row.accountId)) continue;
  const size = row.cart?.desktop?.kind === "shared_s" ? "small" : "large";
  results.set(row.accountId, { at, ageMs: person.createdAt === null ? null : at - person.createdAt, who: mask(row.email), size, level: verdict[size], score: verdict.score + (size === "large" ? rules.weights.largest_size : 0), signals: [...verdict.signals, ...(size === "large" ? ["largest_size"] : [])],
    effect: verdict[size === "small" ? "trialOnSmall" : "trialOnLarge"] ? "trial" : verdict.trialOnSmall ? "small only" : "no trial",
    became: locked.has(row.accountId) ? "abuse" : paid.has(row.accountId) ? "paid" : row.trialRefused ? "card refused" : trialSubs.has(row.id) ? "trial, not paid" : "never started" });
}
const list = [...results.values()], outcomes = ["abuse", "paid", "trial, not paid", "card refused", "never started"], levels = ["low", "medium", "high"];
console.log(`trial risk backtest: ${list.length} accounts opened a first trial checkout in the last ${days} days${dns ? "" : " (no --dns: unusual domains count for nothing)"}`);
console.log(["level".padEnd(8), ...outcomes.map(name => name.padStart(16)), "all".padStart(8)].join(""));
for (const level of levels) { const rows = list.filter(row => row.level === level); console.log([level.padEnd(8), ...outcomes.map(name => String(rows.filter(row => row.became === name).length).padStart(16)), String(rows.length).padStart(8)].join("")); }
const signals = new Map();
for (const row of list) for (const signal of row.signals) signals.set(signal, (signals.get(signal) ?? 0) + 1);
console.log(`signals: ${[...signals].sort((a, b) => b[1] - a[1]).map(([name, n]) => `${name} ${n}`).join(", ") || "none"}`);
console.log(`paying customers above low: ${list.filter(row => row.became === "paid" && row.level !== "low").length}, of them refused a trial: ${list.filter(row => row.became === "paid" && row.effect === "no trial").length}`);
if (youngHours) {
  const hit = list.filter(row => row.size === "large" && row.effect === "trial" && row.ageMs !== null && row.ageMs < youngHours * 3_600_000);
  console.log(`what if accounts under ${youngHours} h old got a trial on the small size only: ${hit.length} more people limited (${outcomes.map(name => `${name} ${hit.filter(row => row.became === name).length}`).join(", ")}); of all ${list.length} accounts, ${list.filter(row => row.size === "large").length} asked for the largest size`);
}
for (const row of list.filter(row => row.level !== "low" || row.became === "abuse").sort((a, b) => b.at - a.at).slice(0, shown)) {
  console.log(`${new Date(row.at).toISOString().slice(0, 16)}  ${row.who.padEnd(16)} ${row.level.padEnd(7)}${String(row.score).padStart(3)}  ${row.effect.padEnd(11)}${row.became.padEnd(16)}${row.signals.join(" ")}`);
}
