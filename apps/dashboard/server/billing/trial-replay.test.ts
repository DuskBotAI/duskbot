import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, it } from "vitest";

const script = fileURLToPath(new URL("../../scripts/trial-risk-replay.mjs", import.meta.url)), HOUR = 3_600_000, dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

interface One { miner?: boolean; seen?: boolean; google?: boolean; app?: boolean; waitMs: number; busy: number; turns?: number; paid?: boolean; device?: string; plan?: string; blockedAfterMs?: number; email?: string }
/** a data folder of these accounts, one after another; two hours of other people's page views sit under all of it unless `quiet` */
function folder(people: One[], everyMs: number, quiet = false) {
  const dir = mkdtempSync(join(tmpdir(), "dusk-replay-")); dirs.push(dir);
  const base = Date.now() - people.length * everyMs - HOUR, rows = { accounts: [] as object[], identities: [] as object[], sessions: [] as object[], checkouts: [] as object[], subscriptions: [] as object[], invoices: [] as object[], clouds: [] as object[], activity: [] as object[], turns: [] as object[], blocks: [] as object[], active: [] as object[] };
  people.forEach((o, n) => {
    const id = `acct_${n}`, at = base + n * everyMs, start = at + o.waitMs, email = o.email ?? `person${"abcdefghij"[n % 10]}${n}x@gmail.com`;
    rows.accounts.push({ id, email, createdAt: at, ...(o.app ? { signedUpFrom: { at } } : {}) }); if (o.google) rows.identities.push({ accountId: id, provider: "google", subject: `s${n}` });
    // a miner's desktop session comes after the checkout, a person's app is there before it
    if (o.device) rows.sessions.push({ accountId: id, kind: "desktop", name: o.device, platform: "linux", createdAt: o.app ? at : start + 60_000 });
    rows.checkouts.push({ id: `chk_${n}`, accountId: id, email, trialDays: 3, createdAt: start, cart: { desktop: { kind: o.plan ?? "shared_s" } }, card: { key: `k${n}`, country: "XX", type: "credit" } });
    rows.subscriptions.push({ id: `sub_${n}`, accountId: id, checkoutId: `chk_${n}`, cloudId: `c_${n}`, trialEndsAt: start + 72 * HOUR, createdAt: start });
    rows.clouds.push({ id: `c_${n}`, accountId: id, subscriptionId: `sub_${n}`, suspended: o.miner ? "abuse" : null, updatedAt: start, managed: { pools: { cpu: { busy: o.busy, total: 100 } } } });
    if (o.miner) rows.blocks.push({ cloudId: `c_${n}`, at: start + (o.blockedAfterMs ?? HOUR / 2) });
    if (o.seen) rows.activity.push({ accountId: id, person: at + 1000, app: at + 2000 }); if (o.turns) rows.turns.push({ accountId: id, turns: o.turns }); if (o.paid) rows.invoices.push({ accountId: id, status: "paid", amountCents: 2000, createdAt: start + HOUR });
  });
  for (let minute = Math.floor(base / 60_000) - 20; minute < Date.now() / 60_000; minute += 5) for (let n = 0; n < (quiet ? 1 : 3); n++) rows.active.push({ accountId: `acct_reader${n}`, minute });
  const write = (name: string, value: object) => writeFileSync(join(dir, name), JSON.stringify(value));
  write("billing.json", { checkouts: rows.checkouts, subscriptions: rows.subscriptions, invoices: rows.invoices }); write("auth.json", { accounts: rows.accounts, identities: rows.identities, sessions: rows.sessions }); write("clouds.json", { clouds: rows.clouds });
  for (const name of ["activity", "turns", "blocks", "active"] as const) write(`${name}.json`, rows[name]);
  return dir;
}
const run = (dir: string, ...extra: string[]) => execFileSync(process.execPath, [script, "--folder", dir, ...extra], { encoding: "utf8", env: { PATH: process.env.PATH } });
/** a row of the table under `title`: miner, paid, used, idle */
const row = (out: string, title: string, name: string) => { const table = out.split("\n\n").find(part => part.startsWith(title))!; return new RegExp(`^${name} +(\\d+) +(\\d+) +(\\d+) +(\\d+)$`, "m").exec(table)?.slice(1).map(Number) ?? null; };
const WEB = "gate A, people who came from the web", APP = "gate A, people who came through an app";

it("replays gate A as it would have run, app sign-ups apart, writes nothing and names nobody", () => {
  const miners: One[] = Array.from({ length: 10 }, (_, n) => ({ miner: true, seen: n === 9, waitMs: 60_000, busy: 40, device: "kitchen-box", ...(n < 2 ? { email: ["qu.ilt.er@gmail.com", "q1u2i3@quilt.example"][n]! } : {}) }));
  const dir = folder([...miners, { seen: true, google: true, waitMs: HOUR, busy: 3, turns: 9, paid: true }, { seen: true, waitMs: 90_000, busy: 60, turns: 4 }, { seen: true, google: true, waitMs: HOUR, busy: 5 }, { google: true, waitMs: HOUR, busy: 80, turns: 2 },
    // new in the released desktop app: the checkout opens right after the code, before any event of theirs
    { app: true, device: "marias-laptop", waitMs: 2_000, busy: 3, turns: 5, paid: true }, { app: true, device: "toms-laptop", waitMs: 2_000, busy: 3, turns: 5, plan: "shared_m" }], HOUR);
  const before = readdirSync(dir).map(name => readFileSync(join(dir, name), "utf8")), out = run(dir);
  expect(out).toContain("16 accounts started a trial checkout and 16 trial clouds");
  // the first five are what turns the attack on
  expect(row(out, WEB, "no trial")).toEqual([4, 0, 0, 0]); expect(row(out, WEB, "trial")).toEqual([6, 1, 2, 1]);
  expect(row(out, APP, "trial")).toEqual([0, 1, 1, 0]); expect(row(out, APP, "no trial")).toEqual([0, 0, 0, 0]); expect(row(out, APP, "small only")).toEqual([0, 0, 0, 0]);
  expect(row(out, "gate A, facts that counted", "scripted_signup")).toEqual([4, 0, 0, 0]);
  // what the last version of these rules would have done to them can't hide here
  expect(row(out, "silent facts true of people from an app", "scripted_signup")).toEqual([0, 1, 1, 0]); expect(row(out, "silent facts true of people from the web", "no_client_activity")).toEqual([9, 0, 1, 0]);
  expect(row(out, "gate B", "paused, at most")).toEqual([9, 0, 0, 0]);
  expect(row(out, "how the address looks", "odd_dots")).toEqual([1, 0, 0, 0]); expect(row(out, "how the address looks", "made_up_name")).toEqual([1, 0, 0, 0]);
  expect(run(dir, "--card-any-network")).toContain("gate A");
  expect(out).not.toMatch(/person\w|gmail|quilt|acct_|kitchen|laptop|XX/);
  expect(readdirSync(dir).map(name => readFileSync(join(dir, name), "utf8"))).toEqual(before);
  expect(readFileSync(script, "utf8")).not.toMatch(/\.(?:insert|update|replace|delete|bulk|create|drop|findOneAnd)\w*\(/);
});

it("on accounts shaped like the miners of late december stops nearly all once five were blocked, and nobody else", () => {
  // web session only; nobody seen on 84%, an email code on 88%, a checkout within two minutes on 98%, one every two and a half minutes
  const all: One[] = [];
  for (let n = 0; n < 150; n++) {
    all.push({ miner: true, seen: n % 25 < 4, google: n % 25 >= 22, waitMs: n % 50 === 49 ? 5 * 60_000 : 60_000, busy: 40, device: "kitchen-box", blockedAfterMs: 12 * 60_000 });
    if (n % 3 === 0) all.push(n % 2 ? { app: true, device: `box-of-${n}`, waitMs: 2_000, busy: 4, turns: 3, plan: "shared_m" } : { seen: true, google: n % 4 === 0, waitMs: n % 12 ? 60_000 : HOUR / 2, busy: 4, turns: 3, paid: n % 5 === 0 });
  }
  const out = run(folder(all, 150_000)), stopped = row(out, WEB, "no trial")!;
  expect(stopped[0]).toBeGreaterThan(90); expect(stopped.slice(1)).toEqual([0, 0, 0]);
  for (const title of [WEB, APP]) for (const name of ["small only", "no trial, by card"]) expect(row(out, title, name)!.slice(1)).toEqual([0, 0, 0]);
  expect(row(out, APP, "no trial")).toEqual([0, 0, 0, 0]);
  // with analytics as good as down, silence means nothing and everybody starts
  expect(row(run(folder(all, 150_000, true)), WEB, "no trial")).toEqual([0, 0, 0, 0]);
});
