// A secret the person already wrote in their own message (a NAME=value line, "Hindsight token: x"): the server takes it
// from the stored message, so the model never has to copy the value into a tool call and no card asks for it again.
import type { Message } from "../store.ts";
import { SECRET_VALUE_MAX_BYTES } from "../secret-vault.ts";

/** A pasted block counts for the whole recent conversation, not only the last few turns. */
const RECENT_PERSON_MESSAGES = 200;
const MIN_VALUE_LENGTH = 3;
const LONG_VALUE = 12;
/** Words that say what kind of secret it is, not which: NITTER_KEY, "Nitter access key" and NITTER_API_TOKEN are one. */
const FILLER = new Set(["access", "api", "token", "tokens", "key", "keys", "secret", "secrets", "auth", "bearer", "credential",
  "credentials", "the", "my", "your", "a", "an", "for", "personal", "private", "mcp", "server", "service"]);

const wordsOf = (name: string) => name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Two names for one secret: the same words, or the same words once the kind words (key, token, access...) are set aside. */
export function sameSecretName(a: string, b: string): boolean {
  const left = wordsOf(a), right = wordsOf(b);
  if (!left.length || !right.length) return false;
  if (left.join(" ") === right.join(" ")) return true;
  const core = (words: string[]) => [...new Set(words.filter((word) => !FILLER.has(word)))].sort().join(" ");
  const leftCore = core(left);
  return leftCore !== "" && leftCore === core(right);
}

/** A key, token or address, not a word of prose ("Hindsight token: here it is") or a placeholder. */
function looksLikeValue(value: string): boolean {
  if (value.length < MIN_VALUE_LENGTH || Buffer.byteLength(value) > SECRET_VALUE_MAX_BYTES) return false;
  if (/^<.*>$/.test(value) || /^(?:x+|\.+|\*+|your[_-].*|changeme)$/i.test(value)) return false;
  return /\d/.test(value) || value.length >= LONG_VALUE;
}

const ENV_PAIR = /(?:^|[^\w$])(?:export\s+)?([A-Za-z][A-Za-z0-9_]*)\s*=\s*["'`]?([^\s"'`]+)/g;
const LABEL_PAIR = /^[\s>*\-•]*(?:export\s+)?(\p{L}[\p{L}\p{N}_ .-]{0,60}?)\s*[:=]\s*["'`]?([^\s"'`]+)/u;
/** "Here's the token for our Telegram bot: 77…": a value after a colon and a space at the end of a sentence's words. */
const PROSE_PAIR = /(\p{L}[\p{L}\p{N}_ .'’-]{0,80}?):\s+["'`]?([^\s"'`]+)/u;

type Named = { name: string; value: string; prose?: true };

/** Every name and value written as NAME=value or "Some name: value" in a text, in reading order. A prose pair's name is
 * the whole sentence before its colon, so it only matches a name all of whose words it holds. */
export function namedValues(text: string): Named[] {
  const out: Named[] = [];
  for (const line of text.split(/\r?\n/)) {
    const labelled = LABEL_PAIR.exec(line);
    if (labelled) out.push({ name: labelled[1]!.trim(), value: labelled[2]! });
    else {
      const prose = PROSE_PAIR.exec(line);
      if (prose) out.push({ name: prose[1]!.trim(), value: prose[2]!, prose: true });
    }
    for (const pair of line.matchAll(ENV_PAIR)) {
      if (!labelled || pair[1] !== labelled[1]!.trim()) out.push({ name: pair[1]!, value: pair[2]! });
    }
  }
  return out.map((pair) => ({ ...pair, value: pair.value.replace(/[,;.]+$/, "") })).filter(({ value }) => looksLikeValue(value));
}

function names(pair: Named, name: string): boolean {
  if (sameSecretName(pair.name, name)) return true;
  if (!pair.prose) return false;
  const held = new Set(wordsOf(pair.name));
  const wanted = wordsOf(name).filter((word) => !FILLER.has(word));
  return wanted.length > 0 && wanted.every((word) => held.has(word));
}

/** The value written under a name that means `name` in one text, if any. */
export function valueUnderName(text: string, name: string): string | null {
  return namedValues(text).find((pair) => names(pair, name))?.value ?? null;
}

/** The newest value the person wrote under any of `names` in their own messages on this branch; never a bot's text.
 * Without a label or NAME=, a message's only key counts when the message names the secret in plain words ("add this
 * key in dagon gk_..."), or when it answers the bot: a card asking for one of `names`, a question, or an MCP server
 * call was the bot's last word before it. A link, URL or address is the message's one web address, a private one
 * with a key inside it included. */
export function pastedSecret(path: readonly Message[], wanted: readonly string[]): string | null {
  const links = wanted.filter(namesLink);
  let seen = 0;
  for (let index = path.length - 1; index >= 0 && seen < RECENT_PERSON_MESSAGES; index--) {
    const message = path[index]!;
    if (message.role !== "user" || typeof message.text !== "string") continue;
    seen++;
    const pairs = namedValues(message.text).reverse();
    for (const pair of pairs) if (wanted.some((name) => names(pair, name))) return pair.value;
    if (links.length) {
      const address = soleAddress(message.text);
      if (address && (namesApp(message.text, links) || answersBot(path, index, wanted))) return address;
      continue;
    }
    const only = soleKey(message.text);
    if (only && (mentions(message.text, only, wanted) || answersBot(path, index, wanted))) return only;
  }
  return null;
}

const LINK_WORDS = new Set(["link", "links", "url", "urls", "address", "addresses", "endpoint", "uri"]);

/** A name for a web address rather than a key: "Tally MCP link", ZAPIER_MCP_URL. */
export function namesLink(name: string): boolean {
  return wordsOf(name).some((word) => LINK_WORDS.has(word));
}

/** The text's one http(s) address, when it holds exactly one. */
function soleAddress(text: string): string | null {
  const found = [...new Set((text.match(/\bhttps?:\/\/[^\s"'`<>]+/giu) ?? []).map((url) => url.replace(/[)\],;.!?]+$/u, "")))];
  if (found.length !== 1 || !URL.canParse(found[0]!)) return null;
  return looksLikeValue(found[0]!) ? found[0]! : null;
}

/** The text, its address included, holds every word that names the app of one of `links`. A link named only by its
 * kind ("MCP link") names no app, so any message's one address is it. */
function namesApp(text: string, links: readonly string[]): boolean {
  const held = new Set(wordsOf(text));
  return links.some((name) => wordsOf(name).filter((word) => !FILLER.has(word) && !LINK_WORDS.has(word)).every((word) => held.has(word)));
}

const BARE_KEY_MIN = 16;

/** One word that reads as a key or token: long, with letters and digits, no spaces, not an address. */
function keyWord(word: string): string | null {
  const value = word.replace(/^["'`(<[]+|["'`)>\],;.!?]+$/g, "");
  if (value.length < BARE_KEY_MIN || !/\d/.test(value) || !/\p{L}/u.test(value)) return null;
  if (value.includes("://") || value.includes("@") || /^[/~]/.test(value) || /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/\S*)?$/.test(value)) return null;
  return looksLikeValue(value) ? value : null;
}

/** The text's one key, when it holds exactly one. */
function soleKey(text: string): string | null {
  const keys = [...new Set(text.split(/\s+/).map(keyWord).filter((key): key is string => key !== null))];
  return keys.length === 1 ? keys[0]! : null;
}

/** The text, outside its key, holds every word that names one of `wanted` (Dagon for "Dagon API key"). */
function mentions(text: string, key: string, wanted: readonly string[]): boolean {
  const held = new Set(wordsOf(text.split(key).join(" ")));
  return wanted.some((name) => {
    const core = wordsOf(name).filter((word) => !FILLER.has(word));
    return core.length > 0 && core.every((word) => held.has(word));
  });
}

const MCP_SERVER_TOOL = /(?:^|_)mcp_server$/;

const PLAIN = new Set(["the", "my", "your", "a", "an", "for", "mcp", "server", "service"]);

/** A question of the bot's that asks for one of `wanted` by any of its words ("What's its API key?"), not a greeting. */
function asksFor(text: string, wanted: readonly string[]): boolean {
  if (!text.includes("?")) return false;
  const held = new Set(wordsOf(text));
  return wanted.some((name) => wordsOf(name).some((word) => !PLAIN.has(word) && held.has(word)));
}

/** The bot's last word before the person's message at `index` asked for it: a still-open card for one of `wanted`, a
 * question naming it, or an MCP server it was connecting. */
function answersBot(path: readonly Message[], index: number, wanted: readonly string[]): boolean {
  for (let before = index - 1; before >= 0; before--) {
    const message = path[before]!;
    if (message.role === "user") return false;
    if (message.kind === "text" && message.text && asksFor(message.text, wanted)) return true;
    if (message.kind === "activity" && message.tool && MCP_SERVER_TOOL.test(message.tool.name)) return true;
    const asked = message.kind === "secret" ? message.secret : undefined;
    if (asked && !asked.dismissed && !asked.stopped && asked.savedAt === undefined && !asked.provided &&
      wanted.some((name) => sameSecretName(asked.label, name))) return true;
  }
  return false;
}
