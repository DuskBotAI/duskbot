import { describe, expect, it, vi } from "vitest";
import { createClientActivity } from "./client-activity.ts";
import { countTraits, type GroupTrial } from "./trial-guard.ts";
import { isCaught, knownMail, ORDINARY_SIGNALS, personKeys, traitKeys, TRIAL_RULES, trialRules, trialSignals, trialVerdict } from "./trial-risk.ts";
import type { ClientFacts, Trait, TrialPerson } from "./trial-risk.ts";
import { nextLook, noteWork, useScore, useSignals } from "./trial-use.ts";
import type { MachineUse, UseInput, UseLook, UseSplit } from "./trial-use.ts";

const NOW = Date.UTC(2026, 11, 28, 12), MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, rules = TRIAL_RULES;
const unseen: ClientFacts = { seen: false, app: false, bots: false }, seen: ClientFacts = { seen: true, app: true, bots: false }, unknown: ClientFacts = { seen: null, app: null, bots: null };

describe("how a trial starts", () => {
  const secret = Buffer.alloc(32, 7);
  const start = (extra: Partial<TrialPerson>, email = "maria@gmail.com", caught: Trait[] = []) => {
    const who: TrialPerson = { accountId: "acct_1", email, createdAt: NOW - MINUTE, identities: [], address: null, device: null, mail: knownMail(email.split("@")[1]!), ...extra };
    return trialVerdict(trialSignals(who, personKeys(secret, who), { at: NOW, checkouts: [], invoices: [], checks: [], blocked: new Set(), caught }, rules), rules);
  };
  it("refuses a script: nobody seen, an email code and a checkout a minute later, on either size", () => {
    expect(start({ client: unseen })).toMatchObject({ score: 7, trialOnSmall: false, trialOnLarge: false, signals: ["fresh_account", "no_client_activity", "quick_checkout", "email_signup", "scripted_signup"] });
  });
  it.each<[string, Partial<TrialPerson>, string?]>([
    ["blocked analytics, a google sign-in, a checkout within a minute", { client: unseen, identities: ["google:1"] }],
    ["blocked analytics, an email code, ten minutes of reading first", { client: unseen, createdAt: NOW - 10 * MINUTE }],
    ["blocked analytics on a domain of their own, half an hour in", { client: unseen, createdAt: NOW - 40 * MINUTE, mail: { kind: "own", server: null } }, "ana@verve.family"],
    ["an email code and a checkout within a minute, seen on the page", { client: seen }],
    ["analytics turned off, so nothing is known", { client: unknown }],
    ["an app that never sent anything, seen on the page", { client: { ...seen, app: false }, desktop: true }],
  ])("%s still starts a trial", (_name, extra, email) => { expect(start(extra, email).trialOnSmall).toBe(true); });
  it("missing analytics never reach the line, whatever ordinary facts join them, unless all three of a script's facts hold", () => {
    const small = ORDINARY_SIGNALS.filter(signal => signal !== "largest_size");
    expect(trialVerdict([...small, "no_client_activity"], rules).trialOnSmall).toBe(true);
  });
  it("a caught trait refuses nobody alone, and does with an account nobody was ever seen on", () => {
    const old = { createdAt: NOW - 10 * MINUTE };
    for (const trait of ["card", "device", "domain"] as const) expect(start({ client: seen, ...old }, undefined, [trait]).trialOnSmall).toBe(true);
    expect(start({ client: unseen, ...old }, undefined, ["device"])).toMatchObject({ trialOnSmall: false });
  });
});

describe("a trait several trials share", () => {
  const trials = (n: number, blocked: number, email = (i: number) => `person${i}@gmail.com`): GroupTrial[] => Array.from({ length: n }, (_, i) => ({ accountId: `a${i}`, email: email(i), card: { key: `k${i}`, type: "credit", country: "XX", network: "visa" }, blocked: i < blocked }));
  const named = (n: number, name: string) => new Map(Array.from({ length: n }, (_, i) => [`a${i}`, [traitKeys.device({ name, platform: "linux" })!]] as const));
  it("is caught at three blocked and at least half, never on a common name with 3 blocked of 40", () => {
    const of = (n: number, blocked: number) => isCaught(countTraits(trials(n, blocked), named(n, "kitchen-box")).get("device linux kitchen-box"), rules);
    expect([of(40, 3), of(7, 3), of(6, 3), of(3, 3), of(2, 2), of(100, 49), of(100, 50)]).toEqual([false, false, true, true, false, false, true]);
  });
  it("counts people, not sign-ins or trials, and never links half a card group, an unnamed device or a common mail provider", () => {
    const row = trials(1, 1)[0]!, counts = countTraits([row, row, row], new Map([["a0", ["device linux kitchen-box", "device linux kitchen-box"]]]));
    expect(counts.get("device linux kitchen-box")).toEqual({ trials: 1, blocked: 1 }); expect(counts.get("card xx visa credit")).toEqual({ trials: 1, blocked: 1 });
    expect([...counts.keys()].some(key => key.startsWith("domain"))).toBe(false);
    expect([traitKeys.card({ country: "XX", type: "credit" }), traitKeys.device({ name: " ", platform: "linux" }), traitKeys.domain("a@hotmail.co.uk")]).toEqual([null, null, null]);
    expect(countTraits(trials(4, 3, i => `u${i}@odd-place.example`), new Map()).get("domain odd-place.example")).toEqual({ trials: 4, blocked: 3 });
  });
});

const CORES = 2;
/** a machine whose windows are `percent` busy with `by`, and the rest of the named shares idle */
function machine(percent: number, extra: Partial<MachineUse> & { by?: keyof UseSplit; hourPercent?: number | null } = {}): MachineUse {
  const { by = "other", hourPercent = null, ...rest } = extra, at = rest.at ?? NOW;
  const window = (minutes: number, share: number) => ({ from: at - minutes * MINUTE, to: at, seconds: { home: 5, bots: 0, docker: 0, browser: 0, other: 0, [by]: share / 100 * minutes * 60 * CORES } });
  return { serverId: "m1", at, cores: CORES, tenMinutes: window(10, percent), hour: hourPercent === null ? null : window(60, hourPercent),
    top: { seconds: percent / 100 * 600 * CORES, cores: 1, memoryMb: 300, orphan: true, longConnection: true }, ...rest };
}
const input = (extra: Partial<UseInput> = {}): UseInput => ({ use: machine(45), at: NOW, work: { readAt: NOW, workAt: null, upkeepAt: null }, upSince: NOW - 11 * MINUTE, createdAt: NOW - 15 * MINUTE, client: unseen, desktop: true, signup: "low", caught: false, ...extra });
const pauses = (given: UseInput) => { const signals = useSignals(given, rules); return { signals, score: useScore(signals, rules), over: signals.includes("unexplained_use") && useScore(signals, rules) >= rules.use.line }; };

describe("what a running trial's machine does", () => {
  it("puts a hidden miner over the line at its first full ten minutes, and needs two looks in a row", () => {
    expect(pauses(input())).toMatchObject({ score: 15, over: true, signals: ["unexplained_use", "detached_program", "long_connection", "no_bot_turn", "no_client_activity"] });
    let look: UseLook | undefined; const over: number[] = [];
    for (let n = 0; n < 4; n++) { const at = NOW + n * MINUTE, busy = n === 2 ? 3 : 45; look = nextLook(look, "c1", input({ at, use: machine(busy, { at }), work: { readAt: at, workAt: null, upkeepAt: null } }), rules)!; over.push(look.over); }
    expect(over).toEqual([1, 2, 0, 1]);
    expect(nextLook(look, "c1", input({ at: look!.at + 5_000, use: machine(45, { at: look!.at + 5_000 }) }), rules)).toBeNull();
    expect(nextLook({ ...look!, over: 1 }, "c1", input({ at: NOW + HOUR, use: machine(45, { at: NOW + HOUR }), work: { readAt: NOW + HOUR, workAt: null, upkeepAt: null } }), rules)!.over).toBe(1);
    expect(nextLook({ ...look!, over: 1 }, "c2", input({ at: NOW + 5 * MINUTE, use: machine(45, { at: NOW + 5 * MINUTE }) }), rules)!.over).toBe(1);
  });
  it("one that opened our page is over the line once the hour, its sign-up and its device name join", () => {
    const paged = { client: { ...seen, app: false } };
    expect(pauses(input(paged)).over).toBe(false);
    expect(pauses(input({ ...paged, upSince: NOW - 2 * HOUR, use: machine(45, { hourPercent: 40 }), signup: "medium", caught: true })).over).toBe(true);
  });
  const hours = { upSince: NOW - 3 * HOUR, createdAt: NOW - DAY, use: machine(95, { hourPercent: 95 }) };
  const worst = { client: { ...unseen }, signup: "medium" as const, caught: true };
  it.each<[string, Partial<UseInput>]>([
    ["a build a bot is running", { work: { readAt: NOW, workAt: NOW - MINUTE, upkeepAt: null } }],
    ["an import a bot started two hours ago and left running, with a long connection", { work: { readAt: NOW, workAt: NOW - 2 * HOUR, upkeepAt: null } }],
    ["a video job from yesterday evening", { work: { readAt: NOW, workAt: NOW - 14 * HOUR, upkeepAt: null } }],
    ["work whose turn only the account's own counts remember", { client: { ...unseen, bots: true } }],
    ["an app update", { work: { readAt: NOW, workAt: null, upkeepAt: NOW - 5 * MINUTE } }],
    ["a browser a bot drives", { use: machine(95, { by: "browser", hourPercent: 95 }) }],
    ["a bot's own programs", { use: machine(95, { by: "bots", hourPercent: 95 }) }],
    ["an idle cloud nobody came back to", { use: machine(4, { hourPercent: 4 }) }],
    ["a home that says nothing", { work: null }],
    ["a home that stopped answering", { work: { readAt: NOW - 11 * MINUTE, workAt: null, upkeepAt: null } }],
    ["a window from before the machine was up", { upSince: NOW - 5 * MINUTE }],
    ["half a window", { use: { ...machine(95), tenMinutes: { ...machine(95).tenMinutes!, from: NOW - 4 * MINUTE } } }],
  ])("never pauses %s, even with everything else against it", (_name, extra) => { expect(pauses(input({ ...hours, ...worst, ...extra })).over).toBe(false); });
  it("nothing without the machine's use scores, and unknown analytics count for nothing", () => {
    expect(useSignals(input({ ...worst, signup: "high", use: machine(19) }), rules)).toEqual([]);
    expect(pauses(input({ client: unknown }))).toMatchObject({ over: false });
  });
  it("reads the home's busy words, not its transfers, as work", () => {
    const quiet = noteWork(null, ["recent-activity", "focus", "just-woke", "maintenance"], NOW);
    expect(quiet).toEqual({ readAt: NOW, workAt: null, upkeepAt: NOW });
    expect(noteWork(quiet, ["job"], NOW + MINUTE)).toEqual({ readAt: NOW + MINUTE, workAt: NOW + MINUTE, upkeepAt: NOW });
  });
  it("refuses a table where the machine, or the machine and missing analytics, would pause anyone", () => {
    for (const bad of [{ use: { line: 12 } }, { use: { weights: { no_bot_turn: 15 } } }, { use: { looks: 0 } }, { use: { busyPercent: 0 } }, { caught: { blocked: 0 } }, { use: { nope: 1 } }]) expect(() => trialRules(JSON.stringify(bad)), JSON.stringify(bad)).toThrow("DUSK_TRIAL_RULES");
    expect(trialRules(JSON.stringify({ use: { line: 16, turnHours: 6 } })).use).toMatchObject({ line: 16, turnHours: 6, looks: 2 });
  });
});

describe("whether anyone was ever seen", () => {
  const log: Array<{ name: string; accountId?: string }> = [];
  const make = (extra: Partial<Parameters<typeof createClientActivity>[0]> = {}) => { let time = NOW; const events = vi.fn(async (q: { accountId?: string; name?: string }) => log.filter(row => (!q.accountId || row.accountId === q.accountId) && (!q.name || row.name === q.name)));
    return { events, advance: (ms: number) => { time += ms; }, client: createClientActivity({ events, optedOut: () => false, bots: () => false, now: () => time, ...extra }) }; };
  it("tells a person from the service's own events, and an event just in from an old read", async () => {
    log.splice(0, 9, { name: "page_view" }, { name: "signup", accountId: "a" }, { name: "app_paired", accountId: "a" }, { name: "cloud_state", accountId: "a" }, { name: "page_view", accountId: "b" });
    const f = make();
    expect(f.client.peek("a")).toEqual({ seen: null, app: null, bots: false });
    await f.client.ready("a"); await f.client.ready("b");
    expect(f.client.peek("a")).toEqual(unseen); expect(f.client.peek("b")).toEqual({ seen: true, app: false, bots: false });
    f.client.saw("sign_in", "a"); expect(f.client.peek("a").seen).toBe(false);
    f.client.saw("app_open", "a"); expect(f.client.peek("a")).toMatchObject({ seen: true, app: true });
    f.advance(DAY); expect(f.client.peek("a").seen).toBe(true); expect(f.client.peek("b")).toMatchObject({ seen: true, app: null });
  });
  it("knows nothing of an account that turned analytics off, while analytics is down, or when a read fails or hangs", async () => {
    log.splice(0, 9, { name: "page_view" });
    const off = make({ optedOut: () => true }); await off.client.ready("a"); expect(off.client.peek("a").seen).toBeNull(); expect(off.events).not.toHaveBeenCalled();
    log.splice(0, 9); const down = make(); await down.client.ready("a"); expect(down.client.peek("a").seen).toBeNull();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const failing = make({ events: async () => { throw new Error("database down"); } }); await failing.client.ready("a"); expect(failing.client.peek("a").seen).toBeNull(); expect(warn).toHaveBeenCalled(); warn.mockRestore();
    const hanging = make({ events: () => new Promise(() => {}) }), began = Date.now(); await hanging.client.ready("a"); expect(Date.now() - began).toBeLessThan(1500); expect(hanging.client.peek("a").seen).toBeNull();
  });
});
