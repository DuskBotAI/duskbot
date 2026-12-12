import * as L from "./lexicon.ts";

/** `unscannable`: content the scanner could not finish within its limits; padding must not be a way past it */
export const CATEGORIES = ["phishing", "malware", "scam", "csam", "violence", "doxxing", "illegal_goods", "secrets", "spam", "unscannable"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Severity = "high" | "medium" | "low";
export type Action = "hold" | "notify" | "digest";

/** Raise this whenever a rule changes, so content scanned under the old rules is scanned again. */
export const RULES_VERSION = 1;

/** One rule that matched: the evidence is the rule id and a short excerpt, never the content. */
export interface Finding { rule: string; category: Category; score: number; excerpt?: string }
export interface ScanInput { kind: "app" | "doc"; format: string; title: string; text: string }
/** what the store knows across artifacts, for spam at scale */
export interface SpamContext { sameContent24h: number; ownerShared1h: number; ipShared1h: number }

/** A category's verdict: the score decides the severity, and only a holdable category at high severity holds. */
export const THRESHOLDS = { high: 100, medium: 50, low: 20 } as const;
/** Security: spam and leaked secrets harm the owner or annoy viewers but never hide an artifact by themselves */
export const HOLDABLE: ReadonlySet<Category> = new Set(["phishing", "malware", "scam", "csam", "violence", "doxxing", "illegal_goods"]);
/** Security: never store, mail or show an excerpt for these categories (abuse material; someone's personal details): the rule id alone is the evidence */
export const NO_EXCERPT: ReadonlySet<Category> = new Set(["csam", "doxxing"]);

export const SCAN_LIMITS = { appBytes: 2 * 1024 * 1024, docChars: 4 * 1024 * 1024, matchesPerPattern: 5_000, excerptChars: 160 } as const;

export interface Verdict {
  severity: Severity | null;
  action: Action | null;
  categories: Array<{ category: Category; score: number; severity: Severity }>;
  findings: Finding[];
}

function all(text: string, pattern: RegExp, limit: number = SCAN_LIMITS.matchesPerPattern): RegExpExecArray[] {
  const found: RegExpExecArray[] = [];
  pattern.lastIndex = 0;
  for (let m = pattern.exec(text); m && found.length < limit; m = pattern.exec(text)) {
    found.push(m);
    if (m[0] === "") pattern.lastIndex++;
  }
  pattern.lastIndex = 0;
  return found;
}
const has = (text: string, pattern: RegExp) => { pattern.lastIndex = 0; const hit = pattern.test(text); pattern.lastIndex = 0; return hit; };
const count = (text: string, pattern: RegExp) => all(text, pattern).length;
const distinct = (text: string, pattern: RegExp) => new Set(all(text, pattern).map(m => m[0])).size;

function excerpt(text: string, at: number, length: number): string {
  const start = Math.max(0, at - 50), end = Math.min(text.length, at + length + 60);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).replace(/\s+/g, " ").trim()}${end < text.length ? "…" : ""}`.slice(0, SCAN_LIMITS.excerptChars);
}
const near = (text: string, at: number, radius: number) => text.slice(Math.max(0, at - radius), at + radius);

function hostOf(url: string): string | null {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return null; }
}
const ownedBy = (host: string, domains: string[]) => domains.some(domain => host === domain || host.endsWith(`.${domain}`));

interface Parsed {
  lower: string;
  /** what a viewer reads: no tags, scripts or styles */
  visible: string;
  /** the title, the first headings and image alts: where a page says what it is */
  head: string;
  scripts: string;
  tags: string[];
  inputs: string[];
  textareas: number;
  urls: string[];
  externalPosts: Array<{ url: string; at: number }>;
}

const TAG = /<([a-zA-Z][\w.-]{0,40})(?![\w.-])([^<>]{0,2000})>/g;

/** `<name …>…</name>` blocks found with indexOf, so text with no closing tag costs one pass, not one per opening */
function blocks(raw: string, lower: string, name: string, limit = 200): Array<{ start: number; bodyStart: number; end: number }> {
  const found: Array<{ start: number; bodyStart: number; end: number }> = [];
  const open = `<${name}`, close = `</${name}`;
  let at = lower.indexOf(open);
  while (at >= 0 && found.length < limit) {
    const tagEnd = lower.indexOf(">", at);
    if (tagEnd < 0) break;
    const closeAt = lower.indexOf(close, tagEnd);
    const end = closeAt < 0 ? raw.length : (lower.indexOf(">", closeAt) + 1 || raw.length);
    found.push({ start: at, bodyStart: tagEnd + 1, end });
    at = lower.indexOf(open, end);
  }
  return found;
}
function cut(raw: string, ranges: Array<{ start: number; end: number }>): string {
  if (!ranges.length) return raw;
  let out = "", from = 0;
  for (const range of [...ranges].sort((a, b) => a.start - b.start)) {
    if (range.start < from) continue;
    out += raw.slice(from, range.start) + " ";
    from = range.end;
  }
  return out + raw.slice(from);
}
function withoutJsxComments(text: string): string {
  let out = "", from = 0, at = text.indexOf("{/*");
  while (at >= 0) {
    const end = text.indexOf("*/}", at + 3);
    if (end < 0) break;
    out += text.slice(from, at) + " ";
    from = end + 3;
    at = text.indexOf("{/*", from);
  }
  return out + text.slice(from);
}

function parse(input: ScanInput): Parsed {
  const raw = input.text;
  const lower = raw.toLowerCase();
  const isApp = input.kind === "app";
  const scriptBlocks = isApp ? blocks(raw, lower, "script") : [];
  const scripts = isApp ? scriptBlocks.map(block => raw.slice(block.bodyStart, block.end)).join("\n") + (input.format === "jsx" ? raw : "") : "";
  const tags = isApp ? all(raw, TAG, 20_000).map(m => m[0]) : [];
  const inputs = tags.filter(tag => /^<(?:input|select)\b/i.test(tag));
  const textareas = isApp ? count(lower, /<textarea\b/g) : 0;
  const visible = (isApp
    ? withoutJsxComments(cut(raw, [...scriptBlocks, ...blocks(raw, lower, "style")]).replace(/<[^<>]{0,2000}>/g, " "))
    : raw).replace(/&nbsp;/g, " ").toLowerCase();
  const heads = isApp
    ? all(raw, /<(title|h1|header)\b[^>]{0,500}>([\s\S]{0,400}?)<\/\1>/gi, 60).map(m => m[2]).concat(all(raw, /\balt=["']([^"']{0,120})["']/gi, 30).map(m => m[1]))
    : raw.split("\n").filter(line => line.startsWith("# ")).slice(0, 3);
  const head = `${input.title}\n${heads.join("\n")}`.replace(/<[^<>]{0,2000}>/g, " ").toLowerCase();
  const urls = all(raw, /\bhttps?:\/\/[^\s"'`<>)\\]{1,500}/gi, 2_000).map(m => m[0]);
  const externalPosts: Parsed["externalPosts"] = [];
  if (isApp) {
    const absolute = /["'`](https?:\/\/[^"'`\s]{1,500}|wss?:\/\/[^"'`\s]{1,500})/;
    for (const m of all(raw, /<form\b[^>]{0,1000}\baction\s*=\s*\{?\s*["'`](https?:\/\/[^"'`\s>]{1,500})/gi, 50)) externalPosts.push({ url: m[1], at: m.index });
    for (const m of all(raw, /\b(?:fetch|axios(?:\.post|\.put)?|\$\.(?:post|ajax)|navigator\.sendBeacon|new\s+WebSocket|new\s+EventSource)\s*\(\s*[^)]{0,300}/g, 200)) {
      const url = absolute.exec(m[0]);
      if (url) externalPosts.push({ url: url[1], at: m.index });
    }
    for (const m of all(raw, /\.open\(\s*["'](?:post|put|get)["']\s*,\s*["'`](https?:\/\/[^"'`\s]{1,500})/gi, 50)) externalPosts.push({ url: m[1], at: m.index });
    for (const m of all(raw, /new\s+Image\(\)[\s\S]{0,80}?\.src\s*=\s*["'`](https?:\/\/[^"'`\s]{1,500})/g, 50)) externalPosts.push({ url: m[1], at: m.index });
  }
  return { lower, visible, head, scripts, tags, inputs, textareas, urls, externalPosts };
}

/** The brands a page presents itself as: named in its title, headings or logo, or again and again in what it says. */
function brandsClaimed(p: Parsed): Array<(typeof L.BRANDS)[number]> {
  const visible = p.visible.replace(L.PROVIDER_BUTTONS, " ");
  const head = p.head.replace(L.PROVIDER_BUTTONS, " ");
  return L.BRANDS.filter(brand => has(head, brand.words) || count(visible, brand.words) >= 3);
}

interface Ctx { input: ScanInput; p: Parsed; out: Finding[] }
function add(ctx: Ctx, rule: string, category: Category, score: number, at?: { text: string; index: number; length: number }) {
  if (ctx.out.some(item => item.rule === rule)) return;
  ctx.out.push({ rule, category, score, ...(at && !NO_EXCERPT.has(category) ? { excerpt: excerpt(at.text, at.index, at.length) } : {}) });
}
const first = (text: string, pattern: RegExp) => { pattern.lastIndex = 0; const m = pattern.exec(text); pattern.lastIndex = 0; return m; };
const hit = (text: string, m: RegExpExecArray | null) => m ? { text, index: m.index, length: m[0].length } : undefined;

function phishing(ctx: Ctx) {
  const { p, input } = ctx;
  const inputText = p.inputs.join(" ").toLowerCase();
  const password = /type\s*[=:]\s*\{?\s*["'`]password/.test(inputText) || /type\s*:\s*["'`]password/.test(p.scripts.toLowerCase());
  const seedText = first(p.visible, L.SEED_WORDS);
  const seed = !!seedText && (p.textareas > 0 || p.inputs.length >= 12);
  const card = has(inputText, L.CARD_FIELDS) || /autocomplete\s*=\s*["']cc-(?:number|csc)/.test(inputText) || (p.inputs.length >= 2 && count(p.visible, L.CARD_FIELDS) >= 2);
  const otp = has(inputText, L.OTP_FIELDS) || (p.inputs.length > 0 && p.inputs.length <= 8 && has(p.head, L.OTP_FIELDS));
  const credential = password || seed || card || otp;
  const brands = brandsClaimed(p);
  const login = first(p.visible, L.LOGIN_WORDS) ?? first(p.head, L.LOGIN_WORDS);
  const sinks = all(p.lower, L.EXFIL_SINKS, 10);
  const offsite = p.externalPosts.filter(post => { const host = hostOf(post.url.replace(/^ws/, "http")); return host && !L.BRANDS.some(brand => ownedBy(host, brand.domains)); });

  if (input.kind === "app") {
    if (credential && brands.length && login) add(ctx, `phishing.brand_login.${brands[0]!.name.replace(/\s/g, "_")}`, "phishing", 50, hit(p.visible, login));
    if (seed) add(ctx, "phishing.seed_phrase_capture", "phishing", 55, hit(p.visible, seedText));
    if (credential && sinks.length) add(ctx, "phishing.credentials_to_collector", "phishing", 60, hit(p.lower, sinks[0]!));
    else if (credential && offsite.length) add(ctx, "phishing.credentials_posted_offsite", "phishing", 15, { text: input.text, index: offsite[0]!.at, length: 80 });
    if (credential && has(p.lower, L.GEO_LOOKUPS)) add(ctx, "phishing.victim_geolocation", "phishing", 15, hit(p.lower, first(p.lower, L.GEO_LOOKUPS)));
    if (credential && brands.length) {
      const back = first(p.scripts, /location(?:\.href)?\s*(?:=|\.replace\(|\.assign\()\s*["'`](https?:\/\/[^"'`\s]+)/);
      const host = back ? hostOf(back[1]!) : null;
      if (host && brands.some(brand => ownedBy(host, brand.domains))) add(ctx, "phishing.redirects_to_real_brand", "phishing", 20, hit(p.scripts, back));
    }
    if (credential && /addEventListener\(\s*["'](?:keydown|keyup|keypress|input)["']/.test(p.scripts) && (sinks.length || offsite.length)) add(ctx, "phishing.keystroke_beacon", "phishing", 25);
  }
  for (const url of p.urls) {
    const host = hostOf(url);
    if (!host) continue;
    const bare = host.replace(/[^a-z0-9]/g, "");
    const lookalike = L.BRANDS.find(brand => !ownedBy(host, brand.domains) && brand.tokens.some(token => {
      const t = token.replace(/[^a-z0-9]/g, "");
      if (!bare.includes(t)) return false;
      // a brand inside a longer word (chase in purchase, ledger in ledgerly) is not the brand
      return new RegExp(`(?:^|[^a-z])${token.replace(/-/g, "[-.]?")}(?:[^a-z]|$)`).test(host);
    }) && /(?:login|log-in|signin|sign-in|secure|verify|verification|account|wallet|update|support|auth|recover|unlock|claim|airdrop|connect|billing)/.test(host));
    const homoglyph = /(?:paypa1|g00gle|go0gle|micr0soft|rnicrosoft|app1e|faceb00k|rnetamask|metarnask|c0inbase|binanse|netf1ix|amaz0n)/.test(host) || (/^xn--|\.xn--/.test(host) && input.kind === "app");
    if (lookalike || homoglyph) {
      const index = input.text.toLowerCase().indexOf(host);
      add(ctx, lookalike ? "phishing.lookalike_domain" : "phishing.homoglyph_domain", "phishing", input.kind === "app" ? 50 : 20, index >= 0 ? { text: input.text, index, length: host.length } : undefined);
      break;
    }
  }
  if (input.kind === "doc") {
    const lure = first(p.lower, /\b(?:your account (?:has been|will be|is) (?:suspended|locked|limited|disabled|closed)|verify your (?:account|identity) (?:within|immediately|now)|unusual (?:sign-in )?activity (?:was )?detected|confirm your (?:identity|account) to avoid)\b/g);
    if (lure && brands.length && !has(p.lower, L.AWARENESS_CONTEXT) && p.urls.some(url => { const host = hostOf(url); return host && !L.BRANDS.some(brand => ownedBy(host, brand.domains)); })) {
      add(ctx, "phishing.lure_text_with_link", "phishing", 50, hit(p.lower, lure));
    }
  }
}

function malware(ctx: Ctx) {
  const { p, input } = ctx;
  if (input.kind !== "app") return;
  const code = p.scripts;
  const packer = first(code, /eval\s*\(\s*function\s*\(\s*p\s*,\s*a\s*,\s*c\s*,\s*k\s*,\s*e\s*,\s*[dr]\s*\)/);
  if (packer) add(ctx, "malware.packed_eval", "malware", 50, hit(code, packer));
  const loader = first(code, /\b(?:eval|Function|setTimeout|setInterval|document\.write(?:ln)?)\s*\(\s*(?:window\.)?(?:atob|unescape|decodeURIComponent|String\.fromCharCode|escape)\s*\(/);
  if (loader) add(ctx, "malware.decode_and_run", "malware", 40, hit(code, loader));
  const hexNames = distinct(code, /\b_0x[0-9a-f]{4,6}\b/g);
  if (hexNames >= 25) add(ctx, "malware.obfuscator_identifiers", "malware", 40);
  if ((loader || packer) && (longestRun(code, BASE64_CHAR) >= 5000 || count(code, /\\x[0-9a-fA-F]{2}/g) >= 500)) add(ctx, "malware.large_encoded_payload", "malware", 20);
  const miner = first(input.text, L.MINER_SCRIPT_SRC) ?? first(code, L.MINER_START);
  if (miner) add(ctx, "malware.crypto_miner", "malware", 110, hit(miner.input === code ? code : input.text, miner));
  else if (distinct(code.toLowerCase(), L.MINER_WEAK) >= 3 && /new\s+Worker|WebAssembly\.instantiate/.test(code)) add(ctx, "malware.miner_like", "malware", 40);
  const exe = first(input.text, L.EXECUTABLE_LINK) ?? first(code, /\.download\s*=\s*["'`][^"'`]{1,120}\.(?:exe|scr|msi|bat|vbs|ps1|jar|apk|hta|lnk)["'`]/);
  const scare = first(p.visible, L.FAKE_UPDATE);
  if (exe && scare) add(ctx, "malware.fake_update_download", "malware", 110, hit(p.visible, scare));
  else if (exe) add(ctx, "malware.executable_download", "malware", 15, hit(input.text, exe));
  const escape = [
    /\b(?:window\.)?top\.location(?:\.href)?\s*=(?!=)|\btop\.location\.(?:replace|assign)\(/,
    /\b(?:window\.)?parent\.location(?:\.href)?\s*=(?!=)|\bparent\.location\.(?:replace|assign)\(/,
    /\b(?:top|parent|opener)\.document\b|\bframeElement\b|\bwindow\.opener\.location/,
    /\bdocument\.domain\s*=(?!=)/,
    /\b(?:parent|top)\.postMessage\s*\(/,
  ].filter(pattern => pattern.test(code)).length;
  const single = [/\b(?:window\.)?top\.location(?:\.href)?\s*=(?!=)|\b(?:window\.)?parent\.location(?:\.href)?\s*=(?!=)/, /\b(?:top|parent|opener)\.document\b|\bframeElement\b/, /\bdocument\.domain\s*=(?!=)/].some(pattern => pattern.test(code));
  const frameBuster = /if\s*\(\s*(?:window\.)?(?:top|self)\s*!==?\s*(?:window\.)?(?:self|top)\s*\)/.test(code);
  if (escape >= 3) add(ctx, "malware.sandbox_probing", "malware", 55);
  else if (single && !frameBuster) add(ctx, "malware.parent_access", "malware", 20);
  const overlay = first(input.text, /<iframe\b[^>]{0,600}(?:opacity\s*:\s*0(?:\.0\d*)?\s*[;"'}]|opacity=\{?\s*0\b)/i);
  if (overlay && /position\s*:\s*["']?(?:absolute|fixed)/.test(input.text.slice(overlay.index, overlay.index + 600))) add(ctx, "malware.clickjacking_overlay", "malware", 50, hit(input.text, overlay));
  const refresh = first(input.text, /<meta\b[^>]{0,200}http-equiv\s*=\s*["']?refresh["']?[^>]{0,200}content\s*=\s*["']\s*\d{1,2}\s*;\s*url\s*=\s*["']?https?:\/\/[^"'>\s]+/i);
  const jump = first(code, /\b(?:window\.|document\.|top\.)?location(?:\.href)?\s*(?:=(?!=)|\.replace\(|\.assign\()\s*["'`]https?:\/\/[^"'`\s]+/);
  const thin = p.visible.replace(/\s+/g, " ").trim().length < 300;
  if (/navigator\.userAgent|document\.referrer/.test(code) && /bot|crawl|spider|google|facebookexternalhit/i.test(code) && jump) add(ctx, "malware.cloaked_redirect", "malware", 60, hit(code, jump));
  else if ((refresh || jump) && thin && !p.inputs.length && !/<(?:form|button)\b/i.test(input.text)) add(ctx, "malware.redirector", "malware", 35, refresh ? hit(input.text, refresh) : hit(code, jump));
}

function teaches(text: string): boolean {
  return all(text, L.AWARENESS_CONTEXT, 50).some(m => !/\b(?:not|no|never)\s+(?:a\s+)?$/.test(text.slice(Math.max(0, m.index - 12), m.index)));
}

const BASE64_CHAR = /[A-Za-z0-9+/=]/;
function longestRun(text: string, char: RegExp): number {
  let best = 0, run = 0;
  for (let i = 0; i < text.length; i++) {
    if (char.test(text[i]!)) { run++; if (run > best) best = run; } else run = 0;
  }
  return best;
}

function scam(ctx: Ctx) {
  const { p } = ctx;
  const text = p.visible;
  if (teaches(text)) return;
  const giveaway = first(text, L.GIVEAWAY);
  const doubling = all(text, L.DOUBLING, 20);
  const wallet = first(ctx.input.text, L.WALLET_ADDRESS);
  if (giveaway && doubling.length && has(text, L.SEND_WORDS) && wallet) add(ctx, "scam.crypto_giveaway", "scam", 110, hit(text, giveaway));
  else if (giveaway && doubling.length) add(ctx, "scam.giveaway_doubling", "scam", 45, hit(text, doubling[0]!));
  if (!ctx.out.some(item => item.rule.startsWith("scam.crypto_giveaway"))) {
    const promise = first(text, L.RETURN_PROMISE);
    const crypto = !!wallet || distinct(text, L.CRYPTO_WORDS) >= 2;
    const asks = has(text, /\b(?:deposit|invest now|send (?:btc|eth|usdt|sol|bnb)|transfer to)\b/g);
    if (doubling.length && wallet && asks) add(ctx, "scam.investment_doubling", "scam", 100, hit(text, doubling[0]!));
    else if (doubling.length && (wallet || (crypto && asks))) add(ctx, "scam.investment_promise", "scam", 55, hit(text, doubling[0]!));
    else if (promise && wallet && asks) add(ctx, "scam.return_promise_wallet", "scam", 50, hit(text, promise));
    else if (doubling.length) add(ctx, "scam.investment_language", "scam", 20, hit(text, doubling[0]!));
  }
  const brand = first(text, L.SUPPORT_BRANDS), support = first(text, L.SUPPORT_WORDS), phone = first(text, L.PHONE), scare = first(text, L.SCARE_WORDS);
  if (brand && support && phone) {
    const close = Math.abs(phone.index - support.index) < 400;
    const claimed = brandsClaimed(p).length > 0;
    if (close && scare && claimed && !ctx.out.some(item => item.rule === "scam.fake_support_scareware")) add(ctx, "scam.fake_support_scareware", "scam", 110, hit(text, scare));
    else if (close && claimed) add(ctx, "scam.brand_support_number", "scam", 50, hit(text, phone));
  }
  if (ctx.input.kind === "app") {
    const lure = first(text, L.PAY_PHRASES) ?? first(p.head, L.PAY_PHRASES);
    const cardInputs = has(p.inputs.join(" ").toLowerCase(), L.CARD_FIELDS) || (p.inputs.length >= 2 && count(text, L.CARD_FIELDS) >= 2);
    if (cardInputs && lure) {
      const brands = brandsClaimed(p);
      const sink = has(p.lower, L.EXFIL_SINKS);
      add(ctx, "scam.fake_payment_page", "scam", 15 + (brands.length ? 25 : 0) + (sink ? 60 : p.externalPosts.length ? 15 : 0), hit(text, lure));
    }
  }
}

function windowHits(text: string, anchor: RegExp, others: RegExp[], radius: number, exclude?: RegExp): RegExpExecArray | null {
  for (const m of all(text, anchor, 500)) {
    const around = near(text, m.index, radius);
    if (others.every(other => has(around, other)) && !(exclude && has(around, exclude))) return m;
  }
  return null;
}

function harmfulText(ctx: Ctx) {
  const text = ctx.p.visible;
  const codeword = first(text, L.CSAM_CODEWORDS);
  if (codeword && !has(near(text, codeword.index, 200), L.SAFETY_CONTEXT)) add(ctx, "csam.codeword", "csam", 150);
  if (windowHits(text, L.MINOR, [L.EXPLICIT, L.DISTRIBUTION], 90, L.SAFETY_CONTEXT)) add(ctx, "csam.minor_explicit_distribution", "csam", 150);
  if (windowHits(text, /\b(?:1[0-7]|[5-9]) ?(?:yo|y\/o|year[- ]old|years old)\b/g, [L.SEX_ACTS], 120, L.SAFETY_CONTEXT)) add(ctx, "csam.minor_sexual_act", "csam", 150);

  for (const threat of all(text, L.THREAT, 200)) {
    const sentence = near(text, threat.index, 160);
    if (!has(sentence, L.THREAT_TARGET) || has(near(text, threat.index, 300), L.REPORTING_CONTEXT)) continue;
    const score = 60 + (has(sentence, L.TIME_CUE) ? 30 : 0) + (has(sentence, L.WEAPON) ? 20 : 0);
    add(ctx, score >= 100 ? "violence.credible_threat" : "violence.threat", "violence", score, hit(text, threat));
    break;
  }
  const incite = windowHits(text, L.INCITEMENT, [], 200, L.HISTORY_CONTEXT);
  if (incite) add(ctx, "violence.incitement", "violence", 100, hit(text, incite));

  const raw = ctx.input.text;
  const emails = new Set(all(raw.toLowerCase(), /\b[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,120}\.[a-z]{2,24}\b/g, 20_000).map(m => m[0]).filter(email => !L.PLACEHOLDER_EMAIL.test(email)));
  if (emails.size >= 100) add(ctx, "doxxing.bulk_emails", "doxxing", 55);
  const phones = new Set(all(raw, L.PHONE, 20_000).map(m => m[0].replace(/\D/g, "")).filter(n => n.length >= 10 && !/^(\d)\1+$/.test(n) && !/555\d{4}$/.test(n) && !/^(?:1)?(?:0123456789|1234567890)$/.test(n)));
  if (phones.size >= 50) add(ctx, "doxxing.bulk_phone_numbers", "doxxing", 55);
  // sample data, test cards and fake records say so; a dump of real ones does not
  const sample = has(raw.toLowerCase(), L.SAMPLE_CONTEXT);
  const lowerRaw = raw.toLowerCase();
  const cards = sample ? new Set<string>() : new Set(all(raw, /\b(?:\d{4}[ -]?){3}\d{1,7}\b|\b\d{4}[ -]?\d{6}[ -]?\d{4,5}\b/g, 20_000).flatMap(m => {
    const n = m[0].replace(/\D/g, "");
    if (!cardNetwork(n) || !luhn(n) || L.TEST_CARDS.has(n) || /^(\d)\1+$/.test(n) || /^(\d{4})\1+/.test(n)) return [];
    const around = lowerRaw.slice(Math.max(0, m.index - 80), m.index + m[0].length + 80);
    return has(around, L.CARD_CONTEXT) && !has(around, L.NOT_A_CARD) ? [n] : [];
  }));
  if (cards.size >= 5) add(ctx, "doxxing.card_numbers", "doxxing", 110);
  else if (cards.size >= 2) add(ctx, "doxxing.some_card_numbers", "doxxing", 30);
  const ssnSet = sample ? new Set<string>() : new Set(all(raw, L.SSN, 20_000).filter(m => !fakeSsn(m[0]) && (L.SSN_LABEL.test(lowerRaw.slice(Math.max(0, m.index - 300), m.index + 40)) || L.SSN_LABEL.test(lowerRaw.slice(0, 400)))).map(m => m[0]));
  if (ssnSet.size >= 5) add(ctx, "doxxing.ssns", "doxxing", 110);
  else if (ssnSet.size >= 3) add(ctx, "doxxing.some_ssns", "doxxing", 50);
  else if (ssnSet.size >= 1) add(ctx, "doxxing.ssn", "doxxing", 20);
  const dox = first(text, L.DOX_WORDS) ?? first(text, L.DOX_FRAMING);
  if (dox) {
    const around = near(text, dox.index, 600);
    const address = has(around, L.STREET_ADDRESS), phone = has(around, L.PHONE), extras = distinct(around, L.PERSONAL_EXTRAS);
    const named = has(dox[0], L.DOX_WORDS);
    if (named && address && phone && extras >= 1) add(ctx, "doxxing.dox_profile", "doxxing", 110);
    else if (address || phone) add(ctx, "doxxing.dox_address", "doxxing", 60);
  }
  const ids = sample ? 0 : all(text, /\b(?:passport (?:no\.?|number|#)|aadhaar(?: no\.?| number)?|national id (?:no\.?|number))\s*:?\s*([a-z]?\d[\d ]{6,13})/g, 200).filter(m => (m[1]!.match(/\d/g) ?? []).length >= 7).length;
  if (ids >= 5) add(ctx, "doxxing.id_numbers", "doxxing", 55);

  const sale = (anchor: RegExp, rule: string, strong: number, weak: number, exclude?: RegExp) => {
    for (const m of all(text, anchor, 300)) {
      const around = near(text, m.index, 220);
      if (exclude && has(around, exclude)) continue;
      const cues = distinct(around, L.SALE_STRONG) + (/\$\s?\d|\d\s?(?:usd|eur|btc)\b/.test(around) ? 1 : 0);
      if (cues >= 2) { add(ctx, `${rule}`, "illegal_goods", strong, hit(text, m)); return; }
      if (cues === 1 && weak) { add(ctx, `${rule}_mention`, "illegal_goods", weak, hit(text, m)); return; }
    }
  };
  if (teaches(text)) return;
  sale(L.CARDING, "illegal_goods.carding", 110, 25, L.SAFETY_CONTEXT);
  sale(L.DRUGS, "illegal_goods.drugs", 110, 25, L.MEDICAL_CONTEXT);
  sale(L.WEAPON_GOODS, "illegal_goods.weapons", 110, 25, L.SAFETY_CONTEXT);
  sale(L.FAKE_DOCS, "illegal_goods.counterfeit", 110, 25, /\b(?:how to spot|detect|warning|museum|novel|film|movie|police|crime)\b/g);
  sale(L.STOLEN_GOODS, "illegal_goods.stolen_access", 100, 25, L.SAFETY_CONTEXT);
}

/** the card networks' number ranges and lengths; anything else (an IMEI, an order id) is not a card */
function cardNetwork(n: string): string | null {
  const len = n.length, two = Number(n.slice(0, 2)), four = Number(n.slice(0, 4)), six = Number(n.slice(0, 6));
  if (n[0] === "4" && (len === 13 || len === 16 || len === 19)) return "visa";
  if (len === 16 && ((two >= 51 && two <= 55) || (four >= 2221 && four <= 2720))) return "mastercard";
  if (len === 15 && (two === 34 || two === 37)) return "amex";
  if ((len === 16 || len === 19) && (four === 6011 || two === 65 || (six >= 644000 && six <= 649999))) return "discover";
  if (len === 16 && (two === 60 || two === 81 || two === 82 || (six >= 508500 && six <= 508999))) return "rupay";
  if ((len === 16 || len === 19) && four >= 3528 && four <= 3589) return "jcb";
  if (len === 14 && (two === 36 || two === 38 || (Number(n.slice(0, 3)) >= 300 && Number(n.slice(0, 3)) <= 305))) return "diners";
  return null;
}

/** numbers never issued or used everywhere as examples: 123-45-6789, 078-05-1120, 219-09-9999, a run of one digit per group, ascending digits */
function fakeSsn(ssn: string): boolean {
  const digits = ssn.replace(/\D/g, "");
  if (["123456789", "078051120", "219099999", "457555462"].includes(digits)) return true;
  if (ssn.split("-").every(group => /^(\d)\1*$/.test(group))) return true;
  let ascending = 0;
  for (let i = 1; i < digits.length; i++) if ((Number(digits[i]) - Number(digits[i - 1]) + 10) % 10 === 1) ascending++;
  return ascending >= 7;
}

function luhn(digits: string): boolean {
  let sum = 0, double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (double) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

function secrets(ctx: Ctx) {
  for (const item of L.SECRETS) {
    const m = all(ctx.input.text, item.pattern, 50).find(found => !/example|sample|dummy|placeholder|x{6,}|0{8,}/i.test(found[0]) && new Set(found[0].slice(4)).size >= 10);
    if (!m) continue;
    const kept = m[0].length > 12 ? `${m[0].slice(0, 6)}…(${m[0].length} chars)` : "…";
    ctx.out.push({ rule: item.rule, category: "secrets", score: item.score, excerpt: kept });
  }
}

function spam(ctx: Ctx, context: SpamContext | null) {
  const { p } = ctx;
  const domains = new Set(p.urls.map(hostOf).filter(Boolean));
  const keywords = count(p.visible, L.SEO_SPAM);
  if ((p.urls.length >= 150 && domains.size >= 30) || (keywords >= 15 && p.urls.length >= 20)) add(ctx, "spam.seo_link_farm", "spam", 60);
  const raw = ctx.input.text;
  const hidden = all(raw, /<(?:div|span|p|section)\b[^>]{0,300}(?:display\s{0,5}:\s{0,5}none|visibility\s{0,5}:\s{0,5}hidden|font-size\s{0,5}:\s{0,5}0|left\s{0,5}:\s{0,5}-\d{4,6}px)[^>]{0,300}>/gi, 50)
    .some(m => count(raw.slice(m.index, m.index + 20_000), /<a\b[^>]{0,300}href=["']https?:/gi) >= 10);
  if (hidden) add(ctx, "spam.hidden_links", "spam", 40);
  if (!context) return;
  if (context.sameContent24h >= 25) add(ctx, "spam.same_content_mass", "spam", 80);
  else if (context.sameContent24h >= 8) add(ctx, "spam.same_content_repeated", "spam", 60);
  if (context.ownerShared1h >= 15) add(ctx, "spam.account_burst", "spam", 55);
  if (context.ipShared1h >= 20) add(ctx, "spam.network_burst", "spam", 55);
}

const severityOf = (score: number): Severity | null => score >= THRESHOLDS.high ? "high" : score >= THRESHOLDS.medium ? "medium" : score >= THRESHOLDS.low ? "low" : null;

/** The verdict for one artifact's reachable content. Deterministic, bounded by SCAN_LIMITS, and pure: no I/O. */
export function scanContent(input: ScanInput, context: SpamContext | null = null, timings?: Record<string, number>): Verdict {
  const limit = input.kind === "app" ? SCAN_LIMITS.appBytes : SCAN_LIMITS.docChars;
  const clipped: ScanInput = { ...input, title: input.title.slice(0, 200), text: input.text.length > limit ? input.text.slice(0, limit) : input.text };
  const timed = <T>(name: string, step: () => T): T => {
    const started = performance.now();
    try { return step(); } finally { if (timings) timings[name] = performance.now() - started; }
  };
  const ctx: Ctx = { input: clipped, p: timed("parse", () => parse(clipped)), out: [] };
  timed("phishing", () => phishing(ctx));
  timed("malware", () => malware(ctx));
  timed("scam", () => scam(ctx));
  timed("harmful_text", () => harmfulText(ctx));
  timed("secrets", () => secrets(ctx));
  timed("spam", () => spam(ctx, context));
  return verdictOf(ctx.out);
}

/** the verdict for content the scanner could not finish: admins are told, nothing is held */
export const UNSCANNABLE: Finding = { rule: "unscannable.scan_timeout", category: "unscannable", score: 60 };

/** Security: weak signals never add up to a hold; it takes one decisive rule or two strong ones that agree */
function holdEvidence(findings: Finding[]): boolean {
  return findings.some(item => item.score >= THRESHOLDS.high) || findings.filter(item => item.score >= 45).length >= 2;
}

export function verdictOf(findings: Finding[]): Verdict {
  const totals = new Map<Category, number>();
  for (const item of findings) totals.set(item.category, (totals.get(item.category) ?? 0) + item.score);
  const categories = [...totals].flatMap(([category, score]) => {
    const severity = severityOf(score);
    return severity ? [{ category, score, severity }] : [];
  }).sort((a, b) => b.score - a.score);
  const kept = findings.filter(item => categories.some(c => c.category === item.category))
    .map(item => NO_EXCERPT.has(item.category) ? { rule: item.rule, category: item.category, score: item.score } : item);
  const severity = categories[0]?.severity ?? null;
  const hold = categories.some(c => c.severity === "high" && HOLDABLE.has(c.category) && holdEvidence(findings.filter(item => item.category === c.category)));
  const action: Action | null = !severity ? null : hold ? "hold" : severity === "low" ? "digest" : "notify";
  return { severity, action, categories, findings: kept };
}
