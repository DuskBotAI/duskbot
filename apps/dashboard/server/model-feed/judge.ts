// what the official lists say about each engine's models: certain ones are added to the file, unclear ones go to the owner
import { prettyModelLabel, type CuratedEngine, type CuratedModel } from "../../../../server/model-catalog/dusk-models.ts";
import type { DevModel, DevProvider, PageId, Sources } from "./sources.ts";

const DAY = 86_400_000;
/** a model of a line the file does not have, or older than the newest of its line, counts as new for this long */
export const NEW_MS = 60 * DAY;
/** more new models of one engine than this at once is a source gone wrong, not a launch day */
export const MAX_NEW = 8;

export interface Version { line: string; version: number[] }
interface EngineRule {
  provider: DevProvider | readonly DevProvider[];
  /** every one of them has to name the model */
  pages: readonly PageId[];
  family(id: string): Version | null;
  /** ids that look like this vendor's chat models, known family or not */
  looksLike: RegExp;
  /** false: the engine decides by itself what it offers, the file only names it */
  add: boolean;
  /** false: the context limit is not carried over, this engine sets its own */
  context: boolean;
  /** the page is a table of this engine's own ids */
  table?: true;
}

const numbers = (...parts: Array<string | undefined>) => parts.filter(part => part !== undefined).flatMap(part => part!.split(/[.-]/)).map(Number);
const claude = (id: string): Version | null => {
  const found = /^claude-(opus|sonnet|haiku|fable)-(\d{1,2})(?:[-.](\d{1,2}))?$/.exec(id);
  return found && { line: `claude-${found[1]}`, version: numbers(found[2], found[3]) };
};
const gpt = (id: string): Version | null => {
  const found = /^gpt-(\d{1,2}(?:\.\d{1,2})?)(?:-(astra|sol|terra|luna|mini))?$/.exec(id);
  return found && { line: `gpt-${found[2] ?? "main"}`, version: numbers(found[1]) };
};
const grok = (id: string): Version | null => {
  const found = /^grok-(\d{1,2}(?:\.\d{1,2})?)(?:-(fast|mini))?$/.exec(id);
  return found && { line: `grok-${found[2] ?? "main"}`, version: numbers(found[1]) };
};
const gemini = (id: string): Version | null => {
  const found = /^gemini-(?:(\d{1,2}(?:\.\d{1,2})?)-)?(flash-lite|flash|pro|argon|carbon|neon|hydrogen|helium)$/.exec(id);
  return found && (found[1] || !/^(?:flash|pro)/.test(found[2]!)) ? { line: `gemini-${found[2]}`, version: numbers(found[1] ?? "0") } : null;
};
const minimax = (id: string): Version | null => {
  const found = /^MiniMax-M(\d{1,2}(?:\.\d{1,2})?)(?:-(Flash|Highspeed))?$/.exec(id);
  return found && { line: `minimax-${found[2] ?? "main"}`, version: numbers(found[1]) };
};

export const ENGINES: Readonly<Record<string, EngineRule>> = {
  claude: { provider: "anthropic", pages: ["claude-api", "claude-code"], family: claude, looksLike: /^claude-/, add: true, context: true },
  codex: { provider: "openai", pages: ["codex"], family: gpt, looksLike: /^gpt-\d/, add: false, context: false },
  gemini: { provider: "google", pages: ["gemini"], family: gemini, looksLike: /^gemini-/, add: true, context: true },
  grok: { provider: "xai", pages: ["grok"], family: grok, looksLike: /^grok-\d/, add: true, context: true },
  minimax: { provider: "minimax", pages: ["minimax"], family: minimax, looksLike: /^MiniMax-/, add: true, context: true },
  droid: { provider: ["anthropic", "openai", "google", "xai"], pages: ["droid"], family: id => claude(id) ?? gpt(id) ?? grok(id) ?? gemini(id), looksLike: /^(?:claude|gpt|gemini|grok)-/, add: true, context: false, table: true },
};
/** not a chat model anyone picks for a bot: other media, dated copies, aliases, OpenAI's slow "pro" and programs for vetted customers */
const NOT_FOR_BOTS = /^gpt-.*-pro$|image|imagine|video|audio|live|tts|transcribe|translate|realtime|embed|search|computer|robotics|banana|latest|customtools|healthcare|cyber|daybreak|oss|codex|multi-agent|reasoning|chat|-fast$|-ultrafast$|-\d{4,8}(?:-|$)/i;

export interface Certain { engine: string; row: CuratedModel; released: string }
export interface Unsure { engine: string; id: string; why: string }
export interface Verdict { certain: Certain[]; unsure: Unsure[]; broken: Record<string, string> }

const higher = (a: number[], b: number[]) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const by = (a[i] ?? 0) - (b[i] ?? 0); if (by) return by > 0; } return false; };
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
/** the exact id, not the start or the middle of a longer one, nor a piece of an address */
export const names = (page: string, id: string) => new RegExp(`(?<![\\w./-])${escaped(id)}(?![\\w-]|\\.\\w)`).test(page);
const says = (page: string, name: string) => new RegExp(`\\b${escaped(name)}(?!\\.?\\d)`).test(page);

const NAMED = String.raw`(?:Claude )?[A-Z][a-z]+ \d+(?:\.\d+)?`, NAMES = `${NAMED}(?:(?:, and |, | and )${NAMED})*`;
const USE = new RegExp(`^Use Claude Code v(\\d+\\.\\d+\\.\\d+) or later (?:with|for|to use) (${NAMES})\\.?$`);
const NEEDS = String.raw`(${NAMES}) requires? (?:Claude Code )?v(\d+\.\d+\.\d+) or later`, REQUIRES = new RegExp(`^${NEEDS}(?:(?:, and |; |, )${NEEDS})*\\.?$`);
/** the release a whole sentence gives for the model itself: "Use Claude Code v2.1.354 or later with Opus 5.6 and Sonnet 5.6." or
 * "Fable 5.2 requires Claude Code v2.1.321 or later, and Fable 5.1 requires v2.1.257 or later." one that says more is about a feature */
export function claudeFloor(page: string, name: string): string | undefined {
  const short = name.replace(/^Claude /, ""), found: string[] = [];
  const note = (names: string, version: string) => { if (names.split(/, and |, | and /).some(one => one.replace(/^Claude /, "") === short)) found.push(version); };
  for (const sentence of page.split(/\n|(?<=\.)\s+/).map(line => line.replace(/^[>*\s-]+/, "").trim())) {
    const use = USE.exec(sentence);
    if (use) note(use[2]!, use[1]!);
    else if (REQUIRES.test(sentence)) for (const [, names, version] of sentence.matchAll(new RegExp(NEEDS, "g"))) note(names!, version!);
  }
  return found.sort((a, b) => higher(numbers(a), numbers(b)) ? -1 : 1)[0];
}

/** the limit the vendor's page gives beside the model, when its table has one */
export function pageContext(engine: string, page: string, id: string, name: string): number | null {
  const cell = engine === "claude" ? new RegExp(`^\\| \\[${escaped(name)}\\]\\([^)]*\\) \\| (\\d+(?:\\.\\d+)?)([kKM]) tokens`, "m").exec(page)
    : engine === "grok" ? new RegExp(`^\\| ${escaped(id)} [^|]*\\| (\\d+(?:\\.\\d+)?)([kKM]) \\|`, "m").exec(page) : null;
  return cell ? Number(cell[1]) * (cell[2] === "M" ? 1_000_000 : 1000) : null;
}

/** Factory's tables: name, id, and a mark on the deprecated ones */
export function droidRows(page: string): Array<{ id: string; name: string }> {
  return [...page.matchAll(/^\| ([^|]+) \| `([\w.-]{1,80})` \|/gm)].filter(match => !match[1]!.includes("‡"))
    .map(match => ({ id: match[2]!, name: match[1]!.replace(/<sup>.*?<\/sup>/g, "").trim() }));
}

/** the release day's end, utc: the sources give a day, never an hour */
export const releasedBy = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(`${day}T00:00:00Z`) + DAY : NaN;

export function judge(engines: Record<string, CuratedEngine>, sources: Sources, now: number): Verdict {
  const out: Verdict = { certain: [], unsure: [], broken: {} };
  if (!sources.dev) return out;
  for (const [engine, rule] of Object.entries(ENGINES)) {
    const pages = rule.pages.map(id => sources.pages[id]);
    // an engine joins once the site's file has a section for it
    if (!engines[engine] || pages.some(page => page === undefined)) continue;
    const rows = engines[engine].models;
    const known = new Set(rows.map(row => row.id)), written = new Set(rows.map(row => plain(row.id)));
    const dev = (Array.isArray(rule.provider) ? rule.provider : [rule.provider as DevProvider]).flatMap(provider => sources.dev![provider as DevProvider]);
    const alike = new Map(dev.map(model => [plain(model.id), model]));
    const offered: Array<{ id: string; name: string; dev: DevModel | undefined }> = rule.table
      ? droidRows(pages[0]!).map(row => ({ ...row, dev: alike.get(plain(row.id)) }))
      : dev.map(model => ({ id: model.id, name: model.name, dev: model }));
    // a page that names nothing its vendor sells is an error page or a new layout, and says nothing
    const lost = rule.pages.find((_, index) => rule.table ? offered.length < 3 : !dev.some(model => !model.status && (names(pages[index]!, model.id) || says(pages[index]!, model.name.replace(/^Claude /, "")))));
    if (lost) { out.broken[lost] = "the page names no model it should"; continue; }
    const top = new Map<string, number[]>();
    for (const id of known) { const it = rule.family(id); if (it && (!top.has(it.line) || higher(it.version, top.get(it.line)!))) top.set(it.line, it.version); }
    // "gpt-61-sol" is a page's anchor for 6.1, not version 61
    const leads = (id: string) => { const it = rule.family(id), best = it && top.get(it.line); return !!best && higher(it!.version, best) && it!.version[0]! <= best[0]! + 3; };
    const aloneOnPage = (id: string) => leads(id) && !dev.some(model => plain(model.id) === plain(id) || model.id.startsWith(`${id}-`));
    // of a line the file fell behind on for months, only its newest model is worth adding
    const newest = (id: string) => { const it = rule.family(id); return !!it && !offered.some(other => other.dev && other.dev.status !== "deprecated" && !NOT_FOR_BOTS.test(other.id) && rule.family(other.id)?.line === it.line && higher(rule.family(other.id)!.version, it.version)); };
    const certain: Certain[] = [];
    for (const { id, name, dev: model } of offered) {
      if (rule.table && !rule.looksLike.test(id)) { if (!known.has(id) && !/-(?:ultra)?fast$/.test(id)) out.unsure.push({ engine, id, why: "Factory offers it, from a vendor the job does not read" }); continue; }
      if (!rule.looksLike.test(id) || NOT_FOR_BOTS.test(id)) continue;
      // the vendor's other spelling of a model the file has
      if (!known.has(id) && written.has(plain(id))) { if (rule.table) out.unsure.push({ engine, id, why: "the page spells a model the file has in another way" }); continue; }
      if (!model) { if (!known.has(id)) out.unsure.push({ engine, id, why: "the vendor lists it, models.dev does not" }); continue; }
      const by = releasedBy(model.released), recent = now - by < NEW_MS;
      if (by - DAY > now || model.status === "deprecated" || !(recent || (leads(id) && newest(id)))) continue;
      const doubt = (why: string) => { if (!known.has(id) && (recent || Number.isNaN(by))) out.unsure.push({ engine, id, why }); };
      const label = prettyModelLabel("", id), own = rule.context ? pages.map(page => pageContext(engine, page!, id, name)).find(limit => limit !== null) : null;
      if (!model.tools || !model.textOnly) { if (leads(id)) doubt(`models.dev says it ${model.tools ? "answers in more than text" : "takes no tools"}`); continue; }
      if (/-preview/.test(id)) doubt("a preview");
      else if (!rule.family(id)) doubt("a new family");
      else if (model.status) doubt(`models.dev calls it ${model.status}`);
      else if (Number.isNaN(by)) doubt("its release date is missing");
      else if (plain(name) !== plain(id)) doubt(`its name is given as "${name.slice(0, 60)}"`);
      else if (model.context === null || model.context < 32_000 || model.context > 10_000_000) doubt("its context limit is missing");
      else if (own && Math.abs(own - model.context) / own > 0.05) doubt(`its context limit is ${own} on the vendor's page and ${model.context} on models.dev`);
      else if (!rule.table && !names(pages[0]!, id)) doubt("models.dev lists it, the vendor's page does not");
      else if (engine === "claude" && !says(pages[1]!, name.replace(/^Claude /, ""))) doubt("Claude Code's page does not name it yet");
      else {
        const floor = engine === "claude" ? claudeFloor(pages[1]!, name) : undefined;
        written.add(plain(id));
        certain.push({ engine, released: model.released, row: { id, label, ...(rule.add ? { add: true as const } : {}), ...(rule.context ? { contextWindow: model.context } : {}), ...(floor ? { minVersion: floor } : {}) } });
      }
    }
    if (!rule.table) for (const id of new Set(pages[0]!.match(/(?<![\w./-])[A-Za-z]+-[\w.-]*[\w](?![\w-]|\.\w)/g) ?? []))
      if (rule.family(id) && !NOT_FOR_BOTS.test(id) && !known.has(id) && aloneOnPage(id)) out.unsure.push({ engine, id, why: "the vendor lists it, models.dev does not" });
    if (certain.filter(item => !known.has(item.row.id)).length > MAX_NEW) out.broken[rule.pages[0]!] = `${certain.length} new models at once`;
    else out.certain.push(...certain);
  }
  return out;
}

/** where a new row goes: right above the newest older one of its line, else below the line's oldest, else first */
export function placeOf(engine: string, rows: ReadonlyArray<{ id?: unknown }>, id: string): number {
  const family = ENGINES[engine]?.family, own = family?.(id);
  if (!family || !own) return 0;
  const same = rows.map((row, index) => ({ index, it: typeof row.id === "string" ? family(row.id) : null })).filter(({ it }) => it?.line === own.line);
  const older = same.find(({ it }) => higher(own.version, it!.version));
  return older ? older.index : same.length ? same.at(-1)!.index + 1 : 0;
}
