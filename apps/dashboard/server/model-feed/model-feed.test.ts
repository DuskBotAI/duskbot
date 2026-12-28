import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { curateModelCatalog, parseDuskModels } from "../../../../server/model-catalog/dusk-models.ts";
import { createDashboardApp } from "../app.ts";
import { memoryMailer } from "../auth/mail.ts";
import { emailConfig } from "../email/templates.ts";
import { createIncidents } from "../incidents/index.ts";
import { memoryIncidentStore } from "../incidents/store.ts";
import { createModelFeed, MODEL_FILE } from "./index.ts";
import { claudeFloor, droidRows, ENGINES, judge, names, placeOf } from "./judge.ts";
import { overlay, pickerOf, type Addition } from "./overlay.ts";
import { MODELS_DEV, PAGES, readDevLists, type Sources } from "./sources.ts";
import { memoryModelFeedStore } from "./store.ts";

const HOUR = 3_600_000, DAY = 24 * HOUR, START = Date.parse("2026-12-22T09:00:00Z");
const SITE = "http://127.0.0.1:9", PUBLIC = `https://dusk.test${MODEL_FILE}`;

type Row = Record<string, unknown>;
const row = (id: string, name: string, released: string, context = 1_000_000, extra: Row = {}): Row =>
  ({ id, name, release_date: released, tool_call: true, modalities: { input: ["text"], output: ["text"] }, limit: { context, output: 128_000 }, ...extra });
const provider = (...rows: Row[]) => ({ models: Object.fromEntries(rows.map(item => [item.id as string, item])) });
function world() {
  return {
    dev: {
      anthropic: provider(row("claude-opus-5-5", "Claude Opus 5.5", "2026-09-22"), row("claude-sonnet-5-5", "Claude Sonnet 5.5", "2026-09-28"), row("claude-haiku-5-5", "Claude Haiku 5.5", "2026-10-07")),
      openai: provider(row("gpt-6-sol", "GPT-6 Sol", "2026-09-22"), row("gpt-6.2-sol", "GPT-6.2 Sol", "2026-11-17"), row("gpt-6.3-astra-healthcare", "GPT-6.3 Astra Healthcare", "2026-12-11")),
      google: provider(row("gemini-2.5-pro", "Gemini 2.5 Pro", "2025-06-17"), row("gemini-3.6-flash", "Gemini 3.6 Flash", "2026-07-21"), row("gemini-3.8-flash", "Gemini 3.8 Flash", "2026-09-02")),
      xai: provider(row("grok-4.7", "Grok 4.7", "2026-09-21", 500_000), row("grok-4.6", "Grok 4.6", "2026-08-12", 500_000), row("grok-4.5", "Grok 4.5", "2026-07-08", 500_000)),
      minimax: provider(row("MiniMax-M4", "MiniMax-M4", "2026-12-03"), row("MiniMax-M3", "MiniMax-M3", "2026-06-01"), row("MiniMax-M3.1-Flash", "MiniMax-M3.1-Flash", "2026-10-19")),
    } as Record<string, { models: Record<string, Row> }>,
    pages: {
      "claude-api": "| Claude API ID | `claude-opus-5-5` | `claude-sonnet-5-5` | `claude-haiku-5-5` |\n| [Claude Opus 5.5](https://x/models/opus-5-5) | 1M tokens | 128K tokens |\n",
      "claude-code": "Opus 5.5, Sonnet 5.5 and Haiku 5.5.\n",
      openai: "- [GPT-6 Sol](/api/docs/models/gpt-6-sol.md)\n",
      codex: "codex -m gpt-6.2-sol or `gpt-6-sol`\n",
      gemini: "*   *Model code* `gemini-3.8-flash`\n",
      grok: "| grok-4.7 (< 200k prompt tokens) | 500k | $2.00 |\n| grok-4.20-0309-reasoning (< 200k prompt tokens) | 1M | $1 |\n",
      minimax: "<td>MiniMax-M4</td>\n<td>MiniMax-M3.1-Flash</td>\n",
      droid: "| Model | Model ID | Multiplier |\n| Claude Opus 5.5 | `claude-opus-5-5` | 1.6× |\n| GPT-6.2 Sol | `gpt-6.2-sol` | 0.8× |\n| Grok 4.7 | `grok-4.7` | 0.8× |\n",
    } as Record<string, string>,
  };
}
const siteDoc = () => ({
  schema: 1, updatedAt: "2026-12-12T12:00:00.000Z", codex: { auto: true, blocked: ["0.160.1"] },
  engines: {
    codex: { models: [{ id: "gpt-6.2-sol", label: "GPT-6.2 Sol" }, { id: "gpt-6-sol", label: "GPT-6 Sol" }] },
    claude: { models: [{ id: "claude-opus-5-5", label: "Claude Opus 5.5", contextWindow: 1_000_000 }, { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" }, { id: "claude-haiku-5-5", label: "Claude Haiku 5.5" }] },
    grok: { models: [{ id: "grok-4.7", label: "Grok 4.7", contextWindow: 500_000 }] },
    gemini: { models: [{ id: "gemini-3.8-flash", label: "Gemini 3.8 Flash" }, { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" }] },
    minimax: { models: [{ id: "MiniMax-M3.1-Flash", label: "MiniMax M3.1 Flash" }, { id: "MiniMax-M4", label: "MiniMax M4", add: true }] },
    droid: { models: [{ id: "claude-opus-5-5", label: "Claude Opus 5.5" }, { id: "gpt-6.2-sol", label: "GPT-6.2 Sol", add: true }, { id: "grok-4.7", label: "Grok 4.7" }] },
  },
});
function launch(w: ReturnType<typeof world>) {
  w.dev.anthropic!.models["claude-opus-5-6"] = row("claude-opus-5-6", "Claude Opus 5.6", "2026-12-21");
  w.pages["claude-api"] += "| Claude API ID | `claude-opus-5-6` |\n| [Claude Opus 5.6](https://x/models/opus-5-6) | 1M tokens | 128K tokens |\n";
  w.pages["claude-code"] += "Use Claude Code v2.1.354 or later with Opus 5.6 and Sonnet 5.6. Run `claude update` to upgrade.\n";
}

function setup(w = world(), over: { on?: boolean; store?: ReturnType<typeof memoryModelFeedStore>; publicFile?: () => string | null } = {}) {
  const h = { now: START, siteText: JSON.stringify(siteDoc(), null, 2), siteUp: true, w, broken: {} as Record<string, () => Response | Promise<Response>>, logs: [] as string[], asked: null as ReturnType<typeof createModelFeed> | null };
  const store = over.store ?? memoryModelFeedStore();
  const reports: Array<{ name: string; message: string; key: string }> = [], recovered: string[] = [];
  const byPage = new Map(Object.entries(PAGES).map(([id, url]) => [url as string, id]));
  const fetcher = vi.fn(async (input: unknown) => {
    const url = String(input);
    if (url === `${SITE}${MODEL_FILE}`) { if (!h.siteUp) throw new Error("refused"); return new Response(h.siteText); }
    if (url === PUBLIC) { const text = over.publicFile ? over.publicFile() : (await ask(h.asked ?? feed)).body ?? h.siteText; return text === null ? new Response("", { status: 502 }) : new Response(text); }
    const id = url === MODELS_DEV ? "models.dev" : byPage.get(url);
    if (!id) throw new Error(`unexpected ${url}`);
    if (h.broken[id]) return h.broken[id]!();
    return new Response(id === "models.dev" ? JSON.stringify(h.w.dev) : h.w.pages[id]);
  }) as unknown as typeof fetch;
  const start = () => createModelFeed({ store, siteUpstream: SITE, publicFile: PUBLIC, on: over.on ?? true, timers: false, now: () => h.now, fetch: fetcher, log: line => { h.logs.push(line); },
    incidents: { report: input => { reports.push({ name: input.name!, message: input.message!, key: input.key! }); return input.key!; }, recovered: async id => { recovered.push(id); return true; } } });
  let feed = start();
  return { h, store, reports, recovered, fetcher, get feed() { return feed; }, restart() { feed = start(); return feed; } };
}
async function ask(feed: ReturnType<typeof createModelFeed>, headers: Record<string, string> = {}, method = "GET") {
  const got = { status: 0, headers: {} as Record<string, unknown>, body: undefined as string | undefined };
  const res = { headersSent: false, writeHead(status: number, more: Record<string, unknown>) { got.status = status; got.headers = more; }, end(body?: string) { got.body = body; } };
  const served = await feed.serve({ method, headers } as never, res as never);
  return { served, ...got };
}
/** the file is the site's own, with nothing added */
const bare = async (t: ReturnType<typeof setup>) => { const { body } = await ask(t.feed); return body === t.h.siteText; };
const idsOf = (text: string, engine: string) => parseDuskModels(JSON.parse(text))!.engines[engine]!.models.map(item => item.id);

describe("the job", () => {
  it("adds a model both sources name to the served file and so to the picker, with no code change", async () => {
    const t = setup();
    await t.feed.tick();
    expect(await bare(t)).toBe(true);
    launch(t.h.w);
    t.h.now += HOUR;
    await t.feed.tick();
    const { body, headers } = await ask(t.feed);
    const doc = parseDuskModels(JSON.parse(body!))!;
    expect(doc.engines.claude!.models[0]).toEqual({ id: "claude-opus-5-6", label: "Claude Opus 5.6", add: true, contextWindow: 1_000_000, minVersion: "2.1.354" });
    expect(doc.engines.claude!.models.slice(1).map(item => item.id)).toEqual(["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]);
    const engineList = { default: "claude-sonnet-5-5", options: [{ id: "claude-opus-5-5", label: "x" }, { id: "claude-sonnet-5-5", label: "y" }] };
    const picker = curateModelCatalog(engineList, doc.engines.claude);
    expect(picker.options.map(option => option.label)).toEqual(["Claude Opus 5.6", "Claude Opus 5.5", "Claude Sonnet 5.5"]);
    expect(picker.default).toBe("claude-sonnet-5-5");
    expect(doc.updatedAt).toBe("2026-12-12T12:00:01.000Z");
    expect(doc.codex).toEqual({ auto: true, blocked: ["0.160.1"] });
    expect(headers["cache-control"]).toBe("no-cache");
    expect(t.reports).toEqual([]);
  });

  it.each([
    ["codex", "gpt-7-sol", "GPT-7 Sol", "openai", "codex", "`gpt-7-sol`"],
    ["grok", "grok-5", "Grok 5", "xai", "grok", "| grok-5 (< 200k prompt tokens) | 1M | $2.00 |"],
    ["gemini", "gemini-4-carbon", "Gemini 4 Carbon", "google", "gemini", "`gemini-4-carbon`"],
    ["minimax", "MiniMax-M5", "MiniMax-M5", "minimax", "minimax", "<td>MiniMax-M5</td>"],
    ["droid", "gpt-7-sol", "GPT-7 Sol", "openai", "droid", "| GPT-7 Sol | `gpt-7-sol` | 1× |"],
  ])("adds a new %s model", async (engine, id, name, vendor, page, line) => {
    const t = setup();
    t.h.w.dev[vendor]!.models[id] = row(id, name, "2026-12-21");
    t.h.w.pages[page] += `${line}\n`;
    await t.feed.tick();
    const doc = parseDuskModels(JSON.parse((await ask(t.feed)).body!))!;
    expect(doc.engines[engine]!.models.map(item => item.id)).toContain(id);
    // Codex offers what its own account may use: its new model is named, never pushed
    expect(pickerOf(doc, engine).includes(id)).toBe(true);
    expect(doc.engines[engine]!.models.find(item => item.id === id)!.add).toBe(ENGINES[engine]!.add ? true : undefined);
  });

  const big = "x".repeat(3 * 1024 * 1024);
  it.each<[string, string, () => Response | Promise<Response>]>([
    ["is down", "models.dev", () => { throw new Error("getaddrinfo"); }],
    ["answers 500", "claude-api", () => new Response("oops", { status: 500 })],
    ["is empty", "models.dev", () => new Response("")],
    ["is empty json", "models.dev", () => new Response("{}")],
    ["is not json", "models.dev", () => new Response("<html>")],
    ["lost its models", "models.dev", () => new Response(JSON.stringify({ anthropic: { models: {} } }))],
    ["is huge", "claude-api", () => new Response(big)],
    ["is an error page", "claude-api", () => new Response("Just a moment...")],
    ["moved to another host", "claude-api", () => new Response(null, { status: 302, headers: { location: "https://evil.test/models.md" } })],
    ["does not name the model in Claude Code", "claude-code", () => new Response("Opus 5.5 only")],
  ])("changes nothing when a source %s", async (_what, id, answer) => {
    const t = setup();
    launch(t.h.w);
    t.h.broken[id] = answer;
    await t.feed.tick();
    expect(await bare(t)).toBe(true);
    expect((await t.store.load()).additions).toEqual([]);
    delete t.h.broken[id];
    t.h.now += HOUR;
    await t.feed.tick();
    expect(await bare(t)).toBe(false);
  });

  it("follows a vendor's redirect between its own hosts", async () => {
    const t = setup();
    launch(t.h.w);
    const real = t.fetcher as unknown as ReturnType<typeof vi.fn>, was = real.getMockImplementation() as (input: unknown, init: unknown) => Promise<Response>;
    real.mockImplementation(async (input: unknown, init: unknown) => String(input) === "https://docs.x.ai/new.md" ? new Response(t.h.w.pages.grok) : was(input, init));
    t.h.broken.grok = () => new Response(null, { status: 307, headers: { location: "https://docs.x.ai/new.md" } });
    await t.feed.tick();
    expect((await t.store.load()).state.okAt.grok).toBe(START);
    expect(t.h.logs.join()).not.toContain("grok could not");
  });

  it("takes the vendor's other spelling of a model for the same one", async () => {
    const t = setup();
    t.h.w.dev.anthropic!.models["claude-opus-5.5"] = row("claude-opus-5.5", "Claude Opus 5.5", "2026-12-20");
    t.h.w.pages["claude-api"] += "| Claude API ID | `claude-opus-5.5` |\n";
    await t.feed.tick();
    // two spellings of a new one in the same round
    launch(t.h.w);
    t.h.w.dev.anthropic!.models["claude-opus-5.6"] = row("claude-opus-5.6", "Claude Opus 5.6", "2026-12-21");
    t.h.w.pages["claude-api"] += "| Claude API ID | `claude-opus-5.6` |\n";
    t.h.now += HOUR;
    await t.feed.tick();
    expect(idsOf((await ask(t.feed)).body!, "claude").filter(id => /opus-5.6/.test(id))).toHaveLength(1);
    expect(t.reports).toEqual([]);
  });

  it("asks the owner when Factory spells a model another way, since Droid needs its exact id", async () => {
    const t = setup();
    t.h.w.pages.droid += "| Claude Opus 5.5 | `claude-opus-5.5` | 1.6× |\n";
    await t.feed.tick();
    t.h.now += 7 * HOUR;
    await t.feed.tick();
    expect(t.reports.map(item => item.key)).toEqual([expect.stringContaining("droid:claude-opus-5.5")]);
  });

  it("refuses more new models at once than a launch day has", async () => {
    const t = setup();
    for (let i = 1; i <= 9; i++) { t.h.w.dev.xai!.models[`grok-5.${i}`] = row(`grok-5.${i}`, `Grok 5.${i}`, "2026-12-21"); t.h.w.pages.grok += `| grok-5.${i} (x) | 1M | $1 |\n`; }
    await t.feed.tick();
    expect(await bare(t)).toBe(true);
  });

  it("never takes a model away again, also after a restart or an outage of every source", async () => {
    const t = setup();
    launch(t.h.w);
    await t.feed.tick();
    const before = (await ask(t.feed)).body;
    t.h.w = world();
    t.h.now += HOUR;
    await t.feed.tick();
    expect((await ask(t.feed)).body).toBe(before);
    for (const id of ["models.dev", ...Object.keys(PAGES)]) t.h.broken[id] = () => new Response("", { status: 503 });
    t.restart();
    t.h.now += HOUR;
    await t.feed.tick();
    expect((await ask(t.feed)).body).toBe(before);
  });

  it("two runs at once end with one row and the first one's time", async () => {
    const store = memoryModelFeedStore(), a = setup(world(), { store }), b = setup(world(), { store });
    launch(a.h.w); launch(b.h.w);
    b.h.now += 5_000;
    await Promise.all([a.feed.tick(), b.feed.tick()]);
    expect((await store.load()).additions).toHaveLength(1);
    a.h.now += HOUR; b.h.now += HOUR;
    await Promise.all([a.feed.tick(), b.feed.tick()]);
    expect((await ask(a.feed)).body).toBe((await ask(b.feed)).body);
  });

  it("adds nothing when it is switched off, or the owner said no to a model", async () => {
    const off = setup(world(), { on: false });
    launch(off.h.w);
    await off.feed.tick();
    expect(await bare(off)).toBe(true);
    expect((await off.store.load()).additions).toEqual([]);
    const t = setup();
    launch(t.h.w);
    t.h.siteText = JSON.stringify({ ...siteDoc(), feed: { skip: ["claude:claude-opus-5-6"] } });
    await t.feed.tick();
    expect(await bare(t)).toBe(true);
    t.h.now += 2 * DAY;
    await t.feed.tick();
    expect(t.reports).toEqual([]);
  });

  it("gives an existing row only the engine release it needs", async () => {
    const t = setup();
    launch(t.h.w);
    const doc = siteDoc() as unknown as { engines: Record<string, { models: Row[] }> };
    doc.engines.claude!.models.unshift({ id: "claude-opus-5-6", label: "Opus, our name", add: true });
    t.h.siteText = JSON.stringify(doc);
    await t.feed.tick();
    expect(parseDuskModels(JSON.parse((await ask(t.feed)).body!))!.engines.claude!.models[0]).toEqual({ id: "claude-opus-5-6", label: "Opus, our name", add: true, minVersion: "2.1.354" });
  });
});

describe("the served file", () => {
  const addition: Addition = { engine: "claude", row: { id: "claude-opus-5-6", label: "Claude Opus 5.6", add: true }, released: "2026-12-21", addedAt: START };

  const made = (text: string, additions: Addition[]) => overlay(text, additions)?.text;

  it("is one second newer than the site's own copy, so a later edit by hand is newer still", () => {
    expect(JSON.parse(made(JSON.stringify(siteDoc()), [addition])!).updatedAt).toBe("2026-12-12T12:00:01.000Z");
    expect(JSON.parse(made(JSON.stringify(siteDoc()), [addition, { ...addition, row: { id: "claude-opus-5-7", label: "Claude Opus 5.7", add: true }, addedAt: START + 30 * DAY }])!).updatedAt).toBe("2026-12-12T12:00:01.000Z");
  });

  it("is the site's own bytes once the site has the model, and nothing when the site's file is no model list", () => {
    const doc = siteDoc() as unknown as { engines: Record<string, { models: Row[] }> };
    doc.engines.claude!.models.unshift({ id: "claude-opus-5-6", label: "Claude Opus 5.6", add: true });
    expect(made(JSON.stringify(doc), [addition])).toBe(JSON.stringify(doc));
    for (const text of ["", "{", "[]", JSON.stringify({ schema: 2, updatedAt: "2026-12-12T12:00:00.000Z", engines: {} })]) expect(overlay(text, [addition])).toBeNull();
  });

  it("leaves out only the addition that does not hold up", () => {
    const bad = { ...addition, row: { id: "bad id", label: "x", add: true as const } }, big = { ...addition, engine: "e".repeat(300_000) };
    const out = overlay(JSON.stringify(siteDoc()), [bad, big, addition])!;
    expect(idsOf(out.text, "claude")[0]).toBe("claude-opus-5-6");
    expect(out.left.map(item => item.row.id).sort()).toEqual(["bad id", "claude-opus-5-6"]);
  });

  it("never gets shorter while the site or the store is away: the last good text, and 503 before there is one", async () => {
    const t = setup();
    launch(t.h.w);
    await t.feed.tick();
    const good = (await ask(t.feed)).body!;
    for (const text of ["<html>", "{}", good.slice(0, 500)]) {
      t.h.siteText = text;
      t.h.now += 20_000;
      expect(await ask(t.feed)).toMatchObject({ status: 200, body: good });
    }
    t.h.siteText = JSON.stringify(siteDoc());
    t.h.siteUp = false;
    t.h.now += 20_000;
    expect(await ask(t.feed)).toMatchObject({ status: 200, body: good });
    t.restart();
    expect(await ask(t.feed)).toMatchObject({ status: 200, body: good });
    const first = setup();
    first.h.siteUp = false;
    expect(await ask(first.feed)).toMatchObject({ served: true, status: 503 });
    t.h.siteUp = true;
    t.restart();
    const load = t.store.load;
    t.store.load = async () => { throw new Error("mongo is away"); };
    expect(await ask(t.feed)).toMatchObject({ served: true, status: 503 });
    t.store.load = load;
    t.h.now += 20_000;
    expect(idsOf((await ask(t.feed)).body!, "claude")[0]).toBe("claude-opus-5-6");
  });

  it("does not make apps or the job wait for a store that hangs", async () => {
    const t = setup(), load = vi.fn(() => new Promise<never>(() => {}));
    t.store.load = load;
    vi.useFakeTimers();
    try {
      const answer = ask(t.feed);
      await vi.advanceTimersByTimeAsync(4_000);
      expect(await answer).toMatchObject({ served: true, status: 503 });
      expect(await ask(t.feed)).toMatchObject({ served: true, status: 503 });
      expect(load).toHaveBeenCalledTimes(1);
      t.h.now += 20_000;
      const round = t.feed.tick();
      await vi.advanceTimersByTimeAsync(4_000);
      await round;
      expect(load).toHaveBeenCalledTimes(2);
    } finally { vi.useRealTimers(); }
  });

  it("keeps the newest list the site had when the site goes back to an earlier one, also after a restart", async () => {
    const t = setup(), newer = siteDoc();
    newer.updatedAt = "2026-12-20T12:00:00.000Z";
    newer.engines.claude.models.unshift({ id: "claude-fable-9", label: "Claude Fable 9" });
    t.h.siteText = JSON.stringify(newer);
    await t.feed.tick();
    const good = (await ask(t.feed)).body!;
    t.h.siteText = JSON.stringify(siteDoc());
    for (let n = 0; n < 3; n++) { t.h.now += 20_000; expect((await ask(t.feed)).body).toBe(good); }
    expect(t.h.logs.filter(line => line.includes("older than"))).toHaveLength(1);
    t.restart();
    expect((await ask(t.feed)).body).toBe(good);
    // a date a year ahead is a slip: the list counts, its date does not
    t.h.siteText = JSON.stringify({ ...newer, updatedAt: "2027-12-20T12:00:00.000Z" });
    t.h.now += 20_000;
    expect(idsOf((await ask(t.feed)).body!, "claude")).toContain("claude-fable-9");
    // a later date is an edit, also one that takes a model away
    t.h.siteText = JSON.stringify({ ...siteDoc(), updatedAt: "2026-12-21T12:00:00.000Z" });
    t.h.now += 20_000;
    expect(idsOf((await ask(t.feed)).body!, "claude")).not.toContain("claude-fable-9");
  });

  it("does not lose a new model to an app that asks while it is written", async () => {
    const t = setup(), { add, load } = t.store;
    launch(t.h.w);
    let asked: Promise<unknown> = Promise.resolve();
    t.store.add = async items => {
      const before = await load();
      let end = () => {};
      t.store.load = () => new Promise(resolve => { end = () => resolve(before); });
      asked = ask(t.feed);
      t.store.load = load;
      await add(items);
      setTimeout(end, 5);
    };
    await t.feed.tick();
    await asked;
    expect(idsOf((await ask(t.feed)).body!, "claude")[0]).toBe("claude-opus-5-6");
  });

  it("has a model whose write failed on the way back, and one another process added", async () => {
    const t = setup(), add = t.store.add, load = t.store.load;
    launch(t.h.w);
    t.store.add = async items => { await add(items); t.store.load = async () => { throw new Error("gone"); }; throw new Error("timed out"); };
    await t.feed.tick();
    t.store.add = add; t.store.load = load;
    t.h.now += 20_000;
    expect(idsOf((await ask(t.feed)).body!, "claude")[0]).toBe("claude-opus-5-6");
    await t.store.add([{ ...addition, engine: "grok", row: { id: "grok-5", label: "Grok 5", add: true } }]);
    t.h.now += HOUR;
    await t.feed.tick();
    expect(idsOf((await ask(t.feed)).body!, "grok")).toContain("grok-5");
  });

  it("keeps what was added when the job is switched off, until the owner skips it", async () => {
    const t = setup(world(), { on: false });
    await t.store.add([addition]);
    expect(idsOf((await ask(t.feed)).body!, "claude")[0]).toBe("claude-opus-5-6");
    t.h.siteText = JSON.stringify({ ...siteDoc(), feed: { skip: ["claude:claude-opus-5-6"] } });
    t.h.now += 20_000;
    expect(await bare(t)).toBe(true);
  });

  it("answers 304 to its own tag, no body to HEAD, and changes its tag with the site's file", async () => {
    const t = setup();
    launch(t.h.w);
    await t.feed.tick();
    const first = await ask(t.feed), etag = String(first.headers.etag);
    expect(await ask(t.feed, { "if-none-match": `W/"old", ${etag}` })).toMatchObject({ served: true, status: 304, body: undefined });
    expect(await ask(t.feed, {}, "HEAD")).toMatchObject({ status: 200, body: undefined });
    expect((await ask(t.feed, {}, "POST")).served).toBe(false);
    t.h.siteText = JSON.stringify({ ...siteDoc(), updatedAt: "2027-01-05T00:00:00.000Z" });
    t.h.now += 20_000;
    expect((await ask(t.feed)).headers.etag).not.toBe(etag);
  });
});

describe("what the owner hears", () => {
  async function mails(run: (t: ReturnType<typeof setup>, live: { restart(): Promise<void>; wait(): Promise<void> }) => Promise<void>, w = world(), over: Parameters<typeof setup>[1] = {}) {
    const mailer = memoryMailer(), store = memoryIncidentStore(), t = setup(w, over), at = () => t.h.now;
    const make = () => createIncidents({ env: "production", store, to: () => ["owner@qa.dusk.test"], mailers: [mailer], email: emailConfig({}, { publicUrl: "https://dusk.test", pageBase: "" }), panelUrl: "https://dusk.test/admin/health", mail: true, timers: false, now: at });
    let incidents = make();
    const feedStore = t.store;
    let feed: ReturnType<typeof createModelFeed>;
    const open = () => { feed = createModelFeed({ store: feedStore, siteUpstream: SITE, publicFile: PUBLIC, on: over.on ?? true, timers: false, now: at, fetch: t.fetcher, log: () => {}, incidents: { report: input => incidents.report(input), recovered: (id, note) => incidents.recovered(id, note) } }); t.h.asked = feed; };
    open();
    await run(t, {
      async restart() { await incidents.close(); incidents = make(); await incidents.load(); open(); },
      async wait() { t.h.now += HOUR; await feed.tick(); await incidents.flushNew(); await incidents.tick(); },
    });
    return mailer.outbox.map(mail => mail.subject + mail.text);
  }

  it("is one email for a model that is not certain, across hourly runs, a restart and weeks", async () => {
    const w = world();
    w.dev.openai!.models["gpt-7-nova"] = row("gpt-7-nova", "GPT-7 Nova", "2026-12-21");
    w.pages.codex += "`gpt-7-nova`\n";
    const sent = await mails(async (_t, live) => {
      for (let i = 0; i < 5; i++) await live.wait();
      await live.restart();
      for (let i = 0; i < 30 * 24; i++) await live.wait();
    }, w);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("gpt-7-nova");
    expect(sent[0]).toContain("a new family");
  });

  it("is nothing for a model one source knew a few hours earlier", async () => {
    const w = world();
    w.dev.anthropic!.models["claude-opus-5-6"] = row("claude-opus-5-6", "Claude Opus 5.6", "2026-12-21");
    const sent = await mails(async (t, live) => {
      for (let i = 0; i < 4; i++) await live.wait();
      launch(t.h.w);
      for (let i = 0; i < 48; i++) await live.wait();
    }, w);
    expect(sent).toEqual([]);
  });

  it("is one email when the public file lacks a model, and one when it has it", async () => {
    const w = world();
    launch(w);
    let text = JSON.stringify(siteDoc());
    const sent = await mails(async (_t, live) => {
      for (let i = 0; i < 40; i++) await live.wait();
      await live.restart();
      for (let i = 0; i < 40; i++) await live.wait();
      text = overlay(text, [{ engine: "claude", row: { id: "claude-opus-5-6", label: "Claude Opus 5.6", add: true }, released: "2026-12-21", addedAt: START }])!.text;
      for (let i = 0; i < 40; i++) await live.wait();
    }, w, { on: false, publicFile: () => text });
    expect(sent).toHaveLength(2);
    expect(sent[0]).toContain("Claude Opus 5.6 came out on 2026-12-21");
    expect(sent[1]).toContain("is in the model list now");
  });

  it("waits six hours of seeing a model missing, however old it is, so one failed write is no alarm", async () => {
    const w = world();
    launch(w);
    const sent = await mails(async (t, live) => {
      t.h.now = START + 10 * DAY;
      const add = t.store.add;
      t.store.add = async () => { throw new Error("timed out"); };
      await live.wait();
      t.store.add = add;
      for (let i = 0; i < 12; i++) await live.wait();
    }, w);
    expect(sent).toEqual([]);
    const still = await mails(async (t, live) => {
      t.h.now = START + 10 * DAY;
      for (let i = 0; i < 6; i++) await live.wait();
    }, w, { on: false, publicFile: () => JSON.stringify(siteDoc()) });
    expect(still).toEqual([]);
    const late = await mails(async (t, live) => {
      t.h.now = START + 10 * DAY;
      for (let i = 0; i < 7; i++) await live.wait();
    }, w, { on: false, publicFile: () => JSON.stringify(siteDoc()) });
    expect(late).toHaveLength(1);
  });

  it("does not repeat an email when its state could not be saved before a restart, and still sends one for the next outage", async () => {
    const w = world();
    launch(w);
    const lost = await mails(async (t, live) => {
      for (let i = 0; i < 6; i++) await live.wait();
      const save = t.store.save;
      t.store.save = async () => { throw new Error("timed out"); };
      for (let i = 0; i < 30; i++) await live.wait();
      t.store.save = save;
      await live.restart();
      for (let i = 0; i < 40; i++) await live.wait();
    }, w, { on: false, publicFile: () => JSON.stringify(siteDoc()) });
    expect(lost).toHaveLength(1);
    const twice = await mails(async (t, live) => {
      for (let round = 0; round < 2; round++) {
        t.h.broken.gemini = () => new Response("moved", { status: 404 });
        for (let i = 0; i < 30; i++) await live.wait();
        delete t.h.broken.gemini;
        for (let i = 0; i < 3; i++) await live.wait();
      }
    });
    expect(twice).toHaveLength(4);
  });

  it("names a row the pickers would leave out", async () => {
    const w = world();
    launch(w);
    const doc = siteDoc() as unknown as { engines: Record<string, { models: Row[] }> };
    doc.engines.claude!.models.unshift({ id: "claude-opus-5-6", label: "Claude Opus 5.6" });
    const sent = await mails(async (_t, live) => { for (let i = 0; i < 40; i++) await live.wait(); }, w, { on: false, publicFile: () => JSON.stringify(doc) });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("pickers leave it out");
  });

  it("is one email when a source has been unusable for a day, and one when it is back", async () => {
    const sent = await mails(async (t, live) => {
      t.h.broken.gemini = () => new Response("moved", { status: 404 });
      for (let i = 0; i < 20; i++) await live.wait();
      await live.restart();
      for (let i = 0; i < 40; i++) await live.wait();
      delete t.h.broken.gemini;
      for (let i = 0; i < 5; i++) await live.wait();
    });
    expect(sent).toHaveLength(2);
    expect(sent[0]).toContain("gemini (http 404)");
  });
});

describe("the rules", () => {
  it("reads an id only as a whole word, and a claude floor only for the models it names", () => {
    expect(names("`gpt-6.2-sol-fast`", "gpt-6.2-sol")).toBe(false);
    expect(names("gpt-6.2-sol.", "gpt-6.2-sol")).toBe(true);
    expect(names("/models/gpt-6.2-sol", "gpt-6.2-sol")).toBe(false);
    const page = "> Use Claude Code v2.1.354 or later with Opus 5.6 and Sonnet 5.6. Haiku 5.7 is there too.\nUse Claude Code v2.1.360 or later with Opus 5.61.\n";
    expect([claudeFloor(page, "Claude Opus 5.6"), claudeFloor(page, "Claude Sonnet 5.6"), claudeFloor(page, "Claude Haiku 5.7")]).toEqual(["2.1.354", "2.1.354", undefined]);
  });

  it("reads what a model itself requires, and nothing from a sentence about a feature", () => {
    const page = "> Fable 5.2 requires Claude Code v2.1.321 or later, and Fable 5.1 requires v2.1.257 or later. If a request fails, run `claude update`.\n"
      + "Use Claude Code v2.9.0 or later with Fable 5.2 for the new effort slider.\nAuto mode requires Claude Code v2.9.1 or later with Fable 5.2.\n"
      + "* **Cloud providers**: v2.9.2 or later, on Fable 5.1 or later.\nThe slider on Fable 5.2 requires Claude Code v2.9.3 or later.\nFable 5.2 requires Claude Code v2.9.4 or later to use the slider.\n";
    expect([claudeFloor(page, "Claude Fable 5.2"), claudeFloor(page, "Claude Fable 5.1")]).toEqual(["2.1.321", "2.1.257"]);
  });

  it("names a model by its id, whatever models.dev calls it", async () => {
    const t = setup();
    t.h.w.dev.google!.models["gemini-5-neon"] = row("gemini-5-neon", "Gemini 5 Neon 已停用 ⚠️", "2026-12-21");
    t.h.w.pages.gemini += "`gemini-5-neon`\n";
    await t.feed.tick();
    expect(parseDuskModels(JSON.parse((await ask(t.feed)).body!))!.engines.gemini!.models.find(item => item.id === "gemini-5-neon")!.label).toBe("Gemini 5 Neon");
  });

  it("passes nothing new over in silence", () => {
    const w = world();
    Object.assign(w.dev.google!.models, { "gemini-3.9-pro": row("gemini-3.9-pro", "Gemini 3.9 Pro", "2026-12-20"), "gemini-4-pro-preview": row("gemini-4-pro-preview", "Gemini 4 Pro Preview", "2026-12-20"), "gemini-4-flash": row("gemini-4-flash", "Gemini 4 Flash", "2026-12-20", 1_000_000, { tool_call: false }) });
    w.dev.xai!.models["grok-5"] = row("grok-5", "Grok 5", "2026-12-20", 1_000_000, { modalities: { output: ["text", "image"] } });
    w.dev.openai!.models["gpt-7-pro"] = row("gpt-7-pro", "GPT-7 Pro", "2026-12-20");
    w.pages.gemini += "`gemini-3.9-pro` `gemini-4-pro-preview` `gemini-4-flash`\n"; w.pages.codex += "`gpt-7-pro`\n";
    w.pages.droid += "| Kimi K9 Pro | `kimi-k9-pro` | 1× |\n| Kimi K9 Pro Fast | `kimi-k9-pro-fast` | 2× |\n| Old<sup>‡</sup> | `old-1` | 1× |\n";
    const { certain, unsure } = judge(parseDuskModels(siteDoc())!.engines, { dev: readDevLists(w.dev), pages: w.pages, failed: {} }, START);
    expect(certain.map(item => item.row.id)).toContain("gemini-3.9-pro");
    expect(unsure.map(item => `${item.id}: ${item.why}`).sort()).toEqual([
      "gemini-4-flash: models.dev says it takes no tools", "gemini-4-pro-preview: a preview",
      "grok-5: models.dev says it answers in more than text", "kimi-k9-pro: Factory offers it, from a vendor the job does not read"]);
  });

  it("puts a row above its predecessor, below newer ones, and a new line first", () => {
    const rows = ["claude-fable-5-2", "claude-opus-5-5", "claude-opus-5", "claude-haiku-5-5"].map(id => ({ id }));
    expect(placeOf("claude", rows, "claude-opus-5-6")).toBe(1);
    expect(placeOf("claude", rows, "claude-opus-4-8")).toBe(3);
    expect(placeOf("claude", rows, "claude-sonnet-6")).toBe(0);
  });

  it("leaves deprecated Factory rows and marks out", () => {
    expect(droidRows("| Claude Fable 5.2<sup>\\*</sup> | `claude-fable-5.2` | 3 |\n| Grok 4<sup>‡</sup> | `grok-4` | 1 |\n| Model | Model ID | x |")).toEqual([{ id: "claude-fable-5.2", name: "Claude Fable 5.2" }]);
  });

  it.each<[string, Row, string | null]>([
    ["a beta", { status: "beta" }, "beta"],
    ["a limit the vendor's page disagrees with", { limit: { context: 200_000 } }, "context limit"],
    ["no limit", { limit: {} }, "context limit"],
    ["another name", { name: "Claude Nova" }, "name is given"],
    ["no date", { release_date: "soon" }, "release date"],
    ["a day still ahead", { release_date: "2027-02-01" }, null],
    ["no tools", { tool_call: false }, "no tools"],
    ["a deprecated one", { status: "deprecated" }, null],
  ])("does not add %s", (_what, extra, why) => {
    const w = world();
    launch(w);
    Object.assign(w.dev.anthropic!.models["claude-opus-5-6"]!, extra);
    const sources: Sources = { dev: readDevLists(w.dev), pages: w.pages, failed: {} };
    const verdict = judge(parseDuskModels(siteDoc())!.engines, sources, START);
    expect(verdict.certain.map(item => item.row.id)).not.toContain("claude-opus-5-6");
    if (why) expect(verdict.unsure).toEqual([expect.objectContaining({ id: "claude-opus-5-6", why: expect.stringContaining(why) })]);
    else expect(verdict.unsure).toEqual([]);
  });
});

describe("behind the account service", () => {
  let site: Server, server: Server, app: ReturnType<typeof createDashboardApp>, dataDir = "", text = "", store = memoryModelFeedStore();
  const listen = (item: Server) => new Promise<string>(resolve => item.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(item.address() as { port: number }).port}`)));
  let url = "";
  beforeEach(async () => {
    text = JSON.stringify(siteDoc(), null, 1);
    site = createServer((req, res) => { res.writeHead(200, { "content-type": "application/json", etag: "W/\"site\"" }); res.end(req.url?.split("?")[0] === MODEL_FILE ? text : "page"); });
    store = memoryModelFeedStore();
    dataDir = mkdtempSync(join(tmpdir(), "dusk-model-feed-"));
    app = createDashboardApp({ dataDir, publicUrl: "https://dusk.test", mailer: memoryMailer(), staticDir: null, pageBase: "/dashboard", siteUpstream: await listen(site), modelFeed: { store, on: true } });
    server = createServer(app.handle);
    url = await listen(server);
  });
  afterEach(async () => {
    app.close();
    for (const item of [server, site]) { item.closeAllConnections(); await new Promise<void>(resolve => { item.close(() => resolve()); }); }
    rmSync(dataDir, { recursive: true, force: true });
  });

  it("serves the additions at the address the apps already ask", async () => {
    await store.add([{ engine: "claude", row: { id: "claude-opus-5-6", label: "Claude Opus 5.6", add: true, contextWindow: 1_000_000 }, released: "2026-12-21", addedAt: START }]);
    const answer = await fetch(`${url}${MODEL_FILE}`);
    expect(answer.headers.get("cache-control")).toBe("no-cache");
    expect(idsOf(await answer.text(), "claude")[0]).toBe("claude-opus-5-6");
    expect((await fetch(`${url}${MODEL_FILE}`, { headers: { "if-none-match": answer.headers.get("etag")! } })).status).toBe(304);
    expect(await (await fetch(`${url}/pricing`)).text()).toBe("page");
    // what a site deploy compares its checkout with
    expect(await (await fetch(`${url}${MODEL_FILE}?base`)).text()).toBe(text);
  });

  it("answers with the site's file, and with 503 for one that is no model list or a store that fails, never the bare copy", async () => {
    expect(await (await fetch(`${url}${MODEL_FILE}`)).text()).toBe(text);
    app.close();
    await new Promise<void>(resolve => { server.closeAllConnections(); server.close(() => resolve()); });
    const { port } = site.address() as { port: number };
    const failing = { ...store, load: async (): ReturnType<typeof store.load> => { throw new Error("mongo is away"); } };
    app = createDashboardApp({ dataDir: mkdtempSync(join(dataDir, "b-")), publicUrl: "https://dusk.test", mailer: memoryMailer(), staticDir: null, pageBase: "/dashboard", siteUpstream: `http://127.0.0.1:${port}`, modelFeed: { store: failing, on: true } });
    server = createServer(app.handle);
    url = await listen(server);
    expect((await fetch(`${url}${MODEL_FILE}`)).status).toBe(503);
    failing.load = store.load;
    text = "{ broken";
    expect((await fetch(`${url}${MODEL_FILE}`)).status).toBe(503);
    expect(await (await fetch(`${url}${MODEL_FILE}?base`)).text()).toBe("{ broken");
  });
});
