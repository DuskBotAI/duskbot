// A model released today reaches each engine's picker from dusk.bot's list alone: no engine keeps a list only a release can change.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { BUILT_IN_DRIVERS } from "../drivers/builtIn.ts";
import { ProviderRegistry } from "../harness/registry.ts";
import bundled from "./dusk-models.json" with { type: "json" };
import { DuskModelCatalog, parseDuskModels } from "./dusk-models.ts";

let dir = "";
let registry: ProviderRegistry | null = null;
afterEach(async () => {
  await registry?.disposeAll();
  registry = null;
  if (dir) rmSync(dir, { recursive: true, force: true });
});

const FIXED_LIST_ENGINES = [
  { driver: "claudeAgent", key: "claude", id: "claude-opus-9-1" },
  { driver: "geminiAgent", key: "gemini", id: "gemini-9-neon" },
  { driver: "grokAgent", key: "grok", id: "grok-9.1" },
  { driver: "grok", key: "grok", id: "grok-9.1" },
  { driver: "droidAgent", key: "droid", id: "claude-opus-9-1" },
  { driver: "minimax", key: "minimax", id: "MiniMax-M9" },
] as const;

describe("a model released today", () => {
  it.each(FIXED_LIST_ENGINES)("shows in $driver from the live list, with no code change", async ({ driver, key, id }) => {
    dir = mkdtempSync(join(tmpdir(), "dusk-new-model-"));
    const live = structuredClone(bundled) as { updatedAt: string; engines: Record<string, { models: Array<Record<string, unknown>> }> };
    live.updatedAt = "2030-01-01T00:00:00.000Z";
    live.engines[key]!.models.unshift({ id, label: "Brand new", add: true, contextWindow: 1_000_000 });
    const modelCatalog = new DuskModelCatalog({ dataDir: dir, env: {}, fetch: async () => new Response(JSON.stringify(live)), log: () => {} });
    registry = new ProviderRegistry(BUILT_IN_DRIVERS, { modelCatalog });
    await registry.load({ it: { driver, environment: { HOME: dir, USERPROFILE: dir }, config: driver === "minimax" || driver === "grok" ? {} : { cli: join(dir, "not-installed") } } });
    const ids = () => registry!.get("it")!.models.options.map((option) => option.id);
    expect(ids()).not.toContain(id);
    expect(await modelCatalog.refresh({ force: true })).toBe("updated");
    expect(ids()).toContain(id);
    // a custom-access engine's picker lists only custom rows
    const options = registry.get("it")!.models.options;
    expect(options.find((option) => option.id === id)?.custom).toBe(driver === "minimax" ? true : undefined);
  });

  it("offers Claude Opus 5.6 and Sonnet 5.6 above the models they follow", () => {
    const ids = bundled.engines.claude.models.map((model) => model.id);
    expect(ids.indexOf("claude-opus-5-6")).toBe(ids.indexOf("claude-opus-5-5") - 1);
    expect(ids.indexOf("claude-sonnet-5-6")).toBe(ids.indexOf("claude-sonnet-5-5") - 1);
  });

  it("ships the same list the site serves, all of it readable by the app", () => {
    const site = readFileSync(new URL("../../apps/site/public/landing/releases/models.json", import.meta.url), "utf8");
    expect(JSON.parse(site)).toEqual(bundled);
    const parsed = parseDuskModels(bundled)!;
    for (const [key, engine] of Object.entries(bundled.engines)) expect(parsed.engines[key]!.models).toEqual(engine.models);
  });
});

describe("newerThan", () => {
  const catalog = new DuskModelCatalog({ dataDir: "/nonexistent", env: {} });
  const offered = { default: "", options: [{ id: "claude-opus-5-6", label: "" }, { id: "claude-opus-5-5", label: "" }] };
  it("names the offered models an older engine is behind on, and nothing for a current or unknown one", () => {
    expect(catalog.newerThan("claude", "2.1.314 (Claude Code)", offered)).toEqual({ labels: ["Claude Opus 5.6"], needs: "2.1.354" });
    expect(catalog.newerThan("claude", "2.1.354 (Claude Code)", offered)).toBeNull();
    expect(catalog.newerThan("claude", null, offered)).toBeNull();
    // only the models that need the newest release are named with it
    const both = { default: "", options: [...offered.options, { id: "claude-fable-5-2", label: "" }] };
    expect(catalog.newerThan("claude", "2.1.314", both)).toEqual({ labels: ["Claude Opus 5.6"], needs: "2.1.354" });
    expect(catalog.newerThan("claude", "2.1.314", { default: "", options: both.options.slice(1) })).toEqual({ labels: ["Claude Fable 5.2"], needs: "2.1.321" });
  });
});
