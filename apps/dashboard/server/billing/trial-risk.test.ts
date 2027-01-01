import { describe, expect, it, vi } from "vitest";
import type { TrialCheck } from "./store.ts";
import { createMailLookup, knownMail, personKeys, trialKey, trialMode, trialRules, trialSignals, trialVerdict, TRIAL_RULES, visitorAddress } from "./trial-risk.ts";
import type { MailFacts, TrialEvidence, TrialPerson } from "./trial-risk.ts";

const secret = Buffer.alloc(32, 7), NOW = Date.UTC(2026, 11, 26, 12), MINUTE = 60_000, DAY = 86_400_000;
const own: MailFacts = { kind: "own", server: null }, hosted: MailFacts = { kind: "hosted", server: null };
let next = 0;
const someone = (email: string, extra: Partial<TrialPerson> = {}): TrialPerson => ({ accountId: `acct_${next++}`, email, createdAt: NOW - 3 * MINUTE, identities: [], address: null, device: null, mail: knownMail(email.split("@")[1]!), ...extra });
const rules = TRIAL_RULES;
/** people starting a trial one after another, as the live service sees them: each one's checkout and check are there for the next */
function line(people: Array<{ who: TrialPerson; size?: "small" | "large"; at?: number }>, blocked: ReadonlySet<string> = new Set()) {
  const checkouts: Array<TrialEvidence["checkouts"][number]> = [], checks: TrialCheck[] = [];
  return people.map(({ who, size = "large", at = NOW }) => {
    const keys = personKeys(secret, who);
    const verdict = trialVerdict(trialSignals({ ...who, createdAt: who.createdAt === null ? null : who.createdAt + at - NOW }, keys, { at, checkouts, invoices: [], checks, blocked }, rules), rules);
    checkouts.push({ id: `chk_${checkouts.length}`, accountId: who.accountId, email: who.email, trialDays: 3, createdAt: at });
    checks.push({ id: `tc_${checks.length}`, accountId: who.accountId, at, expiresAt: at + DAY, score: 0, signals: [], keys: keys.map(k => ({ k, until: at + 14 * DAY })), ranAt: at });
    return { email: who.email, level: verdict[size], score: verdict.score + (size === "large" ? rules.weights.largest_size : 0), signals: verdict.signals, verdict };
  });
}

describe("the rules", () => {
  it("no single signal, and no set of ordinary ones, reaches high; a table that breaks that is refused at start", () => {
    for (const weight of Object.values(rules.weights)) expect(weight).toBeLessThan(rules.levels.high);
    expect(() => trialRules(JSON.stringify({ weights: { device_repeat: 7 } }))).toThrow("DUSK_TRIAL_RULES");
    expect(() => trialRules(JSON.stringify({ weights: { own_domain: 4 } }))).toThrow("DUSK_TRIAL_RULES");
    for (const bad of ["{", "[]", '{"nope":1}', '{"weights":{"own_domain":"2"}}', '{"levels":{"medium":-1}}', '{"levels":3}']) expect(() => trialRules(bad), bad).toThrow("DUSK_TRIAL_RULES");
    expect(trialRules(JSON.stringify({ trialsPerHour: 40 }))).toEqual({ ...rules, trialsPerHour: 40 });
    expect(trialRules(undefined)).toEqual(rules);
    expect([trialMode(undefined), trialMode("off"), trialMode("watch")]).toEqual(["on", "off", "watch"]);
    expect(() => trialMode("yes")).toThrow("DUSK_TRIAL_RISK");
  });
  it("an unusual domain alone costs nobody anything, on either size", () => {
    const [row] = line([{ who: someone("ana@verve.family", { mail: own, createdAt: NOW - 2 * DAY }) }]);
    expect(row).toMatchObject({ signals: ["own_domain"], level: "low" });
    expect(row!.verdict).toMatchObject({ trialOnSmall: true, trialOnLarge: true });
  });
});

describe("26 december", () => {
  const first = ["nekobitee.com", "wikinime.com", "extraku.com", "bringones.cyou", "aplikasimu.tech", "ilysmdesi.com", "delot.dev", "mbakjago.dev", "nvmrkt.xyz", "daisychuu.com", "leviosaa-premiums.com"];
  it("with nothing linking them: throwaway domains lose the largest size, a second trial on one domain is refused, so is a gmail pair on one network", () => {
    const rows = line([...first.map(domain => ({ who: someone(`hello@${domain}`, { mail: own }) })), { who: someone("other@wikinime.com", { mail: own }) },
      { who: someone("budisantoso@gmail.com", { address: "203.0.113.9" }) }, { who: someone("budisantoso2@gmail.com", { address: "203.0.113.9" }) }]);
    expect(rows.slice(0, 11).map(row => [row.level, row.score])).toEqual(first.map(() => ["medium", 4]));
    expect(rows[11]).toMatchObject({ level: "high", score: 8 });
    expect(rows[12]).toMatchObject({ level: "low", score: 2 });
    expect(rows[13]).toMatchObject({ level: "high", score: 7 });
  });
  it("when the domains share one mail server, the fourth and later get no trial", () => {
    const rows = line(first.map(domain => ({ who: someone(`hello@${domain}`, { mail: { kind: "own", server: "198.51.100.7" } }) })));
    expect(rows.map(row => row.level)).toEqual(["medium", "medium", "medium", ...first.slice(3).map(() => "high")]);
  });
});

describe("ordinary customers", () => {
  const google = { identities: ["google:1"] };
  it.each<[string, TrialPerson]>([
    ["gmail, minutes old, largest size", someone("maria.lopez@gmail.com")],
    ["google sign-in on a company domain", someone("sam@acme-tools.com", { mail: own, ...google })],
    ["a small business on google workspace, email code", someone("owner@bakery-nord.de", { mail: hosted })],
    ["a family domain, account from yesterday", someone("ana@verve.family", { mail: own, createdAt: NOW - DAY })],
    ["apple private relay", someone("x7k2p9@privaterelay.appleid.com", { identities: ["apple:1"] })],
    ["qq.com", someone("10294857@qq.com")], ["hotmail.co.uk", someone("j.smith@hotmail.co.uk")], ["a university", someone("li@cs.ox.ac.uk")],
    ["a domain whose mail host could not be looked up", someone("me@some-new-shop.com", { mail: null })],
    ["an account of unknown age", someone("maria@gmail.com", { createdAt: null })],
  ])("%s is low", (_name, who) => { expect(line([{ who }])[0]).toMatchObject({ level: "low" }); });
  it("a family domain, minutes old, straight to the largest size, starts on the small one and is never refused", () => {
    expect(line([{ who: someone("ana@verve.family", { mail: own }) }])[0]!.verdict).toMatchObject({ trialOnSmall: true, trialOnLarge: false });
  });
  it("two people in one home, and a team of five in one office, all start their trials", () => {
    expect(line([1, 2].map(n => ({ who: someone(`person${n === 1 ? "one" : "two"}@gmail.com`, { address: "203.0.113.4" }) }))).map(row => row.level)).toEqual(["low", "low"]);
    expect(line(["ann", "bob", "cid", "dee", "eve"].map(name => ({ who: someone(`${name}@studio-five.com`, { mail: hosted, address: "203.0.113.4" }) }))).map(row => row.level)).toEqual(Array(5).fill("low"));
  });
  it("an address that only looks like another's from last week says nothing", () => {
    expect(line([{ who: someone("rahulsharma@gmail.com"), at: NOW - 7 * DAY }, { who: someone("rahulsharma2@gmail.com") }])[1]).toMatchObject({ level: "low", signals: ["fresh_account"] });
  });
});

describe("links", () => {
  it("counts a device that ran a trial, a crowd behind one address, and a blocked account's traces, each under high alone", () => {
    expect(line([{ who: someone("ada.person@gmail.com", { device: "install-1" }), at: NOW - 40 * DAY }]).length).toBe(1);
    const key = trialKey(secret, "device", "install-1");
    const check: TrialCheck = { id: "tc", accountId: "acct_x", at: NOW - 5 * DAY, expiresAt: NOW + DAY, score: 0, signals: [], ranAt: NOW - 5 * DAY, keys: [{ k: key, until: NOW + DAY }] };
    const who = someone("ben.person@gmail.com", { device: "install-1" });
    const signals = (checks: TrialCheck[], blocked = new Set<string>(), person = who) => trialSignals(person, personKeys(secret, person), { at: NOW, checkouts: [], invoices: [], checks, blocked }, rules);
    expect(signals([check])).toEqual(["fresh_account", "device_repeat"]);
    expect(signals([{ ...check, ranAt: undefined }])).toEqual(["fresh_account"]);
    expect(signals([{ ...check, keys: [{ k: key, until: NOW - 1 }] }])).toEqual(["fresh_account"]);
    expect(signals([], new Set([key]))).toEqual(["fresh_account", "linked_blocked"]);
    const near = someone("cat.person@gmail.com", { address: "203.0.113.4" });
    expect(signals([], new Set(personKeys(secret, near).filter(k => k.startsWith("address:"))), near)).toEqual(["fresh_account", "near_blocked"]);
    const crowd = line(Array.from({ length: 6 }, (_, n) => ({ who: someone(`crowd-${"abcdef"[n]}xyz@gmail.com`, { address: "203.0.113.4" }) })));
    expect(crowd[5]).toMatchObject({ signals: ["fresh_account", "network_crowd"], level: "medium" });
  });
  it("counts refused cards: one costs an ordinary person nothing", () => {
    const who = someone("maria@gmail.com"), failed = { accountId: who.accountId, status: "failed" as const, createdAt: NOW - MINUTE };
    const verdict = (n: number) => trialVerdict(trialSignals(who, personKeys(secret, who), { at: NOW, checkouts: [], checks: [], blocked: new Set(), invoices: Array(n).fill(failed) }, rules), rules);
    expect(verdict(1)).toMatchObject({ large: "low" }); expect(verdict(3)).toMatchObject({ large: "medium", trialOnSmall: true });
  });
  it("never takes a proxy's, a private or a missing address for a person's, and stores only keyed hashes", () => {
    for (const address of ["127.0.0.1", "::1", "10.0.0.4", "172.20.1.1", "192.168.1.9", "100.90.1.1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "104.16.1.1", "unknown", "", null]) expect(visitorAddress(address), String(address)).toBeNull();
    expect(visitorAddress("::ffff:203.0.113.4")).toBe("203.0.113.4");
    const keys = personKeys(secret, someone("Ana.B+x@Gmail.com", { address: "203.0.113.4", identities: ["google:sub-1"], device: "install-1" }));
    expect(JSON.stringify(keys)).not.toMatch(/ana|gmail|203\.0|sub-1|install-1/i);
    expect(keys[0]).toBe(trialKey(secret, "email", "anab@gmail.com"));
    expect(personKeys(Buffer.alloc(32, 8), someone("anab@gmail.com"))[0]).not.toBe(keys[0]);
  });
});

describe("the mail host lookup", () => {
  const failing = (code: string) => Object.assign(new Error(code), { code });
  it("sorts a domain by its mail host, asks once, and never asks for a known one", async () => {
    const mx: Record<string, string[]> = { "shop.example": ["aspmx.l.google.com"], "cheap.example": ["mail.cheap.example"], "fwd.example": ["route1.mx.cloudflare.net"], "burner.example": ["mx.mailinator.com"] };
    const resolver = { mx: vi.fn(async (domain: string) => { if (!mx[domain]) throw failing("ENOTFOUND"); return mx[domain]!; }), address: vi.fn(async () => ["198.51.100.7"]) };
    const mail = createMailLookup(resolver);
    for (const domain of [...Object.keys(mx), "gone.example"]) { expect(mail.peek(domain)).toBeNull(); await mail.ready(domain); await mail.ready(domain); }
    expect(mail.peek("shop.example")).toEqual(hosted); expect(mail.peek("cheap.example")).toEqual({ kind: "own", server: "198.51.100.7" });
    expect(mail.peek("fwd.example")).toEqual(own); expect(mail.peek("burner.example")).toEqual({ kind: "disposable", server: null }); expect(mail.peek("gone.example")).toEqual(own);
    expect(mail.ready("gmail.com")).toBeUndefined();
    expect(resolver.mx).toHaveBeenCalledTimes(5);
  });
  it("a failing or hanging lookup reads as unknown within a second", async () => {
    const failed = createMailLookup({ mx: async () => { throw failing("ESERVFAIL"); }, address: async () => [] });
    await failed.ready("x.example"); expect(failed.peek("x.example")).toBeNull();
    const hanging = createMailLookup({ mx: () => new Promise(() => {}), address: async () => [] }), started = Date.now();
    await hanging.ready("x.example"); expect(hanging.peek("x.example")).toBeNull(); expect(Date.now() - started).toBeLessThan(1500);
    expect(createMailLookup(null).ready("x.example")).toBeUndefined();
  });
});
