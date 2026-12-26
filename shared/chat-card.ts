/** A chat card: the ```card block a bot writes inside a reply, one plain line per thing it shows.
 *
 *   # Weekend in Lisbon          title
 *   Hotel: €420                  a fact
 *   Packed: 3/5                  progress (also 60%)
 *   Rain: Mon 2, Tue 8, Wed 4    a small chart
 *   - [x] Book flights           a step
 *   Nights: 1 to 7, 3            a slider, when a formula uses it
 *   Cost = Nights * 140 €        a live result
 *   [Show me hotels]             a button that sends its words
 *
 * The reader is total: any text gives a card, or null for a block better shown as Markdown. A line it does not
 * know stays as text, so no word is lost. */
import { compileFormula, nameKey, reckon, type Formula, type FormulaName } from "./card-formula.ts";

export interface CardPoint { label: string; value: number; text: string }
export interface CardSlider {
  kind: "slider"; key: string; label: string; min: number; max: number; step: number; start: number; prefix: string; suffix: string;
}
/** `working`: a step another result uses (a letter, a name_like_this, or a count on the way to an amount), reckoned but not shown. */
export interface CardResult { kind: "result"; key: string; label: string; formula: Formula; prefix: string; working?: boolean }
export type CardItem =
  | { kind: "title" | "section" | "text" | "button"; text: string }
  | { kind: "fact"; label: string; value: string }
  | { kind: "progress"; label: string; value: string; ratio: number }
  | { kind: "chart"; label: string; points: CardPoint[] }
  | { kind: "step"; text: string; done: boolean }
  | { kind: "table"; rows: string[][]; head: boolean }
  /** One stop of a plan: "Day 1", "9:00" or a step's number, and what happens then. */
  | { kind: "event"; when: string; text: string }
  /** One day of a forecast; `value` is the line as written, `low` is absent when one temperature was given. */
  | { kind: "day"; label: string; value: string; text: string; low?: number; high: number; unit: string }
  | { kind: "score"; label: string; sides: [CardSide, CardSide] }
  | CardSlider
  | CardResult;
export interface CardSide { name: string; score: number }
export interface Card { items: CardItem[]; constants: ReadonlyMap<string, number>; template: CardTemplate }

/** What a card mostly is. The reader decides from the lines; a name after the fence only settles a close call. */
export type CardTemplate = "calculator" | "summary" | "compare" | "plan" | "checklist" | "chart" | "progress" | "stat" | "facts" | "choices";
const TEMPLATE_NAMES: Record<string, CardTemplate> = {
  calculator: "calculator", calc: "calculator", slider: "calculator", summary: "summary", weather: "summary", forecast: "summary", score: "summary",
  compare: "compare", comparison: "compare", versus: "compare", table: "compare", plan: "plan", timeline: "plan", schedule: "plan", itinerary: "plan", steps: "plan",
  checklist: "checklist", todo: "checklist", tasks: "checklist", list: "checklist", chart: "chart", graph: "chart", progress: "progress",
  stat: "stat", stats: "stat", metric: "stat", metrics: "stat", facts: "facts", info: "facts", details: "facts", choices: "choices", options: "choices", buttons: "choices",
};

export const CARD_LIMITS = { source: 6_000, lines: 80, buttons: 3, buttonText: 60, sliders: 4, results: 6, charts: 3, points: 31, rows: 14, steps: 14, tableRows: 12, tableColumns: 5, label: 48, title: 90 } as const;

const FENCE_NAMES = new Set(["card", "cards", "ui", "chatcard", "infocard", "uicard", "cardui", "minicard", "duskcard"]);
/** The word after the fence that marks a card still being written; the live reply adds it. */
export const CARD_OPEN = "open";
const lettersOf = (text: string) => text.toLowerCase().replace(/[^a-z]/g, "");
export const isCardFence = (lang: string): boolean => {
  if (lang.length > 24 || !/^[\W_]*\p{L}[\p{L}_:/\s-]*[\W_]*$/u.test(lang)) return false;
  const name = lettersOf(lang);
  return FENCE_NAMES.has(name) || (/^card[\W_]/i.test(lang) && Object.hasOwn(TEMPLATE_NAMES, name.slice(4)));
};

export interface CardFence { template?: CardTemplate; open: boolean; title: string }
/** Reads a fence's own words: `card`, `card plan`, `card:plan`, or a title written on the fence's line. */
export function cardFence(lang: string, info = ""): CardFence {
  const words = info.trim().split(/\s+/).filter(Boolean);
  const open = words.at(-1) === CARD_OPEN;
  if (open) words.pop();
  const named = (word: string | undefined) => (word && Object.hasOwn(TEMPLATE_NAMES, lettersOf(word)) && !word.startsWith("#") ? TEMPLATE_NAMES[lettersOf(word)] : undefined);
  const template = named(lettersOf(lang).slice(4)) ?? named(words.length === 1 || words[1]?.startsWith("#") ? words[0] : undefined);
  if (template && named(words[0])) words.shift();
  return { ...(template ? { template } : {}), open, title: words.join(" ") };
}

const CODE = /^\s*(?:\{\s*["}\n]|\[\s*[{"\]]|<(?:!|\/?[a-z][\w-]*[\s/>])|(?:import|export|const|let|var|function|class|def|return|SELECT|#include|#!)\b(?!\s*:))/;
const NUM = String.raw`(?:(?<=^|[\s(,])[-−+])?(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)(?:\.\d+)?`;
const MONEY = String.raw`[$€£¥₹₩₺₽₴₫฿₱₦]|(?:US|CA|AU|NZ|HK|S|R|C|A)\$|(?:Rs\.?|CHF|USD|EUR|GBP|INR|AED|SAR)(?=\s?\d)`;
const DATED = /\b(?:date|due|when|day|deadline|born|birthday|dob|starts?|ends?|expires?|expiry|depart\w*|arriv\w*|check[\s-]?(?:in|out)|returns?|dates|holidays?|time|kick-?off)\b/i;
/** A percentage that says a rate or a change, not how much of something is done. */
const RATE = /\b(?:change|growth|discount|interest|apr|apy|rate|inflation|tax|vat|off|tip|yield|return|margin|up|down)\b/i;
const PART_WORDS = String.raw`(?:done|completed?|full|used|spent|saved|finished|read|left|packed|paid|there|steps?|tasks?|days?|stars?|points?|pages?)`;

const toNumber = (text: string): number => Number(text.replace(/,/g, "").replace("−", "-"));

/** A line's words without Markdown marks; a link keeps its words and its address. */
export function plainWords(text: string): string {
  return text
    .replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_all, label: string, url: string) => (/^https?:|^mailto:/i.test(url) && url !== label ? `${label} (${url})` : label))
    .replace(/(\*\*|__|~~)(?=\S)(.+?)(?<=\S)\1/g, "$2").replace(/(?<![\p{L}\p{N}*])\*(?=[^\s*])([^*]+?)(?<=\S)\*(?![\p{L}\p{N}*])/gu, "$1")
    .replace(/(`+)([^`]+)\1/g, "$2").replace(/\*\*|\\(?=[*_[\]#$`])/g, "").trim();
}

interface Quantity { value: number; prefix: string; suffix: string }
const QUANTITY = new RegExp(String.raw`^(${MONEY})?\s*(${NUM})\s*([kK](?![\p{L}])|)\s*((?!\s*[/-])[\p{L}°%/²³$€£₹.'’\s-]{0,18}?)$`, "u");
function quantity(text: string): Quantity | null {
  const found = QUANTITY.exec(text.trim());
  if (!found) return null;
  return { value: toNumber(found[2]!) * (found[3] ? 1000 : 1), prefix: (found[1] ?? "").trim(), suffix: found[4]!.trim() };
}

/** Splits "Label: value" at the first colon that is not inside a time or an address. */
function pair(line: string): [string, string] | null {
  const at = /[:：](?!\/\/)(?!(?<=\d[:：])\d)/.exec(line)?.index;
  if (at === undefined || at < 1) return null;
  const label = plainWords(line.slice(0, at).replace(/^(\*\*|__)/, "").replace(/(\*\*|__)$/, ""));
  const bold = /^(\*\*|__)/.exec(line)?.[1];
  let value = line.slice(at + 1).trim();
  if (bold && !line.slice(bold.length, at).includes(bold)) value = value.replace(bold, "").trim();
  if (!label || [...label].length > CARD_LIMITS.label) return null;
  return [label, value];
}

function decimals(value: number): number {
  const text = String(value);
  return text.includes(".") && !text.includes("e") ? text.split(".")[1]!.length : 0;
}

function sliderStep(min: number, max: number, start: number, percent: boolean): number {
  const range = max - min;
  const places = Math.min(4, Math.max(decimals(min), decimals(max), decimals(start)));
  if (places) return 10 ** -places;
  if (percent && range <= 12) return 0.1;
  if (range <= 2) return 0.1;
  const rough = range / 200;
  if (rough <= 1) return 1;
  const ten = 10 ** Math.floor(Math.log10(rough));
  return ten * (rough / ten >= 5 ? 5 : rough / ten >= 2 ? 2 : 1);
}

const TO = String.raw`(?:(?<=^[01])\s+of\s+(?=[^,]*,)|\s*(?:\.{2,}|…|–|—|→)\s*|\s+(?:to|through|until|-|a|à|bis|до|से)\s+|(?<=[\d%°])-(?=[$€£¥₹]?\d))`;
const SLIDER = new RegExp(String.raw`^(?:slider:?\s*)?(?:from\s+|between\s+)?((?:${MONEY})?\s*${NUM}\s*(?:[kK](?!\p{L}))?[^\d,;(]{0,14}?)${TO}((?:${MONEY})?\s*${NUM}\s*(?:[kK](?!\p{L}))?[^\d,;(]{0,18}?)\s*(?:[,;(]\s*(.*?)\)?)?$`, "iu");

/** "0 to 90, 45". `sure` is false without the third number: then only a formula that uses it makes it a slider. */
function sliderOf(label: string, value: string): (CardSlider & { sure: boolean }) | null {
  if (value.length > 80) return null;
  const found = SLIDER.exec(plainWords(value));
  if (!found) return null;
  const low = quantity(found[1]!), high = quantity(found[2]!);
  if (!low || !high || !(high.value > low.value) || high.value > 1e12) return null;
  let rest = found[3] ?? "";
  let step: number | undefined;
  rest = rest.replace(new RegExp(String.raw`(?:steps?(?:\s+of)?|by|increments?\s+of)\s*:?\s*(?:${MONEY})?\s*(${NUM})[^\d,;]*`, "iu"), (_all, by: string) => { step = toNumber(by); return " "; });
  rest = rest.replace(/\b(?:default|start(?:s|ing)?|at|initial(?:ly)?|now|current(?:ly)?|value)\b[:=]?/giu, " ").replace(/^[\s,;=:]+|[\s,;)]+$/g, "");
  const first = rest ? quantity(rest) : null;
  if ((rest && !first) || (first && (first.value < low.value || first.value > high.value))) return null;
  const inName = /\(([^)]{1,8})\)\s*$|(%)\s*$/.exec(label);
  const named = (inName?.[1] ?? inName?.[2] ?? "").trim();
  const money = new RegExp(`^(?:${MONEY})$`, "u");
  const prefix = low.prefix || high.prefix || first?.prefix || (money.test(named) ? named : "") || (money.test(high.suffix) ? high.suffix : "");
  const suffix = money.test(high.suffix) ? "" : high.suffix || low.suffix || first?.suffix || (money.test(named) ? "" : named);
  const start = Math.min(high.value, Math.max(low.value, first?.value ?? NaN));
  const usable = step && step > 0 && step <= (high.value - low.value) ? step : sliderStep(low.value, high.value, first?.value ?? low.value, suffix.startsWith("%"));
  const middle = low.value + Math.round((high.value - low.value) / 2 / usable) * usable;
  return {
    kind: "slider", key: nameKey(label), label: label.replace(/\s*\([^)]{1,8}\)\s*$/, "") || label, min: low.value, max: high.value, step: usable,
    start: Number.isNaN(start) ? middle : start, prefix, suffix, sure: first !== null,
  };
}

/** A slider no result uses would move nothing, so it shows where it stands: "14/20", or "$200 ($50 – $1,000)". */
function standing(slider: CardSlider, asFact = false): CardItem {
  const now = sliderText(slider, slider.start);
  const ends = /^\p{L}/u.test(slider.suffix) ? { ...slider, suffix: "" } : slider;
  const low = sliderText(ends, slider.min), high = sliderText(ends, slider.max);
  return !asFact && slider.min <= 1 && slider.min >= 0 && !slider.prefix && !slider.suffix.startsWith("°") && (slider.suffix !== "%" || slider.max === 100)
    ? { kind: "progress", label: slider.label, value: slider.suffix === "%" ? now : `${formatQuantity(slider.start, "", "")}/${high}`, ratio: slider.start / slider.max }
    : { kind: "fact", label: slider.label, value: `${now} (${low} – ${high})` };
}

const BEFORE = new RegExp(String.raw`^(.{0,24}?[^\d\s.,+$€£¥₹-])?\s*[:=]?\s*((?:${MONEY})?\s*${NUM}\s*[kK]?\s*[\p{L}°%/$€£₹]{0,8})$`, "u");
function chartOf(label: string, value: string): CardPoint[] | null {
  const words = plainWords(value);
  const whole = words.split(/[;|]/.test(words) ? /[;|]/ : /,\s/.test(words) ? /,\s+/ : ",").map((part) => part.trim());
  while (whole.length && !whole.at(-1)) whole.pop();
  if (whole.length < 3 || whole.length > CARD_LIMITS.points) return null;
  const points: CardPoint[] = [];
  for (const part of whole) {
    const found = BEFORE.exec(part) ?? new RegExp(String.raw`^(.{1,24}?)\s*[\s:=]\s*((?:${MONEY})?\s*${NUM}\s*[\p{L}°%/$€£₹]{0,8})$`, "u").exec(part);
    const read = found ? quantity(found[2]!) : null;
    if (!found || !read) return null;
    points.push({ label: (found[1] ?? "").trim(), value: read.value, text: found[2]!.trim() });
  }
  const labelled = points.filter((point) => point.label).length;
  if (labelled && labelled !== points.length) return null;
  const unit = (point: CardPoint) => quantity(point.text)!.suffix;
  // "2 eggs, 100 g flour, 1 lemon" and "Jan 5, Feb 9, Mar 12" are lists, not measurements
  if (points.some((point) => unit(point) !== unit(points[0]!)) || DATED.test(label)) return null;
  return points;
}

const WHOLE_PERCENT = new RegExp(String.raw`^(\d+(?:\.\d+)?)\s*%\s*(?:\(.*\)|(?:${PART_WORDS}|of)\b.*)?$`, "iu");
const PART_OF = new RegExp(String.raw`^(${MONEY})?\s*(${NUM})\s*([\p{L}%]{0,6})\s*(\/|\bof\b|\bout of\b)\s*(${MONEY})?\s*(${NUM})\s*(.*)$`, "iu");
const SHARE_AFTER = /^[^()]*\d[^()]*\((\d+(?:\.\d+)?)\s*%\)$|^[^\d%]+[,(]\s*(\d+(?:\.\d+)?)\s*%\)?$/;
function ratioOf(label: string, value: string): number | null {
  const text = plainWords(value);
  const inLabel = /\((\d+(?:\.\d+)?)\s*%\)$/.exec(label);
  if (inLabel && /\d/.test(text) && Number(inLabel[1]) <= 100) return Number(inLabel[1]) / 100;
  const percent = WHOLE_PERCENT.exec(text) ?? SHARE_AFTER.exec(text);
  if (percent) {
    const share = Number(percent[1] ?? percent[2]);
    return share <= 100 && !RATE.test(label) ? share / 100 : null;
  }
  const part = PART_OF.exec(text);
  if (!part) return null;
  const done = toNumber(part[2]!), all = toNumber(part[6]!), tail = part[7]!.trim();
  if (!(all > 0) || done < 0 || done > all) return null;
  if (part[4] === "/" && (DATED.test(label) || (tail && !new RegExp(String.raw`^(?:\(.*\)|,.*|${PART_WORDS}(?:\s*[,(].*)?|${part[3] || "%"})$`, "iu").test(tail)))) return null;
  return done / all;
}

const cells = (line: string): string[] => line.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/).map((cell) => cell.replace(/\\\|/g, "|").trim());
const RULE_ROW = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/;

/** Reads rows from `at`; null when the lines there are not a table. */
function tableAt(lines: readonly string[], at: number): { rows: string[][]; head: boolean; next: number } | null {
  if (!lines[at]!.includes("|")) return null;
  let end = at;
  while (end < lines.length && lines[end]!.includes("|")) end++;
  const block = lines.slice(at, end);
  const head = RULE_ROW.test(block[1] ?? "");
  const rows = block.filter((line) => !RULE_ROW.test(line)).map(cells);
  const width = Math.max(...rows.map((row) => row.length));
  if (rows.length < 2 || width < 2 || width > CARD_LIMITS.tableColumns || rows.length > CARD_LIMITS.tableRows + 1) return null;
  if (!head && rows.some((row) => row.length !== width)) return null;
  return { rows: rows.map((row) => [...row, ...Array<string>(width - row.length).fill("")]), head, next: end };
}

const BULLET = /^(?:[-*+•▪◦‣·]|\d{1,3}[.)])\s+/;
const BOX = /^(?:(?:[-*+•]|\d{1,3}[.)])\s*)?\[\s?([ xX✓✔vV]?)\s?\]\s+(\S.*)$/;
const TICK = /^(?:[-*+•]\s*)?(✅|☑️?|✔️?|✓|🗹|☐|⬜️?|◻️?|🔲)\s*(\S.*)$/u;
const BUTTONS = /^(?:\[[^\][\n]+\](?:\([^()\n]*\))?[\s,|/·•]*)+$/;

function buttonsOf(line: string): string[] | null {
  const bare = line.replace(BULLET, "").replace(/^(?:buttons?|actions?|options?)\s*:\s*(?=\[)/i, "");
  if (!BUTTONS.test(bare)) return null;
  const found: string[] = [];
  for (const [, text, target] of bare.matchAll(/\[([^\][\n]+)\](?:\(([^()\n]*)\))?/g)) {
    if (target !== undefined && /^\s*(?:[a-z][a-z\d+.-]*:|\/|www\.)/i.test(target)) return null;
    const words = plainWords(text!.replace(/^\s*button\s*:\s*/i, ""));
    if (!words || !/[\p{L}\p{N}]/u.test(words) || /^[xX]$/.test(words) || [...words].length > CARD_LIMITS.buttonText) return null;
    found.push(words);
  }
  return found.length ? found : null;
}

/** "Name = arithmetic", or "Name: arithmetic" when the card has names to reckon with. */
function equation(line: string): { label: string; source: string; loose: boolean } | null {
  const bare = line.replace(BULLET, "");
  const found = /^(?:\*\*)?([^=≈≅:<>!]{1,60}?)(?:\*\*)?\s*:?\s*(?<![<>!=])[=≈≅](?![=>])\s*(\S.*)$/.exec(bare);
  if (found) return { label: plainWords(found[1]!), source: found[2]!.replace(/\*\*$/, ""), loose: false };
  const split = pair(bare);
  return split && /[-+*/^×÷(]/.test(split[1]) ? { label: split[0], source: split[1], loose: true } : null;
}

/** "a * b = 40.8 m" keeps the arithmetic; the worked-out number after it only lends its unit. */
function compileEquation(source: string, names: ReadonlyMap<string, FormulaName>): Formula | null {
  const whole = compileFormula(source, names);
  const parts = whole ? [] : source.split(/\s*[=≈≅]\s*/);
  const worked = parts.length === 2 ? quantity(plainWords(parts[1]!)) : null;
  const formula = worked && compileFormula(parts[0]!, names);
  return formula ? { ...formula, unit: formula.unit || worked.suffix, currency: formula.currency || worked.prefix } : whole;
}

const TICK_LABEL = /^(?:.{1,4}|(?:19|20)\d\d|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:day|week|month|year|round|q)\s?\d{1,3})$/iu;
const WHEN = /^(?:(?:day|week|month|step|phase|stage|part|hour|minute|year)\s?\d{1,3}(?:\s?[-–]\s?\d{1,3})?|\d{1,2}(?:[:.]\d\d)?\s?(?:[ap]\.?m\.?)?(?:\s?[-–]\s?\d{1,2}(?:[:.]\d\d)?\s?(?:[ap]\.?m\.?)?)?|(?:early |late |mid-?)?(?:morning|afternoon|evening|night|noon|midday|lunch|dinner|breakfast)|today|tomorrow|tonight|now|next|then|later|(?:mon|tues|wednes|thurs|fri|satur|sun)day|mon|tue|wed|thu|fri|sat|sun|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2})(?:\s?\(.{1,20}\))?$/i;
const WARMTH = /([-−]?\d{1,3}(?:\.\d)?)\s*°\s?([CF]?)/g;
const SCORE = /^(\p{L}[^\d:]{0,28}?)\s+(\d{1,3})\s*[-–:]\s*(\d{1,3})\s+(\p{L}[^\d:]{0,28})$/u;
const COUNTED = /^(?:days?|weeks?|months?|years?|hours?|hrs?|min(?:ute)?s?|people|persons?|times|am|pm|km|miles?|percent|steps?|nights?|guests?|items?)\b/i;

function scoreOf(text: string, label = ""): CardItem | null {
  const found = SCORE.exec(plainWords(text));
  if (!found || COUNTED.test(found[4]!)) return null;
  return { kind: "score", label, sides: [{ name: found[1]!.trim(), score: Number(found[2]) }, { name: found[4]!.trim(), score: Number(found[3]) }] };
}

function dayOf(item: CardItem): CardItem | null {
  if (item.kind !== "fact" || !(TICK_LABEL.test(item.label) || WHEN.test(item.label))) return null;
  const value = plainWords(item.value), marks = [...value.matchAll(WARMTH)];
  if (!marks.length || marks.length > 2) return null;
  const degrees = marks.map((mark) => toNumber(mark[1]!));
  const text = value.replace(WARMTH, " ").replace(/\b(?:to|high|low|and|of)\b/gi, " ").replace(/^[\s,;/|–-]+|[\s,;/|–-]+$/g, "").replace(/\s+/g, " ");
  return { kind: "day", label: item.label, value: item.value, text: /^[\s,;/|–:-]*$/.test(text) ? "" : text, ...(degrees.length > 1 ? { low: Math.min(...degrees) } : {}), high: Math.max(...degrees), unit: `°${marks.find((mark) => mark[2])?.[2] ?? ""}` };
}

function eventOf(item: CardItem): CardItem | null {
  return item.kind === "fact" && WHEN.test(item.label) && /\p{L}{2}/u.test(item.value) ? { kind: "event", when: item.label, text: item.value } : null;
}

/** Lines that only mean something together: a week of numbers is a chart, a week of weather a forecast, times and what
 * happens then a plan, "48MP vs 50MP" down a column a comparison. */
function gather(items: CardItem[], asked?: CardTemplate): CardItem[] {
  const out: CardItem[] = [];
  const title = items.find((item) => item.kind === "title");
  const parts = items.filter((item) => item.kind === "progress"), numbers = items.filter((item) => item.kind === "fact" && isFigure(item.value));
  // "Returns: 3.1%" among other plain numbers is one more of them, not how far something is
  if (parts.length === 1 && numbers.length >= 2 && /^[\d.]+\s*%$/.test(parts[0]!.value)) items = items.map((item) => (item.kind === "progress" ? { kind: "fact", label: item.label, value: item.value } : item));
  /** The run from `index` that `read` accepts, if it is long enough. */
  const run = <T>(index: number, least: number, read: (item: CardItem) => T | null): T[] | null => {
    const found: T[] = [];
    for (let at = index; at < items.length; at++) {
      const one = read(items[at]!);
      if (one === null) break;
      found.push(one);
    }
    return found.length >= least ? found : null;
  };
  for (let index = 0; index < items.length; index++) {
    const item = items[index]!;
    const score = item.kind === "title" || item.kind === "text" ? scoreOf(item.text) : item.kind === "fact" ? scoreOf(item.value, item.label) : null;
    if (score) { out.push(score); continue; }
    if (item.kind === "text") {
      const steps = item.text.split("\n").map((line) => /^(\d{1,3})[.)]\s+(\S.*)$/.exec(line));
      if (steps.length >= 2 && steps.every(Boolean)) { out.push(...steps.map((step): CardItem => ({ kind: "event", when: step![1]!, text: step![2]! }))); continue; }
    }
    let unit: string | undefined;
    const points = run(index, 4, (one): CardPoint | null => {
      const read = one.kind === "fact" && TICK_LABEL.test(one.label) ? quantity(plainWords(one.value)) : null;
      if (one.kind !== "fact" || !read || (unit ??= read.prefix + read.suffix) !== read.prefix + read.suffix) return null;
      return { label: one.label, value: read.value, text: plainWords(one.value) };
    });
    if (points && points.length <= CARD_LIMITS.points) { out.push({ kind: "chart", label: "", points }); index += points.length - 1; continue; }
    const days = run(index, 3, dayOf);
    if (days) { out.push(...days); index += days.length - 1; continue; }
    const events = run(index, 2, (one): CardItem | null => eventOf(one) ?? (asked === "plan" && one.kind === "fact" ? { kind: "event", when: one.label, text: one.value } : null));
    if (events) { out.push(...events); index += events.length - 1; continue; }
    const sides = run(index, 2, (one) => {
      const parts = one.kind === "fact" ? one.value.split(/\s+(?:vs\.?|versus)\s+|\s+\|\s+/i) : [];
      return one.kind === "fact" && parts.length === 2 ? [one.label, ...parts] : null;
    });
    if (sides) {
      const heads = title?.kind === "title" ? title.text.split(/\s+(?:vs\.?|versus)\s+/i) : [];
      out.push({ kind: "table", rows: [...(heads.length === 2 ? [["", ...heads]] : []), ...sides], head: heads.length === 2 });
      index += sides.length - 1;
      continue;
    }
    out.push(item);
  }
  return out;
}

const FIGURE = /^[^\p{L}\d]{0,3}\d[\d.,:/]*\s*[^\s\d]{0,8}(?:\/[\p{L}]{1,6})?$/u;
/** A value short enough to be set large: "8,442", "$59.00", "12 km/h". */
export const isFigure = (value: string): boolean => { const plain = plainWords(value); return plain.length <= 14 && FIGURE.test(plain); };

function templateOf(items: readonly CardItem[], asked?: CardTemplate): CardTemplate {
  const has = (...kinds: CardItem["kind"][]) => items.some((item) => kinds.includes(item.kind));
  if (has("slider", "result")) return "calculator";
  if (has("day", "score")) return "summary";
  const facts = items.filter((item): item is Extract<CardItem, { kind: "fact" }> => item.kind === "fact");
  const counts: [CardTemplate, number][] = [
    ["compare", items.reduce((sum, item) => sum + (item.kind === "table" ? item.rows.length : 0), 0)],
    ["plan", items.filter((item) => item.kind === "event").length],
    ["checklist", items.filter((item) => item.kind === "step").length],
    ["chart", items.some((item) => item.kind === "chart") ? 6 : 0],
    ["progress", items.filter((item) => item.kind === "progress").length],
  ];
  // one step or one time beside other things is an aside
  const [most, size] = counts.filter(([name, count]) => count >= (name === "chart" || name === "progress" ? 1 : 2)).reduce((best, one) => (one[1] > best[1] ? one : best), ["choices", 0]);
  if (size >= Math.max(1, facts.length)) return most;
  if (facts.length) return asked === "stat" ? "stat" : asked === "facts" || facts.length > 4 || !facts.every((fact) => isFigure(fact.value)) ? "facts" : "stat";
  return size ? most : items.some((item) => item.kind === "step") ? "checklist" : "choices";
}

const DEGREES = /\b(?:angle|deg(?:rees?)?|theta|tilt|slope|pitch|bearing|latitude)\b|[θ°]|winkel|ángulo|angolo|угол/i;

export interface ReadOptions { open?: boolean; template?: CardTemplate }

export function parseCard(source: string, { open = false, template: asked }: ReadOptions = {}): Card | null {
  if (source.length > CARD_LIMITS.source || CODE.test(source)) return null;
  const lines = source.replace(/\r\n?/g, "\n").split("\n").map((line) => line.replace(/^\s*>\s?/, "").trim());
  if (lines.filter(Boolean).length > CARD_LIMITS.lines) return null;

  type Draft = CardItem | { kind: "equation"; line: string; label: string; source: string; loose: boolean };
  const drafts: Draft[] = [];
  const asText = (text: string, gap = false) => {
    const last = drafts.at(-1);
    if (last?.kind === "text") last.text += `${gap ? "\n\n" : "\n"}${text}`;
    else drafts.push({ kind: "text", text });
  };
  const count = (kind: Draft["kind"]) => drafts.filter((draft) => draft.kind === kind).length;
  const unsure = new Map<Draft, CardItem>();
  const first = lines.findIndex(Boolean);
  const said = /^(?:template|layout|type|card)\s*:\s*([a-z]+)$/i.exec(lines[first] ?? "")?.[1]?.toLowerCase();
  if (said && Object.hasOwn(TEMPLATE_NAMES, said)) { asked ??= TEMPLATE_NAMES[said]; lines[first] = ""; }
  let blank = false;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    const gap = blank;
    blank = !line;
    if (!line || /^(?:[-*_=]\s*){3,}$/.test(line) || /^(`{3,}|~{3,})$/.test(line)) continue;

    const table = tableAt(lines, index);
    if (table) {
      if (table.rows[0]!.length === 2 && !table.head && table.rows.every((row) => row[0] && row[1])) for (const [label, value] of table.rows) drafts.push({ kind: "fact", label: plainWords(label!), value: value! });
      else drafts.push({ kind: "table", rows: table.rows, head: table.head });
      index = table.next - 1;
      continue;
    }

    if (asked === "checklist" && /^[-*+•]\s+(?!\[)/.test(line) && count("step") < CARD_LIMITS.steps) { drafts.push({ kind: "step", text: line.replace(BULLET, ""), done: false }); continue; }

    const heading = /^#{1,6}\s*(?=[^\s#\d])(.+?)\s*#*$/.exec(line) ?? /^#{1,6}\s+(.+?)\s*#*$/.exec(line) ?? /^(?:\*\*|__)([^*_]+?):?(?:\*\*|__):?$/.exec(line) ?? /^title\s*[:=]\s*(.+)$/i.exec(line);
    if (heading) {
      const text = plainWords(heading[1]!);
      if (text && [...text].length <= CARD_LIMITS.title) { drafts.push({ kind: drafts.length ? "section" : "title", text }); continue; }
    }

    const box = BOX.exec(line), tick = box ? null : TICK.exec(line);
    if (box || tick) {
      const text = (box ?? tick)![2]!;
      if (count("step") < CARD_LIMITS.steps) drafts.push({ kind: "step", text, done: box ? Boolean(box[1]!.trim()) : /[✅☑✔✓🗹]/u.test(tick![1]!) });
      else asText(line, gap);
      continue;
    }

    const buttons = buttonsOf(line);
    if (buttons) {
      for (const text of buttons) {
        if (count("button") < CARD_LIMITS.buttons) drafts.push({ kind: "button", text });
        else asText(text, gap);
      }
      continue;
    }

    const numbered = /^\d{1,3}[.)]\s/.test(line);
    const bare = numbered ? line : line.replace(BULLET, "");
    const sum = numbered ? null : equation(line);
    if (sum && !sum.loose) { drafts.push({ kind: "equation", line, ...sum }); continue; }
    const split = numbered ? null : pair(bare);
    if (split && !split[1]) { drafts.push({ kind: "section", text: split[0] }); continue; }
    if (split) {
      const [label, value] = split;
      const slider = count("slider") < CARD_LIMITS.sliders ? sliderOf(label, value) : null;
      if (slider) {
        const { sure, ...made } = slider;
        if (!open || !sure) unsure.set(made, sure ? standing(made) : { kind: "fact", label, value });
        drafts.push(made);
        continue;
      }
      if (sum?.loose && count("slider") && !quantity(plainWords(split[1]))) { drafts.push({ kind: "equation", line, ...sum }); continue; }
      const points = count("chart") < CARD_LIMITS.charts ? chartOf(label, value) : null;
      if (points) { drafts.push({ kind: "chart", label, points }); continue; }
      if (count("fact") + count("progress") >= CARD_LIMITS.rows) { asText(line, gap); continue; }
      const ratio = ratioOf(label, value);
      const share = ratio !== null && /^(.*\S)\s*(\(\d+(?:\.\d+)?\s*%\))$/.exec(label);
      if (ratio === null) drafts.push({ kind: "fact", label, value });
      else drafts.push({ kind: "progress", label: share ? share[1]! : label, value: share ? `${plainWords(value)} ${share[2]}` : plainWords(value), ratio });
      continue;
    }
    if (!drafts.length && !numbered && bare === line && [...line].length <= 60 && !/[.!?,;]$/.test(line) && lines.slice(index + 1).some(Boolean)) drafts.push({ kind: "title", text: plainWords(line) || line });
    else asText(line, gap);
  }

  const names = new Map<string, FormulaName>();
  const constants = new Map<string, number>();
  let sign = "";
  for (const draft of drafts) {
    if (draft.kind === "slider") {
      names.set(draft.key, { label: draft.label, percent: draft.suffix.startsWith("%"), money: Boolean(draft.prefix), degrees: DEGREES.test(`${draft.label} ${draft.suffix}`) });
      sign ||= draft.prefix;
    } else if (draft.kind === "fact" || draft.kind === "progress" || draft.kind === "equation") {
      const read = quantity(plainWords(draft.kind === "equation" ? draft.source : draft.value));
      const key = nameKey(draft.label);
      if (draft.kind === "equation" && drafts.some((other) => other !== draft && other.kind === "equation" && nameKey(other.label) === key)) continue;
      if (!read || names.has(key) || names.size > 40 || !/\p{L}/u.test(key)) continue;
      names.set(key, { label: draft.label, percent: read.suffix.startsWith("%"), money: Boolean(read.prefix), degrees: DEGREES.test(`${draft.label} ${read.suffix}`) });
      constants.set(key, read.value);
      sign ||= read.prefix;
    }
  }

  // a result may use one written below it, so go round until nothing new compiles
  const results = new Map<Draft, CardResult>();
  for (let pass = 0; pass < CARD_LIMITS.results; pass++) {
    const before = results.size;
    for (const draft of drafts) {
      if (draft.kind !== "equation" || results.has(draft) || results.size >= CARD_LIMITS.results) continue;
      const formula = compileEquation(draft.source, names);
      if (!formula || (draft.loose && !formula.uses.size) || (!formula.uses.size && !/\d\s*[-+*/^×÷]|\(/.test(draft.source))) continue;
      const key = nameKey(draft.label);
      if (names.has(key) || !draft.label) continue;
      const inName = /\(([^)]{2,8}|[%°$€£₹mgshLWVANJ])\)\s*$/.exec(draft.label)?.[1] ?? "";
      const money = new RegExp(`^(?:${MONEY})$`, "u").test(inName);
      const made: Formula = { ...formula, unit: formula.unit || (money ? "" : inName) };
      results.set(draft, { kind: "result", key, label: inName ? draft.label.replace(/\s*\([^)]*\)\s*$/, "") : draft.label, formula: made, prefix: formula.currency || (money ? inName : formula.money && !made.unit ? sign || "$" : "") });
      names.set(key, { label: draft.label, percent: made.unit === "%", money: formula.money });
    }
    if (results.size === before) break;
  }

  const moving = new Set([...drafts.flatMap((draft) => (draft.kind === "slider" ? [draft.key] : [])), ...[...results.values()].map((result) => result.key)]);
  const used = new Set([...results.values()].flatMap((result) => [...result.formula.uses]));
  // with a sum nobody could reckon, a slider was one of its numbers, not how far something is
  const lost = drafts.some((draft) => draft.kind === "equation" && !results.has(draft));
  const items: CardItem[] = [];
  for (const draft of drafts) {
    // a live answer needs no key that asks for it
    if (draft.kind === "button" && results.size && /^(?:re-?)?(?:(?:calculate|compute)\b.{0,30}|(?:update|submit|reset)(?:\s+(?:it|now|again|my \w+))?)$/i.test(draft.text)) continue;
    if (draft.kind === "equation") {
      const result = results.get(draft);
      const written = result ? null : pair(draft.line.replace(BULLET, "")) ?? (/^[^-+*/^()=]+$/.test(draft.source) ? [draft.label, draft.source] as const : null);
      if (!result && moving.has(nameKey(draft.label)) && quantity(plainWords(draft.source))) continue; // a still copy of a number that moves
      if (result) items.push(used.has(result.key) && ([...result.label].length <= 2 || result.label.includes("_") || (!result.formula.money && !result.formula.unit && [...results.values()].some((other) => other.formula.money))) ? { ...result, working: true } : result);
      else if (written?.[0] && written[1]) items.push({ kind: "fact", label: written[0], value: written[1] });
      else {
        const last = items.at(-1);
        if (last?.kind === "text") last.text += `\n${draft.line}`;
        else items.push({ kind: "text", text: draft.line });
      }
    } else if (draft.kind === "slider" && unsure.has(draft) && !used.has(draft.key)) { const still = unsure.get(draft)!; items.push(lost && still.kind === "progress" ? standing(draft, true) : still); }
    else items.push(draft);
  }
  const shown = gather(items, asked);
  // a card still being written may have only its title yet
  return shown.some((item) => item.kind !== "text" && (open || (item.kind !== "title" && item.kind !== "section"))) ? { items: shown, constants, template: templateOf(shown, asked) } : null;
}

/** Every live result for these slider positions. */
export function cardValues(card: Card, at: ReadonlyMap<string, number>): Map<string, number> {
  const values = new Map(card.constants);
  for (const item of card.items) if (item.kind === "slider") values.set(item.key, at.get(item.key) ?? item.start);
  const waiting = card.items.filter((item): item is CardResult => item.kind === "result");
  for (let pass = 0; waiting.length && pass < CARD_LIMITS.results; pass++) {
    for (let index = 0; index < waiting.length; index++) {
      const { key, formula } = waiting[index]!;
      if ([...formula.uses].some((name) => !values.has(name))) continue;
      values.set(key, reckon(formula.sum, values));
      waiting.splice(index--, 1);
    }
  }
  return values;
}

/** A number as a card shows it. `places` fixes the decimals; without it a reckoned number keeps three figures ("40.8 m",
 * "386 km") and money its cents, since more would claim a precision nobody gave. */
export function formatQuantity(value: number, prefix: string, unit: string, places?: number): string {
  if (!Number.isFinite(value)) return "–";
  const size = Math.abs(value);
  if (size >= 1e15) return `${prefix}${value.toExponential(2)}${unit && ` ${unit}`}`;
  const whole = Math.abs(value - Math.round(value)) < 1e-9;
  const digits = places ?? (whole ? 0 : prefix ? (size >= 10_000 ? 0 : 2) : size >= 100 ? 0 : size >= 10 ? 1 : size >= 1 ? 2 : 3);
  // 53.475 is a hair under itself in binary; money still rounds up
  const number = (size * (1 + 1e-12)).toLocaleString("en-US", { minimumFractionDigits: places ?? (prefix && digits ? 2 : 0), maximumFractionDigits: digits });
  return `${value < 0 && Number(number.replace(/,/g, "")) ? "-" : ""}${prefix}${/\p{L}$/u.test(prefix) ? " " : ""}${number}${unit ? (/^[%°]/.test(unit) ? unit : ` ${unit}`) : ""}`;
}
/** A slider's own number is what the person set, so it is shown whole, never rounded further than its step. */
export function sliderText(slider: CardSlider, value: number): string {
  const own = decimals(Number(value.toFixed(6)));
  return formatQuantity(value, slider.prefix, slider.suffix, own && slider.prefix ? 2 : own);
}

/** One card as plain lines, for everywhere it is read rather than drawn. */
export function cardLines(card: Card, { buttons = true }: { buttons?: boolean } = {}): string[] {
  const values = cardValues(card, new Map());
  const lines: string[] = [];
  for (const item of card.items) {
    if (item.kind === "title") lines.push(`**${item.text}**`);
    else if (item.kind === "section") lines.push(`${item.text}:`);
    else if (item.kind === "text") lines.push(item.text);
    else if (item.kind === "fact" || item.kind === "progress") lines.push(`${item.label}: ${item.value}`);
    else if (item.kind === "chart") lines.push(`${item.label && `${item.label}: `}${item.points.map((point) => `${point.label} ${point.text}`.trim()).join(", ")}`);
    else if (item.kind === "event") lines.push(`${item.when}${/^\d+$/.test(item.when) ? "." : ":"} ${item.text}`);
    else if (item.kind === "day") lines.push(`${item.label}: ${item.value}`);
    else if (item.kind === "score") lines.push(`${item.label && `${item.label}: `}${item.sides[0].name} ${item.sides[0].score} – ${item.sides[1].score} ${item.sides[1].name}`);
    else if (item.kind === "step") lines.push(`${item.done ? "☑" : "☐"} ${item.text}`);
    else if (item.kind === "slider") lines.push(`${item.label}: ${sliderText(item, item.start)}`);
    else if (item.kind === "result" && item.working) continue;
    else if (item.kind === "result") lines.push(`${item.label}: ${formatQuantity(values.get(item.key) ?? NaN, item.prefix, item.formula.unit)}`);
    else if (item.kind === "table") for (const [index, row] of item.rows.entries()) lines.push(index || !item.head ? row.filter(Boolean).join(", ") : row.filter(Boolean).join(" / "));
    else if (buttons) lines.push(`→ ${item.text}`);
  }
  return lines;
}

const OPENING = /^ {0,3}(`{3,}|~{3,})[ \t]{0,8}([^\s`]*)(.*)$/;
/** A card's `text` is the block written out whole: its fences, with a title or keys written outside them moved in. */
export interface CardBlock { kind: "card" | "markdown"; text: string; body?: string; template?: CardTemplate; open?: boolean }

/** Cuts a reply at its card blocks. */
export function cardBlocks(markdown: string): CardBlock[] {
  if (!markdown.includes("```") && !markdown.includes("~~~")) return [{ kind: "markdown", text: markdown }];
  const lines = markdown.split("\n");
  const blocks: CardBlock[] = [];
  let prose: string[] = [];
  const flush = () => { if (prose.some((line) => line.trim())) blocks.push({ kind: "markdown", text: prose.join("\n") }); prose = []; };
  for (let index = 0; index < lines.length; index++) {
    const opened = OPENING.exec(lines[index]!.replace(/\r$/, ""));
    if (!opened) { prose.push(lines[index]!); continue; }
    const mark = opened[1]!;
    const closes = (line: string) => { const bare = line.trim(); return bare.length >= mark.length && bare === mark[0]!.repeat(bare.length); };
    let end = index + 1;
    while (end < lines.length && !closes(lines[end]!)) end++;
    if (isCardFence(opened[2]!)) {
      flush();
      let after = end + 1;
      while (after < lines.length && !lines[after]!.trim()) after++;
      const keys = end < lines.length && after < lines.length && buttonsOf(lines[after]!.trim()) ? lines[after]!.trim() : "";
      const { title, open, template } = cardFence(opened[2]!, opened[3]);
      const own = lines.slice(index + 1, end);
      // a word on the fence's line that is no template is the title, unless the card has one of its own
      const named = title && !own.some((line) => /^\s*(?:#|title\s*:)/i.test(line)) ? [title.startsWith("#") ? title : `# ${title}`] : [];
      const body = [...named, ...own, ...(keys ? [keys] : [])].join("\n");
      blocks.push({ kind: "card", text: `${mark}card${template ? ` ${template}` : ""}${open ? ` ${CARD_OPEN}` : ""}\n${body}\n${mark}`, body, open, ...(template ? { template } : {}) });
      if (keys) end = after;
    } else prose.push(...lines.slice(index, end + 1));
    index = end;
  }
  flush();
  // keys a model leaves as the reply's own last line stay there, as keys
  const last = blocks.at(-1);
  const end = last?.kind === "markdown" && blocks.length > 1 ? /^([\s\S]*\n)?[ \t]*(\[[^\n]+\])\s*$/.exec(last.text) : null;
  if (end && buttonsOf(end[2]!)) {
    if (end[1]?.trim()) last!.text = end[1];
    else blocks.pop();
    blocks.push({ kind: "card", text: `\`\`\`card\n${end[2]}\n\`\`\``, body: end[2] });
  }
  return blocks;
}

/** A message's `written`: the reply as its bot wrote it, when that holds a card. `text` is then the same reply in plain
 * lines, for every client that cannot draw one. Made as the message leaves the server, never stored. */
export type WrittenReply = string;
export const hasCard = (markdown: string): boolean => cardBlocks(markdown).some((block) => block.kind === "card");

/** The reply with each card written out as ordinary Markdown lines, for a messenger, a notification, a copy or a voice. */
export function cardsAsText(markdown: string, options?: { buttons?: boolean }): string {
  const blocks = cardBlocks(markdown);
  if (!blocks.some((block) => block.kind === "card")) return markdown;
  return blocks.map((block) => {
    if (block.kind === "markdown") return block.text.replace(/^\n+|\n+$/g, "");
    const card = parseCard(block.body!, block);
    return card ? cardLines(card, options).join("\n") : CODE.test(block.body!) ? block.text : block.body!.trim();
  }).filter(Boolean).join("\n\n");
}

/** One card as plain data: what docs/chat-cards.md describes and every other app draws. */
export function cardData(card: Card) {
  const start = cardValues(card, new Map());
  return {
    template: card.template,
    items: card.items.map((item) => {
      if (item.kind === "slider") return { ...item, shown: sliderText(item, item.start) };
      if (item.kind !== "result") return item;
      const { formula, prefix, ...rest } = item;
      return { ...rest, sum: formula.sum, prefix, unit: formula.unit, shown: formatQuantity(start.get(item.key) ?? NaN, prefix, formula.unit) };
    }),
    constants: Object.fromEntries(card.constants),
  };
}

/** What a block that is not a card shows as: its own words in Markdown, or code when that is what it holds. */
export const cardFallback = (source: string): { code: boolean } => ({ code: CODE.test(source) });
