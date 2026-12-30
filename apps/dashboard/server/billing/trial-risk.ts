import { createHmac } from "node:crypto";
import { resolve4, resolveMx } from "node:dns/promises";
import { isIP } from "node:net";
import { fromCloudflare, networkIp, rateIp } from "../client-ip.ts";
import type { StoredCheckout, StoredInvoice, TrialCheck, TrialKey } from "./store.ts";

/** what can count toward a trial's risk. Each is one fact; none reaches `high` alone (trialRules refuses such a table) */
export const TRIAL_SIGNALS = ["own_domain", "disposable_domain", "shared_mail_server", "domain_repeat", "sibling_address", "network_repeat", "network_crowd", "device_repeat",
  "fresh_account", "largest_size", "refused_card", "refused_cards", "same_payer", "linked_blocked", "near_blocked",
  "no_client_activity", "quick_checkout", "email_signup", "scripted_signup", "caught_card", "caught_device", "caught_domain", "odd_dots", "made_up_name"] as const;
export type TrialSignal = (typeof TRIAL_SIGNALS)[number];
export type TrialLevel = "low" | "medium" | "high";
/** facts that rest on analytics showing nobody, which a person can also turn off or block: judged anew each time, never held, and
 *  counted only while an attack is on (rules.attack) */
export const SILENT_SIGNALS: readonly TrialSignal[] = ["no_client_activity", "quick_checkout", "email_signup", "scripted_signup"];
/** facts about others who look alike: judged anew too, and here they only add to an account nobody was seen on */
export const TRAIT_SIGNALS: readonly TrialSignal[] = ["caught_card", "caught_device", "caught_domain"];
/** how an address looks. many real people's do too, so it counts only beside a real sign, and never for somebody known */
export const ADDRESS_SIGNALS: readonly TrialSignal[] = ["odd_dots", "made_up_name"];
// a sibling address is no such sign: a name with a number after it is what people pick when theirs is taken
const REAL_SIGNS: readonly TrialSignal[] = ["network_crowd", "scripted_signup", ...TRAIT_SIGNALS];
/** what a running trial's use can show (trial-use.ts) */
export const USE_SIGNALS = ["unexplained_use", "unexplained_hour", "detached_program", "no_bot_turn", "no_client_activity", "silent_app", "long_connection", "traced_program", "unjudged_use", "signup_medium", "signup_high", "caught_trait"] as const;
export type UseSignal = (typeof USE_SIGNALS)[number];
/** a trait several accounts share; it is caught when enough of its trials were just blocked, and most of them */
export const TRAITS = ["card", "device", "domain"] as const;
export type Trait = (typeof TRAITS)[number];
/** facts many ordinary customers have: all of them together stay under `high` (trialRules checks it) */
export const ORDINARY_SIGNALS: readonly TrialSignal[] = ["own_domain", "network_repeat", "fresh_account", "largest_size", "refused_card"];

/** every number of the trial rules. DUSK_TRIAL_RULES (JSON, the same shape, any part of it) changes them without a release;
 *  this repository is public, so production's own numbers belong there */
export const TRIAL_RULES = {
  /** medium: no trial on the largest size; high: no trial, the plan can still be bought */
  levels: { medium: 4, high: 7 },
  weights: { own_domain: 2, disposable_domain: 5, shared_mail_server: 3, domain_repeat: 4, sibling_address: 4, network_repeat: 1, network_crowd: 2, device_repeat: 4,
    fresh_account: 1, largest_size: 1, refused_card: 1, refused_cards: 3, same_payer: 3, linked_blocked: 4, near_blocked: 2,
    // no activity at all, a checkout within minutes and an email-code sign-up count only together: the three at once are a script
    no_client_activity: 1, quick_checkout: 1, email_signup: 1, scripted_signup: 3,
    caught_card: 4, caught_device: 4, caught_domain: 4, odd_dots: 3, made_up_name: 3 } as Record<TrialSignal, number>,
  counts: { sharedMailServerDomains: 3, addressCrowd: 5, networkCrowd: 8, refusedCards: 3, freshMinutes: 30, quickMinutes: 2,
    /** after "no trial" was said, a click this many seconds later is a decision to pay; an earlier one is the same click twice */
    decideSeconds: 3 },
  /** an attack is on while `blocked` different trials were blocked for abuse in the last `hours`. in quiet times the silent facts
   *  are only recorded. 0 takes the condition away, which trialRules allows only when they can't refuse anyone */
  attack: { blocked: 5, hours: 24 },
  /** a trait is caught when at least `blocked` of its trials of the last `days` were blocked, and at least `percent` of them. a
   *  device name that `commonAccounts` accounts never blocked or refused use too is nobody's mark */
  caught: { days: 7, blocked: 5, percent: 70, commonAccounts: 5 },
  /** a running trial is paused at `line` points at `looks` looks in a row */
  use: {
    line: 15, looks: 2,
    /** from when on a machine counts as busy, in percent of it */
    busyPercent: 20,
    /** a bot's work this recent speaks for the person: longer than a trial by default */
    turnHours: 96,
    /** a trial this close to its end is left alone: its first charge may be on its way */
    endMinutes: 60,
    weights: { unexplained_use: 3, unexplained_hour: 1, detached_program: 2, no_bot_turn: 4, no_client_activity: 4, silent_app: 1, long_connection: 2, traced_program: 1, unjudged_use: 1, signup_medium: 1, signup_high: 2, caught_trait: 1 } as Record<UseSignal, number>,
  },
  windowHours: { repeat: 24, mailServer: 7 * 24, hold: 7 * 24 },
  /** how long each keyed hash is kept */
  keepDays: { email: 365, identity: 365, device: 180, payer: 180, domain: 30, mailServer: 30, address: 14, network: 14 },
  /** new trials an hour across the service before the operator is told, once a day */
  trialsPerHour: 12,
};
export type TrialRules = typeof TRIAL_RULES;
/** `watch` scores and records, and changes nothing for anybody */
export type TrialMode = "on" | "watch" | "off";

export function trialMode(value: string | undefined): TrialMode {
  if (value === undefined || value === "") return "on";
  if (value !== "on" && value !== "watch" && value !== "off") throw new Error("Invalid DUSK_TRIAL_RISK.");
  return value;
}
/** DUSK_TRIAL_USE: what the score of a running trial's use does. `watch`, the default, keeps when it would have paused and why.
 *  Without `DUSK_TRIAL_RISK=on` nothing pauses whatever this says */
export function trialUseMode(value: string | undefined): TrialMode {
  if (value === undefined || value === "") return "watch";
  if (value !== "on" && value !== "watch" && value !== "off") throw new Error("Invalid DUSK_TRIAL_USE.");
  return value;
}
export function trialRules(json: string | undefined): TrialRules {
  const rules = structuredClone(TRIAL_RULES), given = new Set<string>();
  const merge = (into: Record<string, unknown>, from: unknown) => {
    if (!from || typeof from !== "object" || Array.isArray(from)) throw new Error("Invalid DUSK_TRIAL_RULES.");
    for (const [key, value] of Object.entries(from)) {
      if (!Object.hasOwn(into, key)) throw new Error("Invalid DUSK_TRIAL_RULES.");
      if (into === rules.use.weights) given.add(key);
      if (typeof into[key] === "object") merge(into[key] as Record<string, unknown>, value);
      else if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) into[key] = value;
      else throw new Error("Invalid DUSK_TRIAL_RULES.");
    }
  };
  if (json) {
    let said: unknown;
    try { said = JSON.parse(json); } catch { throw new Error("Invalid DUSK_TRIAL_RULES."); }
    merge(rules, said);
  }
  const { medium, high } = rules.levels, ordinary = ORDINARY_SIGNALS.reduce((sum, signal) => sum + rules.weights[signal], 0);
  if (medium < 1 || high <= medium || Math.max(...Object.values(rules.weights)) >= high || ordinary >= high) throw new Error("Invalid DUSK_TRIAL_RULES.");
  // no single kind of fact may pause a trial by itself: a table where one could is refused
  const use = rules.use.weights, seen = use.unexplained_use + use.unexplained_hour + use.detached_program + use.long_connection;
  // these came later, so an operator's table from before them stays valid
  let room = rules.use.line - 1 - seen - use.no_client_activity;
  for (const late of ["traced_program", "unjudged_use"] as const) { if (!given.has(late)) use[late] = Math.max(0, Math.min(use[late], room)); room -= use[late]; }
  const machine = seen + use.traced_program + use.unjudged_use;
  if (Math.max(...Object.values(use)) >= rules.use.line || machine + use.no_client_activity >= rules.use.line || rules.use.looks < 1 || rules.use.busyPercent < 1
    || rules.counts.decideSeconds < 1 || rules.attack.blocked > 0 && rules.attack.hours < 1 || rules.caught.commonAccounts < 1 || rules.caught.blocked < 1 || rules.caught.percent < 1 || rules.caught.days < 1) throw new Error("Invalid DUSK_TRIAL_RULES.");
  // an odd address counts beside a crowded network, which an office or a school is too: a new person there keeps the small trial
  for (const signal of ADDRESS_SIGNALS) if (!trialVerdict(["network_crowd", "fresh_account", signal], rules).trialOnSmall) throw new Error("Invalid DUSK_TRIAL_RULES.");
  // nobody loses a trial for being quiet in quiet times
  if (rules.attack.blocked < 1 && [...SILENT_SIGNALS, "fresh_account" as const].reduce((sum, signal) => sum + rules.weights[signal], 0) >= high) throw new Error("Invalid DUSK_TRIAL_RULES.");
  return rules;
}

const cleaned = (email: string) => email.trim().toLowerCase();
export const domainOf = (email: string) => cleaned(email).split("@")[1] ?? "";
/** one mailbox, for the one-trial rule: case, a +tag and gmail's dots don't make another address */
export function trialEmail(email: string) {
  const [local = "", domain = ""] = cleaned(email).split("@");
  const name = local.split("+")[0]!, gmail = domain === "gmail.com" || domain === "googlemail.com";
  return `${gmail ? name.replace(/\./g, "") : name}@${gmail ? "gmail.com" : domain}`;
}
/** an address less its trailing digits, dots and dashes ("leo.dev02" is "leo.dev"); too short a stem says nothing */
export function emailStem(email: string) {
  const [local = "", domain = ""] = trialEmail(email).split("@"), stem = local.replace(/[\d._-]+$/, "");
  return stem.length >= 5 && stem !== local ? `${stem}@${domain}` : null;
}
const GMAIL = new Set(["gmail.com", "googlemail.com"]);
const localOf = (email: string) => (cleaned(email).split("@")[0] ?? "").split("+")[0]!;
/** a gmail name cut by dots into pieces of one or two characters: gmail ignores them, so one mailbox has many such spellings */
export const oddDots = (email: string) => { const pieces = localOf(email).split(".").filter(Boolean); return GMAIL.has(domainOf(email)) && pieces.length > 1 && pieces.some(piece => piece.length <= 2); };
/** a name that keeps switching between letters and digits, on a domain that is no common provider, school or government: those hand out
 *  such names themselves */
export function madeUpName(email: string) {
  const kind = knownMail(domainOf(email))?.kind, name = localOf(email).replace(/[._-]/g, "");
  if (kind === "common" || kind === "hosted") return false;
  const switches = (name.match(/[a-z](?=\d)|\d(?=[a-z])/g) ?? []).length;
  return switches >= 3 || /^\d/.test(name) && switches >= 2;
}
const siblings = (a: string, b: string) => trialEmail(a) !== trialEmail(b) && (emailStem(a) !== null || emailStem(b) !== null) && (emailStem(a) ?? trialEmail(a)) === (emailStem(b) ?? trialEmail(b));

const COMMON = new Set(("gmail.com googlemail.com icloud.com me.com mac.com privaterelay.appleid.com msn.com passport.com ymail.com rocketmail.com aol.com aim.com proton.me protonmail.com protonmail.ch pm.me "
  + "tutanota.com tuta.com tuta.io fastmail.com fastmail.fm hey.com zoho.com zohomail.com zohomail.in mail.com email.com duck.com mozmail.com simplelogin.com posteo.de mailbox.org web.de t-online.de freenet.de "
  + "qq.com foxmail.com 163.com 126.com yeah.net sina.com sina.cn sohu.com aliyun.com 139.com 189.cn naver.com daum.net hanmail.net kakao.com nate.com docomo.ne.jp ezweb.ne.jp softbank.ne.jp "
  + "mail.ru inbox.ru list.ru bk.ru internet.ru rambler.ru ukr.net i.ua orange.fr wanadoo.fr free.fr sfr.fr laposte.net neuf.fr bbox.fr libero.it virgilio.it alice.it tiscali.it tin.it "
  + "comcast.net verizon.net att.net sbcglobal.net bellsouth.net cox.net charter.net earthlink.net shaw.ca rogers.com telus.net sympatico.ca btinternet.com sky.com virginmedia.com ntlworld.com talktalk.net "
  + "bigpond.com optusnet.com.au xtra.co.nz telenet.be skynet.be ziggo.nl kpnmail.nl home.nl planet.nl xs4all.nl bluewin.ch seznam.cz email.cz centrum.cz wp.pl o2.pl onet.pl interia.pl op.pl "
  + "uol.com.br bol.com.br terra.com.br ig.com.br rediffmail.com abv.bg walla.co.il").split(" "));
const COMMON_REGIONAL = /^(?:hotmail|outlook|live|yahoo|gmx|yandex)\.(?:com|net|(?:co\.|com\.)?[a-z]{2})$/;
/** schools and governments: a mail host nobody rents by the day. Anyone can register under edu.kg and edu.pl, so those are looked up like any other domain */
const INSTITUTION = /(?:^|\.)(?:edu|gov|mil)(?:\.(?!kg$|pl$)[a-z]{2})?$|\.ac\.[a-z]{2}$/;
const DISPOSABLE = new Set(("mailinator.com guerrillamail.com guerrillamail.net guerrillamail.org guerrillamail.biz guerrillamail.de guerrillamailblock.com sharklasers.com grr.la spam4.me pokemail.net "
  + "10minutemail.com 10minutemail.net 10minutemail.org 20minutemail.com 1secmail.com 1secmail.net 1secmail.org temp-mail.org temp-mail.io tempmail.com tempmail.net tempmail.dev tempmailo.com tempmail.plus tempr.email "
  + "discard.email discardmail.com discardmail.de throwawaymail.com throwaway.email trashmail.com trashmail.de trashmail.net trashmail.me trash-mail.com wegwerfmail.de wegwerfmail.net wegwerfemail.de "
  + "yopmail.com yopmail.fr yopmail.net cool.fr.nf jetable.fr.nf nospam.ze.tc getnada.com nada.email inboxkitten.com maildrop.cc mailnesia.com mailcatch.com mailnull.com mailsac.com mailpoof.com mailtemp.net "
  + "moakt.com moakt.cc tmail.ws tmpmail.org tmpmail.net tmails.net dispostable.com fakeinbox.com fakemail.net fakemailgenerator.com emailondeck.com emailfake.com email-fake.com generator.email "
  + "mohmal.com mytemp.email minuteinbox.com burnermail.io spamgourmet.com mintemail.com getairmail.com harakirimail.com incognitomail.org tempinbox.com tempail.com temporary-mail.net "
  + "crazymailing.com mail-temp.com linshiyouxiang.net luxusmail.org muellmail.com spambox.us spamex.com spamfree24.org dropmail.me 10mail.org emltmp.com mail.tm mail.gw internxt.com cock.li "
  + "armyspy.com cuvox.de dayrep.com einrot.com fleckens.hu gustr.com jourrapide.com rhyta.com superrito.com teleworm.us").split(" "));
/** mailbox hosts people and companies pay for: a domain whose mail lives here is an ordinary business or family domain */
const HOSTED_MAIL = ("google.com googlemail.com outlook.com office365.us zoho.com zoho.eu zoho.in zohomail.com messagingengine.com protonmail.ch proton.ch icloud.com pphosted.com ppe-hosted.com mimecast.com mimecast.co.za "
  + "barracudanetworks.com yandex.net mail.ru secureserver.net emailsrvr.com kundenserver.de ionos.com ionos.co.uk ionos.de 1and1.com ovh.net ovh.ca gandi.net hostinger.com titan.email privateemail.com migadu.com "
  + "mailbox.org infomaniak.ch infomaniak.com one.com rzone.de hostedemail.com dreamhost.com qq.com mxhichina.com aliyun.com netease.com 163.com larksuite.com feishu.cn tutanota.de mxroute.com mailanyone.net "
  + "exchangelabs.com hornetsecurity.com iphmx.com fastmail.com amazonaws.com runbox.com posteo.de transip.email loopia.se simply.com zone.eu naver.com hey.com").split(" ");
/** free forwarders: many unrelated people share them, so sharing one says nothing */
const FORWARDERS = ["cloudflare.net", "improvmx.com", "forwardemail.net", "registrar-servers.com", "simplelogin.co", "porkbun.com", "namebrightdns.com", "googledomains.com", "anonaddy.me", "addy.io"];
const within = (host: string, domains: Iterable<string>) => { for (const domain of domains) if (host === domain || host.endsWith(`.${domain}`)) return true; return false; };

/** where a domain's mail lives. `server`: the machine behind a domain that runs its own, the same for every domain on it */
export interface MailFacts { kind: "common" | "hosted" | "own" | "disposable"; server: string | null }
export function knownMail(domain: string): MailFacts | null {
  if (COMMON.has(domain) || COMMON_REGIONAL.test(domain)) return { kind: "common", server: null };
  if (within(domain, DISPOSABLE)) return { kind: "disposable", server: null };
  return INSTITUTION.test(domain) ? { kind: "hosted", server: null } : null;
}
export interface MailResolver { mx(domain: string): Promise<string[]>; address(host: string): Promise<string[]> }
export const systemResolver: MailResolver = {
  mx: async domain => (await resolveMx(domain)).sort((a, b) => a.priority - b.priority).map(row => row.exchange.toLowerCase().replace(/\.$/, "")).filter(Boolean),
  address: resolve4,
};
const MAIL_WAIT_MS = 800, MAIL_FRESH_MS = 24 * 3_600_000, MAIL_RETRY_MS = 60_000, MAIL_KEPT = 5_000;
/** looks a domain's mail host up by DNS (the domain only, never an address); anything slow or failing reads as unknown */
export function createMailLookup(resolver: MailResolver | null, now: () => number = Date.now) {
  const kept = new Map<string, { facts: MailFacts | null; until: number }>(), running = new Map<string, Promise<void>>();
  async function look(domain: string): Promise<MailFacts> {
    let hosts: string[];
    try { hosts = await resolver!.mx(domain); }
    catch (error) { if (!["ENOTFOUND", "ENODATA"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error; hosts = []; }
    const host = hosts[0];
    if (!host) return { kind: "own", server: null };
    if (within(host, DISPOSABLE)) return { kind: "disposable", server: null };
    if (within(host, HOSTED_MAIL)) return { kind: "hosted", server: null };
    if (within(host, FORWARDERS)) return { kind: "own", server: null };
    const addresses = await resolver!.address(host).catch(() => [] as string[]);
    return { kind: "own", server: [...addresses].sort()[0] ?? host };
  }
  const peek = (domain: string): MailFacts | null => { const known = knownMail(domain), hit = kept.get(domain); return known ?? (hit && hit.until > now() ? hit.facts : null); };
  return {
    peek,
    /** waits a moment for a domain not looked up yet; undefined when there is nothing to wait for */
    ready(domain: string): Promise<void> | undefined {
      if (!resolver || !domain || knownMail(domain) || (kept.get(domain)?.until ?? 0) > now()) return undefined;
      let run = running.get(domain);
      if (!run) {
        run = look(domain).then(facts => ({ facts, until: now() + MAIL_FRESH_MS }), () => ({ facts: null, until: now() + MAIL_RETRY_MS })).then(entry => {
          kept.delete(domain); kept.set(domain, entry); running.delete(domain);
          for (const key of kept.keys()) { if (kept.size <= MAIL_KEPT) break; kept.delete(key); }
        });
        running.set(domain, run);
      }
      let timer: ReturnType<typeof setTimeout>;
      return Promise.race([run, new Promise<void>(resolve => { timer = setTimeout(resolve, MAIL_WAIT_MS); timer.unref?.(); })]).finally(() => clearTimeout(timer));
    },
  };
}
export type MailLookup = ReturnType<typeof createMailLookup>;

const PRIVATE = /^(?:0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1?$|f[cd]|fe[89ab])/i;
/** a visitor's own address, or null for a proxy's or a private one, which would make strangers look alike */
export function visitorAddress(address: string | null | undefined): string | null {
  const plain = address?.replace(/^::ffff:(?=\d+\.)/i, "") ?? "";
  return isIP(plain) && !PRIVATE.test(plain) && !fromCloudflare(plain) ? plain : null;
}

export type KeyKind = keyof TrialRules["keepDays"];
/** security: identifying values are stored only through this keyed hash, so the stored rows alone reveal none of them */
export function trialKey(secret: Buffer, kind: KeyKind, value: string) { return `${kind}:${createHmac("sha256", secret).update(`${kind}\n${value}`).digest("base64url").slice(0, 32)}`; }

export interface TrialPerson {
  accountId: string; email: string;
  /** null when unknown */
  createdAt: number | null;
  /** `provider:subject` of each Google and Apple sign-in; an account with none signed up by email */
  identities: string[];
  address: string | null; device: string | null; mail: MailFacts | null;
  /** a web checkout of an account with no app behind it, on which working analytics saw nobody (trial-guard.ts `unseen`) */
  unseen?: boolean;
}
/** counts-only facts about an account; null: not known (a person who turned analytics off, a read that failed), which counts for nothing */
export interface ClientFacts {
  /** a page view, an app open or anything else only a person's browser or a real app sends */
  seen: boolean | null;
  /** the same, from an app */
  app: boolean | null;
  /** a message was sent or a bot replied */
  bots: boolean | null;
  /** an app ever signed in to it, by the service's own record */
  paired?: boolean;
}
export const NO_FACTS: ClientFacts = { seen: null, app: null, bots: null };
export function personKeys(secret: Buffer, person: TrialPerson): string[] {
  const key = (kind: KeyKind, value: string) => trialKey(secret, kind, value), address = visitorAddress(person.address);
  return [key("email", trialEmail(person.email)), ...person.identities.map(value => key("identity", value)), ...(person.device ? [key("device", person.device)] : []),
    ...(person.mail?.kind === "own" || person.mail?.kind === "disposable" ? [key("domain", domainOf(person.email))] : []), ...(person.mail?.server ? [key("mailServer", person.mail.server)] : []),
    ...(address ? [key("address", rateIp(address)), key("network", networkIp(address))] : [])];
}

const HOUR = 3_600_000, DAY = 24 * HOUR;
export const kindOf = (key: string) => key.slice(0, key.indexOf(":")) as KeyKind;
export const liveKeys = (row: Pick<TrialCheck, "keys">, at: number): TrialKey[] => row.keys.filter(key => key.until > at);
export interface TrialEvidence {
  at: number;
  checkouts: ReadonlyArray<Pick<StoredCheckout, "id" | "accountId" | "email" | "trialDays" | "trialRefused" | "createdAt">>;
  invoices: ReadonlyArray<Pick<StoredInvoice, "accountId" | "status" | "createdAt">>;
  checks: readonly TrialCheck[];
  /** the keys of every blocked account */
  blocked: ReadonlySet<string>;
  /** the person's traits that were just caught */
  caught?: readonly Trait[];
}
/** a trait's trials: distinct accounts, and how many of them were blocked */
export interface TraitCount { trials: number; blocked: number }
export const isCaught = (count: TraitCount | undefined, rules: TrialRules) => !!count && count.blocked >= rules.caught.blocked && count.blocked * 100 >= count.trials * rules.caught.percent;
/** names a computer comes with, which say nothing about who uses it */
const DEFAULT_NAME = /^(?:(?:mac|imac|macbook|macbook[ -]?(?:pro|air|neo)|mac[ -]?(?:mini|studio|pro)|(?:my )?(?:pc|computer|laptop|desktop)|localhost|unknown|linux|ubuntu|debian|fedora|arch|archlinux|omarchy|nixos|manjaro|mint|linuxmint|pop-os|kali|cachyos|endeavouros|opensuse|raspberrypi|msi|dell|asus|lenovo|hp|acer|thinkpad|surface)(?:[ -]?\(?\d{1,3}\)?)?|(?:desktop|laptop|win|ec2amaz|ip)-[a-z0-9-]+)(?:\.(?:local|lan|home|localdomain|fritz\.box))?$/i;
/** null when a part is missing or is nobody's own: half a card group, a computer's default name, a school's or a common mail domain */
export const traitKeys = {
  card: (card: { country: string | null; network?: string | null; type: string | null }) => card.country && card.network && card.type ? `card ${card.country} ${card.network} ${card.type}`.toLowerCase() : null,
  device: (session: { name: string; platform: string | null }) => session.name.trim() && !DEFAULT_NAME.test(session.name.trim()) ? `device ${session.platform ?? ""} ${session.name.trim()}`.toLowerCase() : null,
  domain: (email: string) => { const domain = domainOf(email); const kind = domain ? knownMail(domain)?.kind : "common"; return kind === undefined || kind === "disposable" ? `domain ${domain}` : null; },
};
/** the facts that hold for this person now, whatever plan they pick (`largest_size` is added per plan) */
export function trialSignals(person: TrialPerson, keys: readonly string[], evidence: TrialEvidence, rules: TrialRules): TrialSignal[] {
  const { at } = evidence, found = new Set<TrialSignal>(), mine = new Set(keys), recent = at - rules.windowHours.repeat * HOUR, domain = domainOf(person.email);
  const rented = person.mail?.kind === "own" || person.mail?.kind === "disposable";
  // a Google or Apple account on a domain of one's own is already somebody's standing identity
  if (person.mail?.kind === "own" && !person.identities.length) found.add("own_domain");
  if (person.mail?.kind === "disposable") found.add("disposable_domain");
  if (person.createdAt !== null && at - person.createdAt < rules.counts.freshMinutes * 60_000) found.add("fresh_account");
  let refused = 0;
  for (const row of evidence.checkouts) {
    if (row.createdAt > at) continue;
    if (row.accountId === person.accountId) { if (row.trialRefused && row.createdAt > at - rules.windowHours.hold * HOUR) refused++; continue; }
    if (row.trialDays === undefined || row.createdAt <= recent || !row.email) continue;
    if (rented && domainOf(row.email) === domain) found.add("domain_repeat");
    if (siblings(row.email, person.email)) found.add("sibling_address");
  }
  for (const row of evidence.invoices) if (row.accountId === person.accountId && row.status === "failed" && row.createdAt <= at && row.createdAt > at - rules.windowHours.hold * HOUR) refused++;
  if (refused) found.add(refused >= rules.counts.refusedCards ? "refused_cards" : "refused_card");
  const own = keys.find(key => kindOf(key) === "domain"), serverDomains = new Set<string>(), addresses = new Set<string>(), networks = new Set<string>();
  for (const row of evidence.checks) {
    if (row.accountId === person.accountId || row.at > at) continue;
    for (const { k } of liveKeys(row, at)) if (mine.has(k)) {
      const kind = kindOf(k);
      if (kind === "device" && row.ranAt !== undefined) found.add("device_repeat");
      if (kind === "address" && row.at > recent) addresses.add(row.accountId);
      if (kind === "network" && row.at > recent) networks.add(row.accountId);
      if (kind === "mailServer" && row.at > at - rules.windowHours.mailServer * HOUR) { const other = row.keys.find(key => kindOf(key.k) === "domain")?.k; if (other && other !== own) serverDomains.add(other); }
    }
  }
  if (serverDomains.size >= rules.counts.sharedMailServerDomains) found.add("shared_mail_server");
  if (addresses.size >= rules.counts.addressCrowd || networks.size >= rules.counts.networkCrowd) found.add("network_crowd");
  else if (addresses.size) found.add("network_repeat");
  const near = keys.filter(key => evidence.blocked.has(key)).map(kindOf);
  if (near.some(kind => kind === "device" || kind === "domain" || kind === "mailServer")) found.add("linked_blocked");
  else if (near.includes("address")) found.add("near_blocked");
  if (!person.identities.length && oddDots(person.email)) found.add("odd_dots");
  if (!person.identities.length && madeUpName(person.email)) found.add("made_up_name");
  for (const trait of evidence.caught ?? []) found.add(`caught_${trait}`);
  if (person.unseen) {
    const quick = person.createdAt !== null && at - person.createdAt < rules.counts.quickMinutes * 60_000, byEmail = !person.identities.length;
    found.add("no_client_activity");
    if (quick) found.add("quick_checkout");
    // a domain of one's own already counts for the email sign-up it takes
    if (byEmail && !found.has("own_domain")) found.add("email_signup");
    if (quick && byEmail) found.add("scripted_signup");
  }
  return [...found];
}
export const scoreOf = (signals: readonly TrialSignal[], rules: TrialRules) => signals.reduce((sum, signal) => sum + rules.weights[signal], 0);
export const levelOf = (score: number, rules: TrialRules): TrialLevel => score >= rules.levels.high ? "high" : score >= rules.levels.medium ? "medium" : "low";
/** the largest size a trial covers runs only at low risk; the small one until high. `attack`: whether the silent facts count.
 *  `known`: signed in with google or apple, or seen, so what others share or how the address looks says nothing about them */
export function trialVerdict(signals: readonly TrialSignal[], rules: TrialRules, { attack, known }: { attack: boolean; known: boolean } = { attack: true, known: false }) {
  const alone = !attack || known || !signals.includes("no_client_activity");
  // being unseen costs nothing by itself, in an attack either: only as a whole script, or beside a trait that was caught
  const quiet = !attack || !signals.includes("scripted_signup") && (alone || !signals.some(signal => TRAIT_SIGNALS.includes(signal)));
  const uncounted = signals.filter(signal => quiet && SILENT_SIGNALS.includes(signal) || alone && TRAIT_SIGNALS.includes(signal));
  const signed = !known && signals.some(signal => REAL_SIGNS.includes(signal) && !uncounted.includes(signal));
  if (!signed) uncounted.push(...signals.filter(signal => ADDRESS_SIGNALS.includes(signal)));
  const score = scoreOf(signals.filter(signal => !uncounted.includes(signal)), rules), small = levelOf(score, rules), large = levelOf(score + rules.weights.largest_size, rules);
  return { score, signals, uncounted, small, large, trialOnSmall: small !== "high", trialOnLarge: large === "low" };
}
export type TrialVerdict = ReturnType<typeof trialVerdict>;
export const keyUntil = (key: string, at: number, rules: TrialRules) => at + rules.keepDays[kindOf(key)] * DAY;
