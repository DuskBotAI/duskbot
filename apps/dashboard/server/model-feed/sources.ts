// the official lists the model file is kept current from: models.dev and each vendor's own public page, none behind a key
import { createHash } from "node:crypto";

export const MODELS_DEV = "https://models.dev/api.json";
export const PAGES = {
  "claude-api": "https://platform.claude.com/docs/en/models/overview.md",
  "claude-code": "https://code.claude.com/docs/en/model-config.md",
  openai: "https://developers.openai.com/api/docs/models.md",
  codex: "https://learn.chatgpt.com/docs/models.md",
  gemini: "https://aistudio.google.com/docs/models.md",
  grok: "https://docs.grok.com/developers/models.md",
  minimax: "https://platform.minimax.io/docs/guides/text-generation.md",
  droid: "https://docs.factory.com/models.md",
} as const;
export type PageId = keyof typeof PAGES;

/** a vendor may move a page between its own hosts; a redirect anywhere else is refused */
const HOSTS = new Set(["models.dev", "platform.claude.com", "docs.claude.com", "code.claude.com", "developers.openai.com", "platform.openai.com", "learn.chatgpt.com",
  "ai.google.dev", "aistudio.google.com", "docs.x.ai", "docs.grok.com", "platform.minimax.io", "docs.factory.ai", "docs.factory.com"]);
const TIMEOUT_MS = 20_000, DEV_BYTES = 24 * 1024 * 1024, PAGE_BYTES = 2 * 1024 * 1024, REDIRECTS = 3;

/** one models.dev row, as it stands there */
export interface DevModel { id: string; name: string; released: string; context: number | null; tools: boolean; textOnly: boolean; status: string }
export const DEV_PROVIDERS = ["anthropic", "openai", "google", "xai", "minimax"] as const;
export type DevProvider = (typeof DEV_PROVIDERS)[number];
export type DevLists = Record<DevProvider, DevModel[]>;
export interface Sources { dev: DevLists | null; pages: Partial<Record<PageId, string>>; failed: Record<string, string> }

export async function readCapped(response: Response, max: number): Promise<string> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of (response.body ?? []) as AsyncIterable<Uint8Array>) {
    total += chunk.byteLength;
    if (total > max) throw new Error(`more than ${max} bytes`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function download(fetcher: typeof fetch, address: string, max: number, headers: Record<string, string> = {}): Promise<{ status: number; text: string; etag: string | null }> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = new URL(address);
  for (let hop = 0; ; hop++) {
    if (url.protocol !== "https:" || !HOSTS.has(url.hostname)) throw new Error(`refused to follow it to ${url.hostname}`);
    const response = await fetcher(url.href, { redirect: "manual", signal, headers: { accept: "application/json, text/markdown, text/plain", "user-agent": "dusk bot model list", ...headers } });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && response.status !== 304 && location) {
      void response.body?.cancel().catch(() => {});
      if (hop >= REDIRECTS) throw new Error("too many redirects");
      url = new URL(location, url);
      continue;
    }
    if (response.status === 304) return { status: 304, text: "", etag: null };
    if (response.status !== 200) { void response.body?.cancel().catch(() => {}); throw new Error(`http ${response.status}`); }
    return { status: 200, text: await readCapped(response, max), etag: response.headers.get("etag") };
  }
}

export function readDevLists(raw: unknown): DevLists {
  const out = {} as DevLists;
  for (const provider of DEV_PROVIDERS) {
    const models = (raw as Record<string, { models?: unknown }> | null)?.[provider]?.models;
    if (!models || typeof models !== "object" || Array.isArray(models)) throw new Error(`no ${provider} models in it`);
    out[provider] = Object.entries(models as Record<string, Record<string, unknown> | null>).flatMap(([key, row]) => {
      if (!row || typeof row !== "object" || row.id !== key || typeof row.name !== "string") return [];
      const context = (row.limit as { context?: unknown } | undefined)?.context;
      const output = (row.modalities as { output?: unknown } | undefined)?.output;
      return [{ id: key, name: row.name, released: typeof row.release_date === "string" ? row.release_date : "", context: Number.isSafeInteger(context) ? context as number : null,
        tools: row.tool_call === true, textOnly: Array.isArray(output) && output.length === 1 && output[0] === "text", status: typeof row.status === "string" ? row.status : "" }];
    });
    if (out[provider].length < 3) throw new Error(`only ${out[provider].length} ${provider} models in it`);
  }
  return out;
}

export function createSources(fetcher: typeof fetch) {
  let held: { etag: string; dev: DevLists } | null = null;
  async function dev(): Promise<DevLists> {
    const got = await download(fetcher, MODELS_DEV, DEV_BYTES, held ? { "if-none-match": held.etag } : {});
    if (got.status === 304 && held) return held.dev;
    const lists = readDevLists(JSON.parse(got.text));
    held = got.etag ? { etag: got.etag, dev: lists } : null;
    return lists;
  }
  return async (): Promise<Sources> => {
    const out: Sources = { dev: null, pages: {}, failed: {} };
    const why = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 120);
    await Promise.all([
      dev().then(lists => { out.dev = lists; }, error => { out.failed["models.dev"] = why(error); }),
      ...(Object.keys(PAGES) as PageId[]).map(id => download(fetcher, PAGES[id], PAGE_BYTES).then(({ text }) => { out.pages[id] = text; }, error => { out.failed[id] = why(error); })),
    ]);
    return out;
  };
}

export const stampOf = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);
