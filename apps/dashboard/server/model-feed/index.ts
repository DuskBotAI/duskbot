// dusk.bot/releases/models.json kept current by itself (docs/model-feed.md): an hourly job adds the models the official
// lists agree on, and a check of the public file tells the owner when one is missing all the same
import type { IncomingMessage, ServerResponse } from "node:http";
import { parseDuskModels } from "../../../../server/model-catalog/dusk-models.ts";
import type { IncidentInput } from "../incidents/index.ts";
import { ENGINES, judge, releasedBy, type Verdict } from "./judge.ts";
import { FILE_BYTES, overlay, pickerOf, skipped, type Addition } from "./overlay.ts";
import { createSources, readCapped, stampOf, type Sources } from "./sources.ts";
import { additionKey, emptyState, type FeedState, type ModelFeedStore } from "./store.ts";

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
export const MODEL_FILE = "/releases/models.json";
export const FEED_RULES = {
  everyMs: HOUR,
  firstMs: 2 * MINUTE,
  checkEveryMs: 6 * HOUR,
  /** one source is often a few hours behind the other on launch day */
  unsureAfterMs: 6 * HOUR,
  /** sightings are repeated this long, so a crash before the first email still leads to one; then never again */
  tellForMs: DAY,
  missingAfterMs: 6 * HOUR,
  staleAfterMs: DAY,
  siteFreshMs: 15_000,
} as const;

const SOURCES = ["models.dev", ...new Set(Object.values(ENGINES).flatMap(rule => rule.pages))], WATCHED = [...SOURCES, "the public file"];

export interface ModelFeedOptions {
  store: ModelFeedStore;
  /** the site beside this service, whose file is the base */
  siteUpstream: string;
  /** what the apps ask: the public address of the file */
  publicFile: string;
  /** DUSK_MODEL_FEED=off: the site's file is served untouched and nothing is added; the check of the public file stays */
  on: boolean;
  incidents: { report(input: IncidentInput): string | null; recovered(id: string, note: string): Promise<boolean> } | null;
  now?: () => number;
  fetch?: typeof fetch;
  timers?: boolean;
  log?: (line: string) => void;
}

export function createModelFeed(options: ModelFeedOptions) {
  const now = options.now ?? Date.now, fetcher = options.fetch ?? fetch;
  const log = options.log ?? ((line: string) => console.warn(`model feed: ${line}`));
  const read = createSources(fetcher);
  let additions: Addition[] = [], state: FeedState = emptyState(), loading: Promise<void> | null = null, loaded = false;
  let site: { at: number; text: string } | null = null, asking: Promise<string> | null = null;
  let made: { from: string; additions: Addition[]; text: string | null; etag: string } | null = null;
  let running: Promise<void> | null = null, closed = false, failing: Record<string, string> = {};

  function load(): Promise<void> {
    if (loaded) return Promise.resolve();
    loading ??= options.store.load().then(held => { 
      additions = held.additions; state = held.state; loaded = true;
      for (const id of WATCHED) state.okAt[id] ??= now();
    }).finally(() => { loading = null; });
    return loading;
  }

  async function fetchFile(url: string): Promise<string> {
    const response = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(5_000), headers: { accept: "application/json", "user-agent": "dusk bot model list" } });
    if (response.status !== 200) { void response.body?.cancel().catch(() => {}); throw new Error(`http ${response.status}`); }
    return readCapped(response, FILE_BYTES);
  }
  function siteFile(fresh = false): Promise<string> {
    if (!fresh && site && now() - site.at < FEED_RULES.siteFreshMs) return Promise.resolve(site.text);
    asking ??= fetchFile(new URL(MODEL_FILE, options.siteUpstream).href).then(text => { site = { at: now(), text }; return text; }).finally(() => { asking = null; });
    return asking;
  }
  function composed(from: string) {
    if (made?.from !== from || made.additions !== additions) {
      const text = overlay(from, additions);
      made = { from, additions, text, etag: text ? `W/"mf-${stampOf(text)}"` : "" };
    }
    return made;
  }

  /** answers the file with the additions; false leaves the request to the site, which is also what any failure does and what a site deploy asks for with ?base */
  async function serve(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    if (!options.on || (req.method !== "GET" && req.method !== "HEAD") || req.url?.endsWith("?base")) return false;
    try {
      await load();
      if (!additions.length) return false;
      const { text, etag } = composed(await siteFile());
      if (!text) return false;
      const headers = { "cache-control": "no-cache", etag };
      if (String(req.headers["if-none-match"] ?? "").split(",").some(tag => tag.trim() === etag)) { res.writeHead(304, headers); res.end(); return true; }
      res.writeHead(200, { ...headers, "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(text), "x-content-type-options": "nosniff", "x-robots-tag": "noindex" });
      res.end(req.method === "HEAD" ? undefined : text);
      return true;
    } catch (error) {
      log(`the site's own file is served (${error instanceof Error ? error.message : "error"})`);
      return res.headersSent;
    }
  }

  const tell = (name: string, message: string, key: string) => options.incidents?.report({ source: "ops", name, message, key }) ?? null;

  function noteSources(sources: Sources, verdict: Verdict) {
    const failed = { ...sources.failed, ...verdict.broken }, at = now();
    failing = failed;
    for (const id of SOURCES) if (!failed[id]) state.okAt[id] = at;
    for (const [id, why] of Object.entries(failed)) log(`${id} could not be used (${why})`);
  }

  async function addNew(): Promise<Sources> {
    const [text, sources] = await Promise.all([siteFile(true), read()]);
    const doc = parseDuskModels(JSON.parse(overlay(text, additions) ?? text));
    if (!doc) throw new Error("the site's file is not a model list");
    const verdict = judge(doc.engines, sources, now());
    noteSources(sources, verdict);
    const rowOf = (engine: string, id: string) => doc.engines[engine]?.models.find(row => row.id === id);
    const held = new Set<string>([...additions.map(additionKey), ...skipped(text)]);
    const fresh = verdict.certain.filter(item => { const row = rowOf(item.engine, item.row.id); return !held.has(additionKey(item)) && (!row || (item.row.minVersion && !row.minVersion)); })
      .map((item): Addition => ({ engine: item.engine, row: item.row, released: item.released, addedAt: now() }));
    if (fresh.length) {
      if (!overlay(text, [...additions, ...fresh])) throw new Error(`the file would not hold up with ${fresh.map(additionKey).join(", ")}`);
      await options.store.add(fresh);
      // what is stored stands, also when another run wrote it first
      additions = (await options.store.load()).additions;
      log(`added ${fresh.map(additionKey).join(", ")}`);
    }
    const unsure = new Map<string, Verdict["unsure"][number]>(verdict.unsure.map(item => [`${item.engine}:${item.id}`, item] as const).filter(([key]) => !skipped(text).has(key)));
    for (const [key, item] of unsure) {
      const mark = state.unsure[key] ??= { since: now(), toldAt: null };
      if (now() - mark.since < FEED_RULES.unsureAfterMs || (mark.toldAt !== null && now() - mark.toldAt >= FEED_RULES.tellForMs)) continue;
      tell("a new model needs a look", `${item.id} (${item.engine}) was not added by itself: ${item.why}. add it to apps/site/public/landing/releases/models.json if bots should have it`, `model-unsure-${key}`);
      mark.toldAt ??= now();
    }
    // one that was never told starts over when it comes back; one that was told stays told
    for (const [key, mark] of Object.entries(state.unsure)) if (!unsure.has(key) && mark.toldAt === null && Object.keys(sources.failed).length === 0) delete state.unsure[key];
    return sources;
  }

  async function checkStale() {
    const old = WATCHED.filter(id => now() - state.okAt[id]! > FEED_RULES.staleAfterMs);
    if (old.length) {
      state.stale ??= { since: now(), incidentId: null };
      state.stale.incidentId = tell("the model list job is stuck", `not usable for a day: ${old.map(id => failing[id] ? `${id} (${failing[id]})` : id).join(", ")}. new models from there are not added until it works again`, `model-feed-stale-${state.stale.since}`) ?? state.stale.incidentId;
    } else if (state.stale) {
      if (state.stale.incidentId) await options.incidents?.recovered(state.stale.incidentId, "every source of the model list is read again.").catch(() => false);
      state.stale = null;
    }
  }

  /** the public file, as an app gets it, against the official lists */
  async function checkPublic(sources: Sources) {
    const text = await fetchFile(options.publicFile), doc = parseDuskModels(JSON.parse(text)), skip = skipped(text);
    if (!doc) throw new Error("the public file is not a model list");
    state.okAt["the public file"] = now();
    const verdict = judge(doc.engines, sources, now());
    if (!options.on) noteSources(sources, verdict);
    const missing = new Map<string, string>();
    for (const { engine, row, released } of verdict.certain) {
      if (skip.has(`${engine}:${row.id}`)) continue;
      const inFile = doc.engines[engine]?.models.some(item => item.id === row.id);
      if (inFile && (!ENGINES[engine]!.add || pickerOf(doc, engine, row.id).includes(row.id))) continue;
      missing.set(`${engine}:${row.id}`, `${row.label} came out on ${released} and ${inFile ? `${engine} pickers leave it out: its row has no "add"` : `is not in ${options.publicFile}`}`);
      const mark = state.missing[`${engine}:${row.id}`] ??= { since: now(), incident: null };
      if (now() < Math.min(mark.since, releasedBy(released)) + FEED_RULES.missingAfterMs) continue;
      mark.incident ??= { since: now(), incidentId: null };
      mark.incident.incidentId = tell("a new model is missing", missing.get(`${engine}:${row.id}`)!, `model-missing-${engine}-${row.id}-${mark.incident.since}`) ?? mark.incident.incidentId;
    }
    for (const [key, mark] of Object.entries(state.missing)) {
      const engine = key.slice(0, key.indexOf(":")), id = key.slice(engine.length + 1);
      if (missing.has(key) || !(skip.has(key) || doc.engines[engine]?.models.some(row => row.id === id))) continue;
      if (mark.incident?.incidentId) await options.incidents?.recovered(mark.incident.incidentId, `${id} is in the model list now.`).catch(() => false);
      delete state.missing[key];
    }
  }

  /** one round: the job, then every few hours the check, each failing on its own */
  function tick(): Promise<void> {
    running ??= (async () => {
      await load();
      let sources: Sources | null = null;
      const failed = (what: string) => (error: unknown) => log(`${what} failed (${error instanceof Error ? error.message : "error"})`);
      if (options.on) await addNew().then(read => { sources = read; }).catch(failed("this round"));
      if (state.checkedAt === null || now() - state.checkedAt >= FEED_RULES.checkEveryMs) {
        state.checkedAt = now();
        await checkPublic(sources ?? await read()).catch(failed("the check of the public file"));
      }
      await checkStale();
      if (!closed) await options.store.save(state);
    })().catch(error => log(`a round failed (${error instanceof Error ? error.message : "error"})`)).finally(() => { running = null; });
    return running;
  }

  const timers = options.timers === false ? [] : [setTimeout(() => void tick(), FEED_RULES.firstMs), setInterval(() => void tick(), FEED_RULES.everyMs)];
  for (const timer of timers) timer.unref?.();
  /** one row for the admin's health page */
  function status() {
    const missing = Object.values(state.missing).filter(mark => mark.incident).length, old = WATCHED.filter(id => now() - (state.okAt[id] ?? now()) > FEED_RULES.staleAfterMs);
    return { bad: missing > 0 || old.length > 0, value: !loaded ? "not checked yet" : missing ? `${missing} missing` : old.length ? "stuck" : options.on ? "current" : "job off",
      detail: old.length ? `not usable for a day: ${old.join(", ")}` : `${additions.length} added by the job`, at: loaded ? state.okAt["the public file"] ?? null : null };
  }
  return { serve, tick, status, close() { closed = true; for (const timer of timers) clearInterval(timer); } };
}
export type ModelFeed = ReturnType<typeof createModelFeed>;
