#!/usr/bin/env -S node --experimental-strip-types
// Creates or updates the Dodo products that sell each plan as ONE line (plan_pro, plan_team, month and year) and names the
// plain cloud products, so a checkout shows "dusk cloud pro (monthly)" at its full price and no separate licence line.
// Prices come from the billing config (a plan's quote), so the products cannot drift from what the account service charges.
//
//   DUSK_DODO_API_KEY=... DUSK_DODO_MODE=test DUSK_DODO_PRODUCTS='{...}' node scripts/dodo-plan-products.ts [--apply] [--out map.json]
//
//   DUSK_DODO_API_KEY=... DUSK_DODO_PRODUCTS='{...}' node scripts/dodo-plan-products.ts --trials [--days 3] [--apply [--live]] [--out map.json]
//
// --trials makes the products of the paid trial instead (plans.ts TRIAL_PRODUCT_KEYS): each is its plan's own product as dodo has it,
// the same price, tax and add-ons, plus the charge today. The key itself says whether it is a test or a live one. Safe to run again:
// what it made carries its key in its metadata, so it is found even before the map has it. It prints the keys to add.
//
// Dry run unless --apply. DUSK_DODO_MODE=live also needs --live. Prints key, product id and what it did; never the API key.
// The --out file is the full DUSK_DODO_PRODUCTS map (existing ids plus the new ones) to put back in the service's env.
import { writeFileSync } from "node:fs";
import { BILLING_CONFIG, TRIAL_FEE_CENTS, TRIAL_PRODUCT_KEYS } from "../apps/dashboard/server/billing/plans.ts";
import { quote } from "../apps/dashboard/server/billing/pricing.ts";

const args = process.argv.slice(2), apply = args.includes("--apply"), live = args.includes("--live");
const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : null;
if (args.includes("--trials")) { await trials(); process.exit(0); }
const key = process.env.DUSK_DODO_API_KEY, mode = process.env.DUSK_DODO_MODE;
if (!key || (mode !== "test" && mode !== "live")) { console.error("set DUSK_DODO_API_KEY and DUSK_DODO_MODE (test or live)"); process.exit(2); }
if (mode === "live" && !live) { console.error("live mode needs --live"); process.exit(2); }
const map: Record<string, string> = process.env.DUSK_DODO_PRODUCTS ? JSON.parse(process.env.DUSK_DODO_PRODUCTS) : {};
const base = `https://${mode}.dodopayments.com`;
async function call(path: string, method: string, body?: unknown) {
  const response = await fetch(base + path, { method, headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${(await response.text()).slice(0, 200)}`);
  const text = await response.text();
  return text ? JSON.parse(text) as Record<string, any> : null;
}
const price = (cents: number, interval: "month" | "year") => ({ type: "recurring_price", currency: "USD", price: cents, discount: 0, purchasing_power_parity: false, tax_inclusive: false,
  payment_frequency_count: 1, payment_frequency_interval: interval === "month" ? "Month" : "Year", subscription_period_count: 10, subscription_period_interval: "Year" });

// name and what each key is sold as: a plan is its bundle's quote; the cloud-only products keep their own price
const wanted: Array<{ key: string; name: string; cents: number; description: string }> = [];
for (const interval of ["month", "year"] as const) {
  const word = interval === "month" ? "monthly" : "yearly";
  for (const bundle of BILLING_CONFIG.bundles) {
    const total = quote({ ...bundle.cart, interval }, BILLING_CONFIG).totalCents;
    if (bundle.id === "starter") wanted.push({ key: `desktop_shared_s:${interval}`, name: `dusk cloud plus (${word})`, cents: total, description: bundle.highlights.join(". ") });
    if (bundle.id === "pro") wanted.push({ key: `plan_pro:${interval}`, name: `dusk cloud pro (${word})`, cents: total, description: bundle.highlights.join(". ") });
    if (bundle.id === "team") wanted.push({ key: `plan_team:${interval}`, name: `dusk cloud team (${word})`, cents: total, description: bundle.highlights.join(". ") });
  }
}
for (const w of wanted) {
  const id = map[w.key];
  if (!id) {
    console.log(`${w.key}: create "${w.name}" ${w.cents} cents`);
    if (apply) { const made = await call("/products", "POST", { name: w.name, description: w.description, price: price(w.cents, w.key.endsWith(":year") ? "year" : "month"), tax_category: "saas" }); map[w.key] = String(made!.product_id); console.log(`  -> ${map[w.key]}`); }
    continue;
  }
  const have = await call(`/products/${encodeURIComponent(id)}`, "GET");
  const same = have!.name === w.name && have!.price?.price === w.cents && (have!.description ?? "") === w.description;
  console.log(`${w.key}: ${id} ${same ? "ok" : `update to "${w.name}" ${w.cents} cents (was "${have!.name}" ${have!.price?.price})`}`);
  if (!same && apply) await call(`/products/${encodeURIComponent(id)}`, "PATCH", { name: w.name, description: w.description, ...(have!.price?.price === w.cents ? {} : { price: price(w.cents, w.key.endsWith(":year") ? "year" : "month") }) });
}
// the cloud-only products used when a licence is already held keep their price; only their name changes so it never reads as the plan
const renames: Record<string, string> = { "desktop_shared_m": "dusk cloud pro, extra cloud" };
for (const interval of ["month", "year"] as const) for (const [k, label] of Object.entries(renames)) {
  const id = map[`${k}:${interval}`], name = `${label} (${interval === "month" ? "monthly" : "yearly"})`;
  if (!id) continue;
  const have = await call(`/products/${encodeURIComponent(id)}`, "GET");
  console.log(`${k}:${interval}: ${id} ${have!.name === name ? "ok" : `rename to "${name}"`}`);
  if (have!.name !== name && apply) await call(`/products/${encodeURIComponent(id)}`, "PATCH", { name });
}
if (out && apply) { writeFileSync(out, JSON.stringify(map)); console.log(`wrote the product map to ${out}`); }
if (!apply) console.log("dry run: pass --apply to write");

async function trials() {
  const stop = (why: string): never => { console.error(why); process.exit(2); };
  const secret = process.env.DUSK_DODO_API_KEY || stop("set DUSK_DODO_API_KEY"), given = args.includes("--days") ? args[args.indexOf("--days") + 1] : process.env.DUSK_TRIAL_DAYS || "3", days = Number(given);
  if (!Number.isInteger(days) || days < 1 || days > 30) stop("--days must be 1 to 30");
  let ids: Record<string, string> = {};
  try { ids = JSON.parse(process.env.DUSK_DODO_PRODUCTS || "{}") as Record<string, string>; } catch { stop("DUSK_DODO_PRODUCTS is not json"); }
  // a loopback stand-in for both hosts, for tests; anything else is ignored
  const local = /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.DUSK_DODO_FIXTURE ?? "") ? process.env.DUSK_DODO_FIXTURE : null;
  const hosts = { test: local ? `${local}/test` : "https://test.dodopayments.com", live: local ? `${local}/live` : "https://live.dodopayments.com" };
  const ask = (host: string, path: string, method = "GET", body?: unknown) => fetch(host + path, { method, redirect: "error", signal: AbortSignal.timeout(20_000), headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const works = async (host: string) => { const answer = await ask(host, "/products?page_size=1"); await answer.body?.cancel(); if (answer.ok) return true; if (answer.status === 401 || answer.status === 403) return false; throw new Error(`${host}: ${answer.status}`); };
  const [test, real] = await Promise.all([works(hosts.test), works(hosts.live)]);
  if (test === real) stop(test ? "the key works in both modes, so which one is meant can't be told" : "dodo takes this key in neither mode");
  const found = real ? "live" : "test", host = hosts[found];
  console.log(`the key is a ${found} key`);
  if (process.env.DUSK_DODO_MODE && process.env.DUSK_DODO_MODE !== found) stop(`DUSK_DODO_MODE says ${process.env.DUSK_DODO_MODE}: nothing was done`);
  if (apply && found === "live" && !live) stop("writing with a live key needs --live too");
  async function read(path: string, method = "GET", body?: unknown) {
    const answer = await ask(host, path, method, body), text = await answer.text();
    if (!answer.ok) throw new Error(`${method} ${path}: ${answer.status} ${text.slice(0, 200)}`);
    return (text ? JSON.parse(text) : null) as Record<string, any> | null;
  }
  // an id pasted under the wrong key would turn a real plan's product into a trial one: every trial id is its own, checked before anything is written
  const plans = new Map(Object.entries(ids).filter(([name]) => !(TRIAL_PRODUCT_KEYS as readonly string[]).includes(name)).map(([name, id]) => [id, name])), seen = new Map<string, string>();
  const ownId = (name: string, id: string) => { const other = plans.get(id) ?? (seen.get(id) !== name ? seen.get(id) : undefined); if (other) stop(`${name}: ${id} is also ${other}. nothing was written`); seen.set(id, name); };
  for (const own of TRIAL_PRODUCT_KEYS) if (ids[own]) ownId(own, ids[own]);
  const made = new Map<string, string>();
  for (let page = 0; page < 50; page++) {
    const items = ((await read(`/products?page_size=100&page_number=${page}`))!.items ?? []) as Array<{ product_id: string; metadata?: Record<string, unknown> }>;
    for (const item of items) { const own = item.metadata?.dusk_key; if (typeof own === "string") { if (made.has(own)) stop(`two products say they are ${own}: ${made.get(own)} and ${item.product_id}. archive one`); made.set(own, item.product_id); } }
    if (items.length < 100) break;
  }
  for (const own of TRIAL_PRODUCT_KEYS) if (!ids[own] && made.has(own)) ownId(own, made.get(own)!);
  const add: Record<string, string> = {}, list = (value: unknown) => JSON.stringify([...(Array.isArray(value) ? value as string[] : [])].sort());
  for (const own of TRIAL_PRODUCT_KEYS) {
    const from = own.slice("trial_".length), source = ids[from];
    if (!source) stop(`${own}: DUSK_DODO_PRODUCTS has no ${from} to copy`);
    const plan = (await read(`/products/${encodeURIComponent(source!)}`))!;
    if (plan.price?.type !== "recurring_price") stop(`${from}: ${source} is not a subscription product`);
    // dodo works trial_type out from the rest and answers its own word
    const { trial_type: _type, ...price } = plan.price;
    const want = { name: plan.name as string, description: (plan.description ?? null) as string | null, tax_category: plan.tax_category as string, addons: (plan.addons ?? []) as string[],
      price: { ...price, trial_period_days: days, trial_amount: TRIAL_FEE_CENTS, trial_apply_discounts: false }, metadata: { ...plan.metadata, dusk_key: own } };
    const known = ids[own] ?? made.get(own);
    if (!known) {
      console.log(`${own}: create "${want.name}", ${want.price.price} cents as ${from}, ${TRIAL_FEE_CENTS} cents today for ${days} days`);
      if (apply) { add[own] = String((await read("/products", "POST", want))!.product_id); console.log(`  -> ${add[own]}`); }
      continue;
    }
    const have = (await read(`/products/${encodeURIComponent(known)}`))!;
    // the plan's own fields decide; whatever else dodo adds to a price by itself is left alone
    const same = Object.entries(want.price).every(([field, value]) => JSON.stringify(have.price?.[field] ?? null) === JSON.stringify(value ?? null)) && have.name === want.name && (have.description ?? null) === want.description
      && have.tax_category === want.tax_category && list(have.addons) === list(want.addons) && have.metadata?.dusk_key === own;
    console.log(`${own}: ${known} ${same ? "ok" : `update to match ${from}`}`);
    if (!same && apply) await read(`/products/${encodeURIComponent(known)}`, "PATCH", want);
    if (ids[own] !== known) add[own] = known;
  }
  if (Object.keys(add).length) console.log(`add these to the ${found} DUSK_DODO_PRODUCTS (ids, no secret):\n${JSON.stringify(add, null, 2)}`);
  else if (apply) console.log("DUSK_DODO_PRODUCTS already has them all");
  if (out && apply) { writeFileSync(out, JSON.stringify({ ...ids, ...add })); console.log(`wrote the whole product map to ${out}`); }
  if (!apply) console.log(`dry run: pass --apply${found === "live" ? " --live" : ""} to write`);
}
