import { describe, expect, it, vi } from "vitest";
import { createClientActivity } from "./client-activity.ts";
import { countTraits, type GroupTrial } from "./trial-guard.ts";
import { isCaught, knownMail, madeUpName, oddDots, ORDINARY_SIGNALS, personKeys, traitKeys, TRIAL_RULES, trialRules, trialUseMode, trialSignals, trialVerdict } from "./trial-risk.ts";
import type { ClientFacts, Trait, TrialPerson } from "./trial-risk.ts";
import { nextLook, noteWork, overLine, useScore, useSignals } from "./trial-use.ts";
import type { MachineUse, UseInput, UseLook, UseSplit } from "./trial-use.ts";

const NOW = Date.UTC(2026, 11, 28, 12), MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, rules = TRIAL_RULES;
const unseen: ClientFacts = { seen: false, app: false, bots: false }, seen: ClientFacts = { seen: true, app: true, bots: false }, unknown: ClientFacts = { seen: null, app: null, bots: null };

describe("how a trial starts", () => {
  const secret = Buffer.alloc(32, 7);
  const start = (extra: Partial<TrialPerson>, email = "maria@gmail.com", caught: Trait[] = [], context = { attack: true, known: false }) => {
    const who: TrialPerson = { accountId: "acct_1", email, createdAt: NOW - MINUTE, identities: [], address: null, device: null, mail: knownMail(email.split("@")[1]!), ...extra };
    return trialVerdict(trialSignals(who, personKeys(secret, who), { at: NOW, checkouts: [], invoices: [], checks: [], blocked: new Set(), caught }, rules), rules, context);
  };
  const quietTimes = { attack: false, known: false }, attack = { attack: true, known: false };
  const all = { createdAt: NOW - MINUTE, unseen: true };
  it("in an attack refuses a script: nobody seen, an email code and a checkout a minute later, on either size", () => {
    expect(start(all)).toMatchObject({ score: 7, uncounted: [], trialOnSmall: false, trialOnLarge: false, signals: ["fresh_account", "no_client_activity", "quick_checkout", "email_signup", "scripted_signup"] });
  });
  it("in quiet times the same facts are recorded and cost nothing, on either size", () => {
    expect(start(all, undefined, [], quietTimes)).toMatchObject({ score: 1, trialOnSmall: true, trialOnLarge: true, uncounted: ["no_client_activity", "quick_checkout", "email_signup", "scripted_signup"] });
    for (const trait of ["card", "device", "domain"] as const) expect(start(all, undefined, [trait], quietTimes)).toMatchObject({ score: 1, trialOnLarge: true });
  });
  it.each<[string, Partial<TrialPerson>, string?]>([
    ["blocked analytics, a google sign-in, a checkout within a minute", { unseen: true, identities: ["google:1"] }],
    ["blocked analytics, an email code, ten minutes of reading first", { unseen: true, createdAt: NOW - 10 * MINUTE }],
    ["blocked analytics on a domain of their own, half an hour in", { unseen: true, createdAt: NOW - 40 * MINUTE, mail: { kind: "own", server: null } }, "ana@verve.family"],
    ["an email code and a checkout within a minute, seen or not known", {}],
  ])("%s still starts a trial in an attack", (_name, extra, email) => { expect(start(extra, email, [], attack).trialOnSmall).toBe(true); });
  it("in an attack an unseen person who took their time keeps the trial on every size", () => {
    expect(start({ unseen: true, createdAt: NOW - 5 * MINUTE })).toMatchObject({ score: 1, trialOnSmall: true, trialOnLarge: true, uncounted: ["no_client_activity", "email_signup"] });
    expect(start({ unseen: true, identities: ["google:1"] }, undefined, [], { attack: true, known: true })).toMatchObject({ score: 1, trialOnLarge: true });
  });
  it("missing analytics never reach the line, whatever ordinary facts join them, unless all three of a script's facts hold", () => {
    const small = ORDINARY_SIGNALS.filter(signal => signal !== "largest_size");
    expect(trialVerdict([...small, "no_client_activity"], rules).trialOnSmall).toBe(true);
  });
  it("every trait at once refuses nobody who was seen, is not known or signed in with google, and does an unseen account", () => {
    const old = { createdAt: NOW - 10 * MINUTE }, every: Trait[] = ["card", "device", "domain"];
    expect(start(old, undefined, every)).toMatchObject({ score: 1, trialOnLarge: true });
    expect(start({ ...old, mail: { kind: "own", server: null } }, "ana@verve.family", every).trialOnSmall).toBe(true);
    expect(start({ ...old, unseen: true, identities: ["google:1"] }, undefined, every, { attack: true, known: true }).trialOnSmall).toBe(true);
    expect(start({ ...old, unseen: true }, undefined, ["device"])).toMatchObject({ trialOnSmall: false });
  });
  it("reads odd dots in gmail names and names that look made up, and nothing into ordinary ones", () => {
    for (const email of ["m.a.khan@gmail.com", "li.na@gmail.com", "qu.i.l.t@googlemail.com", "quil.t+one@gmail.com"]) expect([email, oddDots(email)]).toEqual([email, true]);
    for (const email of ["maria.lopez@gmail.com", "marialopez@gmail.com", "maria+a.b@gmail.com", "li.na@outlook.com", "li.na@verve.family"]) expect([email, oddDots(email)]).toEqual([email, false]);
    for (const email of ["a1b2c@verve.family", "x9-k2_m@verve.family", "7ab3@verve.family"]) expect([email, madeUpName(email)]).toEqual([email, true]);
    for (const email of ["ana@verve.family", "ana2024@verve.family", "2ana@verve.family", "r2d@verve.family", "a1b2c3@gmail.com", "x7k2p9@privaterelay.appleid.com", "s1a2b3@cs.ox.ac.uk", "a1b2c3@qq.com"]) expect([email, madeUpName(email)]).toEqual([email, false]);
  });
  it("an address refuses nobody with every everyday fact, seen or not, in an attack or not, and never somebody seen or signed in with google", () => {
    const everyday = [...ORDINARY_SIGNALS, "no_client_activity", "email_signup"] as const;
    for (const signal of ["odd_dots", "made_up_name"] as const) for (const context of [attack, quietTimes]) expect(trialVerdict([...everyday, signal], rules, context)).toMatchObject({ uncounted: expect.arrayContaining([signal]) });
    for (const signal of ["odd_dots", "made_up_name"] as const) {
      expect(trialVerdict([...ORDINARY_SIGNALS.filter(one => one !== "largest_size"), signal], rules).trialOnSmall).toBe(true);
      // a name with a number after it, one of them with dots, is two people with the same name
      for (const context of [attack, quietTimes]) expect(trialVerdict(["sibling_address", "fresh_account", signal], rules, context)).toMatchObject({ score: 5, trialOnSmall: true });
      expect(trialVerdict(["fresh_account", "network_crowd", signal], rules, quietTimes)).toMatchObject({ score: 6, trialOnSmall: true });
      // a trait that itself is only recorded is no sign to stand beside
      expect(trialVerdict(["fresh_account", "own_domain", "caught_domain", signal], rules, quietTimes)).toMatchObject({ score: 3, trialOnSmall: true });
    }
    expect(trialVerdict(["odd_dots", "made_up_name", "fresh_account"], rules)).toMatchObject({ score: 1 });
    expect(start({ identities: ["google:1"] }, "m.a.khan@gmail.com").signals).toEqual(["fresh_account"]); expect(start({}, "m.a.khan@gmail.com")).toMatchObject({ signals: ["fresh_account", "odd_dots"], score: 1, trialOnLarge: true });
    expect(() => trialRules('{"weights":{"odd_dots":7}}')).toThrow("DUSK_TRIAL_RULES");
    // under the most one signal may weigh, and still too much for a new person in a big office
    for (const signal of ["odd_dots", "made_up_name"]) { expect(() => trialRules(`{"weights":{"${signal}":4}}`)).toThrow("DUSK_TRIAL_RULES"); expect(trialRules(`{"weights":{"${signal}":2}}`).weights).toMatchObject({ [signal]: 2 }); }
  });
  it("refuses a table where silence could refuse anyone in quiet times", () => {
    expect(() => trialRules('{"attack":{"blocked":0}}')).toThrow("DUSK_TRIAL_RULES"); expect(() => trialRules('{"attack":{"hours":0}}')).toThrow("DUSK_TRIAL_RULES");
    expect(trialRules('{"attack":{"blocked":0},"weights":{"scripted_signup":2}}').attack.blocked).toBe(0);
  });
});

describe("a trait several trials share", () => {
  const trials = (n: number, blocked: number, email = (i: number) => `person${i}@gmail.com`): GroupTrial[] => Array.from({ length: n }, (_, i) => ({ accountId: `a${i}`, email: email(i), card: { key: `k${i}`, type: "credit", country: "XX", network: "visa" }, blocked: i < blocked }));
  const named = (n: number, name: string) => new Map(Array.from({ length: n }, (_, i) => [`a${i}`, [traitKeys.device({ name, platform: "linux" })!]] as const));
  it("is caught at five blocked and at least 70%, never on a name with 3 blocked of 40", () => {
    const of = (n: number, blocked: number) => isCaught(countTraits(trials(n, blocked), named(n, "kitchen-box")).get("device linux kitchen-box"), rules);
    expect([of(40, 3), of(4, 4), of(5, 5), of(7, 5), of(8, 5), of(100, 69), of(100, 70)]).toEqual([false, false, true, true, false, false, true]);
  });
  it("counts people, not sign-ins or trials, and never links half a card group or a common mail provider", () => {
    const row = trials(1, 1)[0]!, counts = countTraits([row, row, row], new Map([["a0", ["device linux kitchen-box", "device linux kitchen-box"]]]));
    expect(counts.get("device linux kitchen-box")).toEqual({ trials: 1, blocked: 1 }); expect(counts.get("card xx visa credit")).toEqual({ trials: 1, blocked: 1 });
    expect([...counts.keys()].some(key => key.startsWith("domain"))).toBe(false);
    expect([traitKeys.card({ country: "XX", type: "credit" }), traitKeys.domain("a@hotmail.co.uk")]).toEqual([null, null]);
    expect(countTraits(trials(4, 3, i => `u${i}@odd-place.example`), new Map()).get("domain odd-place.example")).toEqual({ trials: 4, blocked: 3 });
  });
  it("leaves out names a computer comes with, schools and governments", () => {
    for (const name of [" ", "Mac", "MacBook-Pro.local", "MacBook-Pro-2.local", "macbook pro", "Mac-mini.lan", "DESKTOP-4F7K2QX", "LAPTOP-9ABCDEF1", "omarchy", "fedora", "archlinux", "ubuntu", "MSI", "localhost.localdomain"]) expect(traitKeys.device({ name, platform: "x" }), name).toBeNull();
    for (const name of ["kitchen-box", "marias-laptop", "fedora-lab-seven"]) expect(traitKeys.device({ name, platform: "x" }), name).not.toBeNull();
    for (const email of ["li@cs.ox.ac.uk", "sam@state.edu", "jo@city.gov", "ana@school.edu.br"]) expect(traitKeys.domain(email), email).toBeNull();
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
const pauses = (given: UseInput) => { const signals = useSignals(given, rules); return { signals, score: useScore(signals, rules), over: overLine(signals, rules) }; };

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
  it("a traced program and a machine that could not be judged add points, and can never pause alone, whatever the operator's own numbers are", () => {
    const plain = pauses(input({ work: { readAt: NOW, workAt: NOW - 90 * HOUR, upkeepAt: null } })), more = pauses(input({ use: machine(45, { traced: true, unjudged: true }), work: { readAt: NOW, workAt: NOW - 90 * HOUR, upkeepAt: null } }));
    expect(more.score).toBe(plain.score + 2); expect(more.signals).toEqual(expect.arrayContaining(["traced_program", "unjudged_use"])); expect(more.over).toBe(false);
    expect(pauses(input({ use: machine(3, { traced: true, unjudged: true }) }))).toMatchObject({ signals: [], over: false });
    // a table that leaves them no room starts as before, without them; only a weight set by hand can be wrong
    const tight = JSON.stringify({ use: { line: 13 } }), late = trialRules(tight).use.weights; expect([late.traced_program, late.unjudged_use]).toEqual([0, 0]);
    expect(trialRules(JSON.stringify({ use: { line: 14 } })).use.weights).toMatchObject({ traced_program: 1, unjudged_use: 0 });
    expect(() => trialRules(JSON.stringify({ use: { line: 13, weights: { traced_program: 1 } } }))).toThrow("DUSK_TRIAL_RULES");
  });
  it("looks counted while the score only recorded do not count once it may pause, nor the other way round", () => {
    const at = (n: number) => input({ at: NOW + n * MINUTE, use: machine(45, { at: NOW + n * MINUTE }), work: { readAt: NOW + n * MINUTE, workAt: null, upkeepAt: null } });
    let look: UseLook | undefined; for (let n = 0; n < 7; n++) look = nextLook(look, "c1", at(n), rules)!; expect(look!.over).toBe(7);
    const first = nextLook(look, "c1", at(7), rules, true)!; expect(first.over).toBe(1); expect(nextLook(first, "c1", at(8), rules, true)!.over).toBe(2); expect(nextLook(first, "c1", at(8), rules)!.over).toBe(1);
  });
  it("a bot's work for its person speaks for the trial", () => {
    const all = { client: { ...unseen, app: false }, signup: "high" as const, caught: true, upSince: NOW - 3 * HOUR, use: machine(95, { hourPercent: 95, traced: true, unjudged: true }) };
    for (const worked of [{ work: { readAt: NOW, workAt: NOW - 2 * HOUR, upkeepAt: null } }, { client: { ...all.client, bots: true } }]) {
      const given = input({ ...all, ...worked }), signals = useSignals(given, rules); expect(useScore(signals, rules)).toBeGreaterThanOrEqual(rules.use.line); expect(overLine(signals, rules)).toBe(false); expect(nextLook(undefined, "c1", given, rules)!.over).toBe(0);
    }
    expect(overLine(useSignals(input(all), rules), rules)).toBe(true);
  });
  it("the use score only records unless told otherwise, and a wrong word is refused", () => {
    expect([undefined, "", "watch", "on", "off"].map(trialUseMode)).toEqual(["watch", "watch", "watch", "on", "off"]); expect(() => trialUseMode("yes")).toThrow("Invalid DUSK_TRIAL_USE.");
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
    ["a privacy browser's own container for an hour, with no bot ever asked", { client: unknown, use: machine(95, { by: "docker", hourPercent: 95 }) }],
    ["a self-hosted app in docker of somebody seen on the page", { client: seen, use: machine(60, { by: "docker", hourPercent: 60 }) }],
    ["a long import of somebody seen, one connected program for an hour", { client: seen, caught: false }],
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
    for (const bad of [{ use: { line: 12 } }, { use: { weights: { no_bot_turn: 15 } } }, { use: { looks: 0 } }, { use: { busyPercent: 0 } }, { caught: { blocked: 0 } }, { caught: { commonAccounts: 0 } }, { use: { nope: 1 } }]) expect(() => trialRules(JSON.stringify(bad)), JSON.stringify(bad)).toThrow("DUSK_TRIAL_RULES");
    expect(trialRules(JSON.stringify({ use: { line: 16, turnHours: 6 } })).use).toMatchObject({ line: 16, turnHours: 6, looks: 2 });
  });
});

describe("whether anyone was ever seen", () => {
  const log: Array<{ name: string; accountId?: string }> = [];
  const make = (extra: Partial<Parameters<typeof createClientActivity>[0]> = {}, others = 3) => { let time = NOW; const events = vi.fn(async (q: { accountId: string }) => log.filter(row => row.accountId === q.accountId));
    const client = createClientActivity({ events, optedOut: () => false, bots: () => false, now: () => time, ...extra }), crowd = (n = others) => { for (let i = 0; i < n; i++) client.saw("page_view", `other${i}`); }; crowd();
    return { events, crowd, advance: (ms: number) => { time += ms; }, client }; };
  it("tells a person from the service's own events, and an event just in from an old read", async () => {
    log.splice(0, 9, { name: "signup", accountId: "a" }, { name: "cloud_state", accountId: "a" }, { name: "page_view", accountId: "b" }, { name: "app_paired", accountId: "c" });
    const f = make();
    expect(f.client.peek("a")).toEqual({ seen: null, app: null, bots: false });
    await Promise.all(["a", "b", "c"].map(id => f.client.ready(id)));
    expect(f.client.peek("a")).toEqual(unseen); expect(f.client.peek("b")).toEqual({ seen: true, app: false, bots: false }); expect(f.client.peek("c")).toMatchObject({ seen: false, paired: true });
    f.client.saw("sign_in", "a"); expect(f.client.peek("a").seen).toBe(false); f.client.saw("app_paired", "a"); expect(f.client.peek("a").paired).toBe(true);
    f.client.saw("app_open", "a"); expect(f.client.peek("a")).toMatchObject({ seen: true, app: true });
    f.advance(DAY); expect(f.client.peek("a").seen).toBe(true); expect(f.client.peek("b")).toMatchObject({ seen: true, app: null });
  });
  it("silence means nothing without signed-in events of three other accounts in the last ten minutes", async () => {
    log.splice(0, 9);
    const f = make({}, 2); await f.client.ready("a"); expect(f.client.peek("a").seen).toBeNull();
    // one busy account is still one, and the account's own events are not others'
    for (let n = 0; n < 9; n++) f.client.saw("page_view", "other0"); expect(f.client.peek("a").seen).toBeNull();
    f.crowd(3); expect(f.client.peek("a").seen).toBe(false);
    f.advance(11 * MINUTE); await f.client.ready("a"); expect(f.client.peek("a").seen).toBeNull();
    f.crowd(3); expect(f.client.peek("a").seen).toBe(false);
  });
  it("knows nothing of an account that turned analytics off or whose browser asked not to be tracked, or when a read fails or hangs", async () => {
    log.splice(0, 9);
    const off = make({ optedOut: () => true }); await off.client.ready("a"); expect(off.client.peek("a").seen).toBeNull(); expect(off.events).not.toHaveBeenCalled();
    const quiet = make(); await quiet.client.ready("a"); quiet.client.declined("a"); expect(quiet.client.peek("a").seen).toBeNull();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const failing = make({ events: async () => { throw new Error("database down"); } }); await failing.client.ready("a"); expect(failing.client.peek("a").seen).toBeNull(); expect(warn).toHaveBeenCalled(); warn.mockRestore();
    const hanging = make({ events: () => new Promise(() => {}) }), began = Date.now(); await hanging.client.ready("a"); expect(Date.now() - began).toBeLessThan(1500); expect(hanging.client.peek("a").seen).toBeNull();
  });
});
