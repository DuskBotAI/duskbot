// Names recognizers get wrong (the person's bots, the person, products): sent as hints where a recognizer takes them,
// and mended in every transcript.

export interface VocabTerm {
  text: string;
  /** The person's own names (their bots, themselves): fixed even where the word is also an ordinary one. */
  own?: boolean;
}

/** Products people name out loud, left out where the name is also an everyday word (Notion, Slack, Linear). */
const PRODUCTS = [
  "dusk bot", "GitHub", "Gmail", "Figma", "Vercel", "Cloudflare", "Product Hunt", "ChatGPT", "OpenAI", "Anthropic",
  "WhatsApp", "YouTube", "LinkedIn", "Dropbox", "HubSpot", "Shopify", "Supabase", "MongoDB", "TypeScript", "JavaScript",
  "Zapier", "Airtable", "Calendly", "Jira", "Trello", "Asana", "PostHog", "Substack", "TikTok", "iCloud", "macOS",
  "iPhone", "Instagram", "Telegram", "Google Docs", "Google Drive", "Google Sheets", "Google Calendar",
] as const;

const MAX_TERMS = 100;
const MAX_TERM_CHARS = 40;

const compact = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** The person's bots and name first (they matter most and recognizers cap their hints), then the products. */
export function voiceVocabulary({ bots = [], person = "" }: { bots?: readonly { name?: string }[]; person?: string }): VocabTerm[] {
  const seen = new Set<string>();
  const out: VocabTerm[] = [];
  const add = (raw: string | undefined, own: boolean) => {
    const text = (raw ?? "").replace(/\s+/g, " ").trim();
    const key = compact(text);
    if (key.length < 2 || text.length > MAX_TERM_CHARS || seen.has(key) || out.length >= MAX_TERMS) return;
    seen.add(key);
    out.push({ text, own });
  };
  const name = person.trim();
  add(name, true);
  for (const part of name.split(/\s+/)) add(part, true);
  for (const bot of bots) add(bot.name, true);
  for (const product of PRODUCTS) add(product, false);
  return out;
}

/** What recognizers that take hints are sent. */
export function vocabularyHints(terms: readonly VocabTerm[]): string[] {
  return terms.map((term) => term.text);
}

/** Whether a lowercase word is an ordinary dictionary word: true, false, or null where nothing here can tell. */
export type KnownWord = (word: string) => boolean | null;

function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(previous[j]! + 1, row[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, row[j]!);
    }
    if (best > limit) return limit + 1;
    previous = row;
  }
  return previous[b.length]!;
}

// letters that open a word with the same sound, so "JitHub" can still be GitHub
const SOUNDS = [["g", "j"], ["c", "k", "q"], ["s", "c", "z"], ["f", "p"], ["v", "w"], ["i", "e", "y"]];
const soundsAlike = (a: string, b: string) => a === b || SOUNDS.some((group) => group.includes(a) && group.includes(b));

interface Word {
  start: number;
  end: number;
  /** The word without a possessive "'s", which stays in place. */
  stem: string;
}

const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu;
const POSSESSIVE = /['’]s$/i;

function wordsOf(text: string): Word[] {
  return Array.from(text.matchAll(WORD), (match) => {
    const raw = match[0];
    const stem = raw.replace(POSSESSIVE, "");
    return { start: match.index, end: match.index + stem.length, stem };
  });
}

/**
 * Mends names in a transcript. Spacing and case always count ("Duskbot", "git hub", "figma"); a near miss only
 * counts where `known` can say the heard word is not a real word (a spelling slip like "JitHub" or "Sidharth", never
 * "Martin" for a bot called Marvin), so without a dictionary only exact names are touched.
 */
export function mendTranscript(text: string, terms: readonly VocabTerm[], known?: KnownWord): string {
  if (!text || !terms.length) return text;
  const words = wordsOf(text);
  const targets = terms
    .map((term) => ({ term, key: compact(term.text), parts: term.text.split(/\s+/).length }))
    .filter((target) => target.key.length >= 2);
  const knownWord = (word: string) => (known ? known(word.toLowerCase()) : null);
  let out = "";
  let at = 0;
  for (let i = 0; i < words.length;) {
    let hit: { size: number; text: string } | null = null;
    for (let size = Math.min(3, words.length - i); size >= 1 && !hit; size -= 1) {
      const span = words.slice(i, i + size);
      // a name never spans a sentence or a clause
      if (span.slice(1).some((word, k) => /[.,;:!?]/.test(text.slice(span[k]!.end, word.start)))) continue;
      const heard = text.slice(span[0]!.start, span.at(-1)!.end);
      const key = compact(heard);
      for (const target of targets) {
        if (target.parts > size + 1 || size > target.parts + 1) continue;
        if (key === target.key) {
          if (heard === target.term.text) break;
          // a lone everyday word only changes case for the person's own names: "ember" stays fire for everyone else
          const lone = size === 1 && target.parts === 1;
          if (lone && !target.term.own && knownWord(heard) === true) continue;
          hit = { size, text: target.term.text };
          break;
        }
        if (!known || target.key.length < 6 || size > 2) continue;
        if (!soundsAlike(key[0]!, target.key[0]!)) continue;
        const limit = target.key.length >= 10 ? 2 : 1;
        if (distance(key, target.key, limit) > limit) continue;
        // a real word is what the person said: only a slip the dictionary does not know is mended
        if (span.every((word) => knownWord(word.stem) !== false)) continue;
        hit = { size, text: target.term.text };
        break;
      }
    }
    if (!hit) {
      i += 1;
      continue;
    }
    const first = words[i]!;
    const last = words[i + hit.size - 1]!;
    out += text.slice(at, first.start) + hit.text;
    at = last.end;
    i += hit.size;
  }
  return out + text.slice(at);
}

/** This computer's spelling dictionary, where the desktop app has one. */
export function deviceKnownWord(): KnownWord | undefined {
  const knows = globalThis.window?.duskDesktop?.spellingKnows;
  return typeof knows === "function" ? (word) => knows(word) : undefined;
}
