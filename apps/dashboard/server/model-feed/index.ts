// dusk.bot/releases/models.json kept current by itself (docs/model-feed.md): an hourly job adds the models the official
// lists agree on, and a check of the public file tells the owner when one is missing all the same
import type { IncomingMessage, ServerResponse } from "node:http";
import { parseDuskModels } from "../../../../server/model-catalog/dusk-models.ts";
import type { IncidentInput } from "../incidents/index.ts";
import { ENGINES, judge, type Verdict } from "./judge.ts";
import { FILE_BYTES, overlay, pickerOf, skipped, type Addition } from "./overlay.ts";
import { createSources, readCapped, stampOf, type Sources } from "./sources.ts";
import { additionKey, emptyState, type FeedState, type Mark, type ModelFeedStore } from "./store.ts";

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
export const MODEL_FILE = "/releases/models.json";
export const FEED_RULES = {
  everyMs: HOUR,
  firstMs: 2 * MINUTE,
  /** one source is often a few hours behind the other on launch day */
  unsureAfterMs: 6 * HOUR,
  /** sightings are repeated this long, so a crash before the first email still leads to one; then never again */
  tellForMs: DAY,
  missingAfterMs: 6 * HOUR,
  staleAfterMs: DAY,
  siteFreshMs: 15_000,
  /** an app gives up on the file after 10 seconds */
  storeWaitMs: 4_000,
  storeWriteMs: 30_000,
} as const;

const SOURCES = ["models.dev", ...new Set(Object.values(ENGINES).flatMap(rule => rule.pages))], WATCHED = [...SOURCES, "the public file"];

export interface ModelFeedOptions {
  store: ModelFeedStore;
  /** the site beside this service, whose file is the base */
  siteUpstream: string;
  /** what the apps ask: the public address of the file */
  publicFile: string;
  /** DUSK_MODEL_FEED=off: nothing more is added; what was added stays served and the check of the public file stays */
  on: boolean;
  incidents: { report(input: IncidentInput): string | null; recovered(id: string, note: string): Promise<boolean> } | null;
  now?: () => number;
  fetch?: typeof fetch;
  timers?: boolean;
  log?: (line: string) => void;
}

function inTime<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([work, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("the store did not answer in time")), ms); })]).finally(() => clearTimeout(timer));
}
const dateOf = (text: string): number | null => { try { const doc = parseDuskModels(JSON.parse(text)); return doc && Date.parse(doc.updatedAt); } catch { return null; } };

export function createModelFeed(options: ModelFeedOptions) {
  const now = options.now ?? Date.now, fetcher = options.fetch ?? fetch;
  const log = options.log ?? ((line: string) => console.warn(`model feed: ${line}`));
  const read = createSources(fetcher);
  // `known`: the additions here are the stored ones; `loaded`: the state was read once and lives here since
  let additions: Addition[] = [], state: FeedState = emptyState(), loading: Promise<void> | null = null, loaded = false, known = false;
  let site: { at: number; text: string } | null = null, asking: Promise<string> | null = null;
  let made: { from: string; additions: Addition[]; text: string; etag: string } | null = null;
  let running: Promise<void> | null = null, closed = false, failing: Record<string, string> = {}, awayUntil = 0, siteTrouble = "";

  function load(): Promise<void> {
    if (known) return Promise.resolve();
    // while the store is away, not every app that asks waits for it
    if (!loading && now() < awayUntil) return Promise.reject(new Error("the store is away"));
    loading ??= inTime(options.store.load(), FEED_RULES.storeWaitMs).catch((error: unknown) => { awayUntil = now() + FEED_RULES.siteFreshMs; throw error; }).then(held => {
      additions = held.additions; known = true;
      if (loaded) return;
      state = held.state; loaded = true;
      for (const id of WATCHED) state.okAt[id] ??= now();
    }).finally(() => { loading = null; });
    return loading;
  }

  async function fetchFile(url: string): Promise<string> {
    const response = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(5_000), headers: { accept: "application/json", "user-agent": "dusk bot model list" } });
    if (response.status !== 200) { void response.body?.cancel().catch(() => {}); throw new Error(`http ${response.status}`); }
    return readCapped(response, FILE_BYTES);
  }
  /** the site's own file. while it cannot be read, is no model list or is older than one served before, that one stands: a site
   * put back to an earlier day takes no model away */
  function siteFile(fresh = false): Promise<string> {
    if (!fresh && site && now() - site.at < FEED_RULES.siteFreshMs) return Promise.resolve(site.text);
    asking ??= fetchFile(new URL(MODEL_FILE, options.siteUpstream).href).then(text => {
      const date = dateOf(text), newest = state.site === null ? null : dateOf(state.site);
      if (date === null) throw new Error("it is not a model list");
      if (newest !== null && date < newest) throw new Error(`it is from ${new Date(date).toISOString()}, older than the one of ${new Date(newest).toISOString()}`);
      // a slip of the pen in the date must not outrank every later edit
      if (state.site !== text && date <= now() + DAY) { state.site = text; void inTime(options.store.save(state), FEED_RULES.storeWriteMs).catch(() => {}); }
      siteTrouble = "";
      site = { at: now(), text };
      return text;
    }).catch((error: unknown) => {
      const stands = site?.text ?? state.site, why = error instanceof Error ? error.message : "error";
      if (stands === null) throw error;
      if (why !== siteTrouble) log(`the site's file is not used (${why}); the last good one stands`);
      siteTrouble = why;
      site = { at: now(), text: stands };
      return stands;
    }).finally(() => { asking = null; });
    return asking;
  }
  function composed(from: string) {
    if (made?.from !== from || made.additions !== additions) {
      const { text, left } = overlay(from, additions)!;
      if (left.length) log(`left out, the file would not hold up with ${left.map(additionKey).join(", ")}`);
      made = { from, additions, text, etag: `W/"mf-${stampOf(text)}"` };
    }
    return made;
  }
  async function current() {
    await load();
    return composed(await siteFile());
  }

  /** answers the file. an app replaces its list with any valid one, also a shorter one, so this never falls back to the site's
   * bare copy: the last good text, or 503 and the app keeps what it has. ?base asks for the bare copy (a site deploy) */
  async function serve(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    if ((req.method !== "GET" && req.method !== "HEAD") || req.url?.endsWith("?base")) return false;
    const answer = await current().catch((error: unknown) => {
      log(`${made ? "the last good file" : "503"} is served (${error instanceof Error ? error.message : "error"})`);
      return made;
    });
    if (!answer) {
      res.writeHead(503, { "cache-control": "no-store", "content-type": "text/plain; charset=utf-8", "retry-after": "60" });
      res.end(req.method === "HEAD" ? undefined : "The model list cannot be read right now.");
      return true;
    }
    const { text, etag } = answer, headers = { "cache-control": "no-cache", etag };
    if (String(req.headers["if-none-match"] ?? "").split(",").some(tag => tag.trim() === etag)) { res.writeHead(304, headers); res.end(); return true; }
    res.writeHead(200, { ...headers, "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(text), "x-content-type-options": "nosniff", "x-robots-tag": "noindex" });
    res.end(req.method === "HEAD" ? undefined : text);
    return true;
  }

  const keyOf = (about: string) => `${about}-${state.closed[about] ?? 0}`;
  const close = async (about: string, mark: Mark, note: string) => {
    if (mark.incidentId) await options.incidents?.recovered(mark.incidentId, note).catch(() => false);
    state.closed[about] = (state.closed[about] ?? 0) + 1;
  };
  const tell = (name: string, message: string, key: string) => options.incidents?.report({ source: "ops", name, message, key }) ?? null;

  function noteSources(sources: Sources, verdict: Verdict) {
    const failed = { ...sources.failed, ...verdict.broken }, at = now();
    failing = failed;
    for (const id of SOURCES) if (!failed[id]) state.okAt[id] = at;
    for (const [id, why] of Object.entries(failed)) log(`${id} could not be used (${why})`);
  }

  async function addNew(): Promise<Sources> {
    const [text, sources] = await Promise.all([siteFile(true), read()]);
    const doc = parseDuskModels(JSON.parse(overlay(text, additions)!.text))!;
    const verdict = judge(doc.engines, sources, now());
    noteSources(sources, verdict);
    const rowOf = (engine: string, id: string) => doc.engines[engine]?.models.find(row => row.id === id);
    const held = new Set<string>([...additions.map(additionKey), ...skipped(text)]);
    const fresh = verdict.certain.filter(item => { const row = rowOf(item.engine, item.row.id); return !held.has(additionKey(item)) && (!row || (item.row.minVersion && !row.minVersion)); })
      .map((item): Addition => ({ engine: item.engine, row: item.row, released: item.released, addedAt: now() }));
    const left = overlay(text, [...additions, ...fresh])!.left, sound = fresh.filter(item => !left.includes(item));
    if (sound.length) {
      // a write that failed may still have landed, and another run may have written first: what is stored stands
      known = false;
      await inTime(options.store.add(sound), FEED_RULES.storeWriteMs);
      // a read that began before the write does not know them
      await loading?.catch(() => {});
      known = false;
      additions = [...additions, ...sound];
      await load();
      log(`added ${sound.map(additionKey).join(", ")}`);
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
      state.stale ??= { incidentId: null };
      state.stale.incidentId = tell("the model list job is stuck", `not usable for a day: ${old.map(id => failing[id] ? `${id} (${failing[id]})` : id).join(", ")}. new models from there are not added until it works again`, keyOf("model-feed-stale")) ?? state.stale.incidentId;
    } else if (state.stale) {
      await close("model-feed-stale", state.stale, "every source of the model list is read again.");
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
      if (now() - mark.since < FEED_RULES.missingAfterMs) continue;
      mark.incident ??= { incidentId: null };
      mark.incident.incidentId = tell("a new model is missing", missing.get(`${engine}:${row.id}`)!, keyOf(`model-missing-${engine}-${row.id}`)) ?? mark.incident.incidentId;
    }
    for (const [key, mark] of Object.entries(state.missing)) {
      const engine = key.slice(0, key.indexOf(":")), id = key.slice(engine.length + 1);
      if (missing.has(key) || !(skip.has(key) || doc.engines[engine]?.models.some(row => row.id === id))) continue;
      if (mark.incident) await close(`model-missing-${engine}-${id}`, mark.incident, `${id} is in the model list now.`);
      delete state.missing[key];
    }
  }

  /** one round: the job, then the check, each failing on its own */
  function tick(): Promise<void> {
    running ??= (async () => {
      // another process may have added one since
      const was = known;
      known = false;
      await load().catch((error: unknown) => { if (!loaded) throw error; known = was; });
      let sources: Sources | null = null;
      const failed = (what: string) => (error: unknown) => log(`${what} failed (${error instanceof Error ? error.message : "error"})`);
      if (options.on) await addNew().then(read => { sources = read; }).catch(failed("this round"));
      await (async () => checkPublic(sources ?? await read()))().catch(failed("the check of the public file"));
      await checkStale();
      if (!closed) await inTime(options.store.save(state), FEED_RULES.storeWriteMs);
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
