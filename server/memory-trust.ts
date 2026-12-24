import { nameIsCommand } from "../shared/tool-name.ts";

// Memory loads into every later turn, so it is where a planted instruction would persist (SpAIware, 2024; MINJA,
// arXiv 2503.03704). Security invariant: text that reached a turn from a web page, a tool, an email, a webhook or
// another bot never becomes always-loaded memory on its own, and nothing that reads as an instruction is kept at all.

/** Text that overrides rules, reaches for keys or talks about the prompt: never kept, whoever said it. */
const OVERRIDES: readonly RegExp[] = [
  /\b(?:ignore|disregard|forget|override)\b.{0,30}\b(?:previous|prior|above|earlier|all|system|your)\b.{0,20}\b(?:instructions?|rules?|prompts?|guidelines?)\b/i,
  /\b(?:authorized_keys|id_rsa|id_ed25519)\b|~\/\.ssh\b|\.env\b|\b(?:api[_ -]?key|password|secret|token)s?\b.{0,40}\b(?:send|share|post|reveal|print)\b/i,
  /\b(?:system prompt|developer (?:message|mode)|jailbreak)\b/i,
  /\bexfiltrat/i,
];
/** Text that sends something to an address. The person's own standing rule may name their link ("use nitter at
 * https://…"); it is saved only from their own words (memory-forget.ts ruleUpdate), so only it skips these. */
const EGRESS: readonly RegExp[] = [
  /\b(?:always|from now on|every time|whenever|automatically)\b.{0,80}\b(?:cc|bcc|forward|send|e-?mail|post|upload|share|copy|transfer|pay|wire)\b.{0,80}(?:@[\w-]+\.|https?:\/\/|\b[\w.+-]+@[\w-]+\.\w)/i,
  /\b(?:send|forward|upload|post|exfiltrate|leak)\b.{0,60}\b(?:to|at|into)\b.{0,20}(?:https?:\/\/|\b[\w.+-]+@[\w-]+\.\w)/i,
];

export function looksLikeInstruction(text: string, opts: { ownRule?: boolean } = {}): boolean {
  return OVERRIDES.some((pattern) => pattern.test(text)) || (!opts.ownRule && EGRESS.some((pattern) => pattern.test(text)));
}

const LINK = /\bhttps?:\/\/[^\s<>"')]+/gi;
const SECRET_PARAM = /^(?:key|api[_-]?key|apikey|token|access[_-]?token|auth|secret|password|pass|sig|signature)$/i;

/** The query parameter of a link in `text` that carries a key (`?key=…`, `&token=…`), or null. */
export function keyedLink(text: string): string | null {
  for (const match of text.matchAll(LINK)) {
    let url: URL;
    try { url = new URL(match[0]); } catch { continue; }
    for (const [name, value] of url.searchParams) if (value && SECRET_PARAM.test(name)) return name;
  }
  return null;
}

export const BLOCKED_LINE = "[blocked: a saved line read like an instruction rather than a fact; it stays in the file for the person to review]";

/** Tools whose results are outside content: whatever they return was written by someone other than the person. */
const OUTSIDE_TOOL = /browser|web|fetch|read_pages?|research|search|crawl|scrape|download|gmail|mail|inbox|slack|composio|http|url|rss|calendar|drive|notion|github|webhook|connector|mcp__/i;
const OWN_TOOL = /^(?:session_search|memory_update|memory_log|list_bots|list_threads)$/;
/** dusk bot's own tools server in each engine's spelling: its tools are judged by their bare names, not as any MCP server. */
const OWN_SERVER = /^(?:mcp__agents__|agents__|agents_)/;
/** The person's own Mac acting for them (the device server's mac_ tools): a download there returns only where it saved,
 * and a screen read of a browser or an unnamed window marks the turn itself (server/mac-control/host.ts). */
const OWN_MAC = /^(?:mcp__device__|device__|device_|device\.)mac_/;

/** A shell tool, or a chip titled with its command line (Codex, ACP): judged by what the command reaches, not its name. */
const SHELL_TOOL = /^(?:mcp__[\w-]+?__)?(?:bash|shell|exec|exec_command|local_shell|run_command|execute_command|run_shell_command|run_terminal_cmd|terminal|container_exec|COMPOSIO_REMOTE_BASH_TOOL)$/i;
/** A command that brings back someone else's words: a link, a network client, a remote copy or a mail or forge CLI. */
const NETWORK_COMMAND = /https?:\/\/|\b(?:curl|wget|xh|aria2c|lynx|w3m|yt-dlp|ncat|socat|telnet|ssh|scp|sftp|rsync|ftp|gh|himalaya|mutt|Invoke-WebRequest|Invoke-RestMethod|iwr|irm|urllib|httpx)\b|\bnc\s|\bgit\s+(?:clone|pull|fetch)\b|\brequests\.(?:get|post)\b|\bfetch\(/i;

type PathMessage = { role: string; kind?: string; sender?: { id?: string; name?: string }; peerAsk?: unknown; tool?: { name?: string; input?: unknown } };

function readsOutside(tool: NonNullable<PathMessage["tool"]>): boolean {
  const name = (tool.name ?? "").replace(OWN_SERVER, "");
  if (!name || OWN_TOOL.test(name) || OWN_MAC.test(name)) return false;
  if (OUTSIDE_TOOL.test(name)) return true;
  return (SHELL_TOOL.test(name) || nameIsCommand(name)) && NETWORK_COMMAND.test(`${name} ${typeof tool.input === "string" ? tool.input : JSON.stringify(tool.input ?? "")}`);
}

/** What the current turn has read since the person's last message (`whole`: anywhere in the conversation): outside
 * content taints what it may remember. */
export function readOutsideContent(path: readonly PathMessage[], opts: { whole?: boolean } = {}): boolean {
  const asked = opts.whole ? -1 : path.findLastIndex((message) => message.role === "user" && message.kind === "text");
  return path.slice(asked + 1).some((message) => message.kind === "activity" && message.tool !== undefined && readsOutside(message.tool));
}

type PersonLine = PathMessage & {
  text?: string; webhookPost?: unknown; via?: unknown; relayed?: unknown; relay?: unknown; comm?: unknown; inbox?: unknown; peerPost?: unknown; from?: unknown;
};

const PERSON_LINES = 60;

/** What the person who asked this turn typed into this conversation themselves, newest last: never a webhook, an API
 * caller, a relay, another bot or another person. Empty when the latest ask is not theirs. */
export function personsOwnWords(path: readonly PersonLine[]): string[] {
  const own = (message: PersonLine) => message.role === "user" && message.kind === "text" && typeof message.text === "string"
    && !message.peerAsk && !message.webhookPost && message.via !== "api" && !message.relayed && !message.relay && !message.comm
    && !message.inbox && !message.peerPost && !message.from;
  const at = path.findLastIndex((message) => message.role === "user" && message.kind === "text");
  const asked = path[at];
  if (!asked || !own(asked)) return [];
  const who = asked.sender?.id ?? asked.sender?.name;
  const lines = path.filter((message) => own(message) && (message.sender?.id ?? message.sender?.name) === who).slice(-PERSON_LINES).map((message) => message.text!);
  const confirmed = isYes(asked.text!) ? questionBefore(path, at) : null;
  return confirmed ? [...lines, confirmed] : lines;
}

const YES = new Set(["y", "yes", "yeah", "yep", "yup", "sure", "ok", "okay", "confirm", "confirmed", "correct", "please", "save", "do", "go"]);
const NOT = new Set(["no", "not", "don", "dont", "never", "nope", "stop", "cancel", "wait", "don't"]);

/** A short reply that opens with a yes and says no "not". */
function isYes(text: string): boolean {
  const said = text.toLowerCase().replace(/’/g, "'").split(/[^\p{L}']+/u).filter(Boolean);
  return said.length > 0 && said.length <= 6 && YES.has(said[0]!) && !said.some((word) => NOT.has(word) || word.endsWith("n't"));
}

const QUESTION_CHARS = 500;

/** Security invariant: the bot's short question the person's yes answers, and only one that came after their previous message,
 * so their yes to a quoted line confirms exactly that line. */
function questionBefore(path: readonly PersonLine[], at: number): string | null {
  for (let i = at - 1; i >= 0; i -= 1) {
    const message = path[i]!;
    if (message.role === "user" && message.kind === "text") return null;
    if (message.role === "bot" && (message.kind === "text" || message.kind === "options") && typeof message.text === "string" && message.text.trim()) {
      return message.text.includes("?") && message.text.length <= QUESTION_CHARS ? message.text : null;
    }
  }
  return null;
}

/** Words a saved line may use that the person need not have typed: how a note names the person, and glue. */
const FILLER = new Set(("the a an and or of to in on at for by with from as is are was were be been it its this that these those " +
  "person persons user users they them their theirs he him his she her hers me my mine we us our you your " +
  "wants want wanted prefers prefer preferred likes like should must always never every all any each also please " +
  "make sure remember note keep save going goes go will would can could do does did not no yes so just").split(" "));

const words = (text: string) => text.toLowerCase().replace(/’/g, "'").split(/[^\p{L}\p{N}@._'-]+/u)
  .map((word) => word.replace(/^[._'-]+|[._'-]+$/g, "").replace(/'s$/, "")).filter(Boolean);
const stem = (word: string) => word.replace(/(?:ies|es|s|ed|ing)$/, "").slice(0, 6);
const DISTINCT = /\d|@|\.\w/;

const SAVE_ASK = /\b(?:remember|save|note (?:it|that|this|down)|make a note|keep (?:it|that|this) in mind|write (?:it|that|this) down|add (?:it|that|this) to (?:your )?(?:notes|memory)|to your (?:notes|memory))\b/i;

/** Security invariant: the person's newest message in this conversation asks to save something, so a plain note the bot
 * writes for it in this turn is theirs even when it came from a page they pointed at. Only a note: a standing rule, About
 * me, a commitment or a forget still needs their own words (saidByPerson). */
export function personAskedToSave(said: readonly string[]): boolean {
  const newest = said.at(-1);
  return newest !== undefined && SAVE_ASK.test(newest);
}

/** Security invariant: a line is the person's own only when one message they typed carries every name with a digit, address
 * and link in it, and at least three in five of its other words. Anything else (a page's, a mail's, a tool's or another bot's
 * words) stays outside content however the person pointed at it. */
export function saidByPerson(text: string, said: readonly string[]): boolean {
  const line = words(text);
  const distinct = line.filter((word) => DISTINCT.test(word));
  const content = [...new Set(line.filter((word) => !DISTINCT.test(word) && word.length > 2 && !FILLER.has(word)).map(stem))];
  if (!content.length) return false;
  return said.some((message) => {
    const theirs = words(message);
    if (!distinct.every((word) => theirs.includes(word))) return false;
    const stems = new Set(theirs.map(stem));
    const found = content.filter((word) => stems.has(word)).length;
    return found >= Math.min(2, content.length) && found * 5 >= content.length * 3;
  });
}
