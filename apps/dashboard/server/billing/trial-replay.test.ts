import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";

const script = new URL("../../scripts/trial-risk-replay.mjs", import.meta.url), HOUR = 3_600_000, dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

/** ten miners, one of whom opened a page, then a person who paid, one who used a bot, one who left it idle and one with blocked analytics building for hours */
function folder() {
  const dir = mkdtempSync(join(tmpdir(), "dusk-replay-")); dirs.push(dir);
  const base = Date.now() - 48 * HOUR, rows = { accounts: [] as object[], identities: [] as object[], sessions: [] as object[], checkouts: [] as object[], subscriptions: [] as object[], invoices: [] as object[], clouds: [] as object[], activity: [] as object[], turns: [] as object[] };
  const add = (n: number, o: { miner?: boolean; seen?: boolean; google?: boolean; waitMs: number; busy: number; turns?: number; paid?: boolean; device?: string }) => {
    const id = `acct_${n}`, at = base + n * HOUR, start = at + o.waitMs;
    rows.accounts.push({ id, email: `person.${n}x@gmail.com`, createdAt: at }); if (o.google) rows.identities.push({ accountId: id, provider: "google", subject: `s${n}` });
    if (o.device) rows.sessions.push({ accountId: id, kind: "desktop", name: o.device, platform: "linux" });
    rows.checkouts.push({ id: `chk_${n}`, accountId: id, email: `person.${n}x@gmail.com`, trialDays: 3, createdAt: start, cart: { desktop: { kind: "shared_s" } }, card: { key: `k${n}`, country: "XX", type: "credit" } });
    rows.subscriptions.push({ id: `sub_${n}`, accountId: id, checkoutId: `chk_${n}`, cloudId: `c_${n}`, trialEndsAt: start + 72 * HOUR, createdAt: start });
    rows.clouds.push({ id: `c_${n}`, accountId: id, subscriptionId: `sub_${n}`, suspended: o.miner ? "abuse" : null, updatedAt: start + HOUR / 2, managed: { pools: { cpu: { busy: o.busy, total: 100 } } } });
    if (o.seen) rows.activity.push({ accountId: id, person: at + 1000, app: at + 2000 }); if (o.turns) rows.turns.push({ accountId: id, turns: o.turns }); if (o.paid) rows.invoices.push({ accountId: id, status: "paid", amountCents: 2000, createdAt: start + HOUR });
  };
  for (let n = 0; n < 10; n++) add(n, { miner: true, seen: n === 9, waitMs: 60_000, busy: 40, device: "kitchen-box" });
  add(10, { seen: true, google: true, waitMs: HOUR, busy: 3, turns: 9, paid: true }); add(11, { seen: true, waitMs: 90_000, busy: 60, turns: 4 }); add(12, { seen: true, google: true, waitMs: HOUR, busy: 5 }); add(13, { google: true, waitMs: HOUR, busy: 80, turns: 2 });
  writeFileSync(join(dir, "billing.json"), JSON.stringify({ checkouts: rows.checkouts, subscriptions: rows.subscriptions, invoices: rows.invoices })); writeFileSync(join(dir, "auth.json"), JSON.stringify({ accounts: rows.accounts, identities: rows.identities, sessions: rows.sessions }));
  writeFileSync(join(dir, "clouds.json"), JSON.stringify({ clouds: rows.clouds })); writeFileSync(join(dir, "activity.json"), JSON.stringify(rows.activity)); writeFileSync(join(dir, "turns.json"), JSON.stringify(rows.turns));
  return dir;
}
it("counts the miners both gates stop and who else they touch, writes nothing and names nobody", () => {
  const dir = folder(), before = readdirSync(dir).map(name => readFileSync(join(dir, name), "utf8"));
  const run = (...extra: string[]) => execFileSync(process.execPath, [script.pathname, "--folder", dir, ...extra], { encoding: "utf8", env: { PATH: process.env.PATH } });
  const out = run(), row = (name: string, text = out) => new RegExp(`^${name} +(\\d+) +(\\d+) +(\\d+) +(\\d+)$`, "m").exec(text)!.slice(1).map(Number);
  expect(out).toContain("14 accounts started a trial checkout and 14 trial clouds"); expect(row("no trial")).toEqual([9, 0, 0, 0]); expect(row("trial")).toEqual([1, 1, 2, 1]);
  expect(row("paused, at most")).toEqual([9, 0, 0, 0]); expect(row("caught_device")).toEqual([7, 0, 0, 0]);
  // the miner who opened a page shares its card's kind and its device name with the others
  expect(row("no trial, by card", run("--card-any-network"))).toEqual([1, 0, 0, 0]); expect(row("caught_card", run("--card-any-network"))[0]).toBeGreaterThan(0);
  expect(out).not.toMatch(/person|gmail|acct_|kitchen|XX/);
  expect(readdirSync(dir).map(name => readFileSync(join(dir, name), "utf8"))).toEqual(before);
  expect(readFileSync(script, "utf8")).not.toMatch(/\.(?:insert|update|replace|delete|bulk|create|drop|findOneAnd)\w*\(/);
});
