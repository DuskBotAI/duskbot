import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ModelCatalog, ProviderDriver, ProviderInstance } from "./contracts.ts";
import { ProviderRegistry } from "./harness/registry.ts";
import { DUSK_MODELS_REFRESH_MS, DuskModelCatalog } from "./model-catalog/dusk-models.ts";
import { writeStartupModelCache } from "./startup-model-catalog.ts";

const doc = (updatedAt: string) => ({ schema: 1, updatedAt, engines: { codex: { models: [{ id: "gpt-6.2-sol", label: "GPT-6.2 Sol" }] } } });
const list = (...ids: string[]): ModelCatalog => ({ default: ids[0]!, options: ids.map((id) => ({ id, label: id })) });

let dir = "";
let seq = 0;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "model-lists-fresh-")); });
afterEach(() => {
  vi.useRealTimers();
  rmSync(dir, { recursive: true, force: true });
});

/** An engine whose list is whatever `upstream` says when it is read; `fail` makes the read throw. */
function engine(cli?: string) {
  const state = { upstream: list("gpt-6.2-sol", "gpt-6.2-astra"), shown: list("gpt-6.2-sol", "gpt-6.2-astra"), reads: 0, fail: false };
  const kind = `fresh-${++seq}`;
  const driver: ProviderDriver<Record<string, unknown>> = {
    driverKind: kind,
    metadata: { displayName: kind },
    models: state.shown,
    decodeConfig: (raw) => (raw ?? {}) as Record<string, unknown>,
    defaultConfig: () => (cli ? { cli } : {}),
    async create(input): Promise<ProviderInstance> {
      return {
        instanceId: input.instanceId,
        driverKind: kind,
        displayName: input.displayName,
        enabled: input.enabled,
        get models() { return state.shown; },
        modelCatalogKey: "codex",
        refreshModels: async () => {
          state.reads++;
          await Promise.resolve();
          if (state.fail) throw new Error("the CLI did not answer");
          state.shown = structuredClone(state.upstream);
          writeStartupModelCache(input.instanceId, state.shown, { checkedAt: Date.now() });
        },
        snapshot: async () => ({ state: "available", version: "0" }),
        dispose: async () => {},
        adapter: {} as ProviderInstance["adapter"],
      } as ProviderInstance;
    },
  } as ProviderDriver<Record<string, unknown>>;
  return { state, driver, kind };
}

async function registryWith(options: { fetch?: typeof fetch; timer?: boolean; cli?: string; battery?: () => boolean } = {}) {
  const e = engine(options.cli);
  const catalog = new DuskModelCatalog({
    dataDir: dir, env: {}, log: () => {}, bundled: doc("2026-11-26T00:00:00Z"), random: () => 0.5,
    fetch: options.fetch ?? ((async () => new Response(JSON.stringify(doc("2026-11-26T00:00:00Z")))) as typeof fetch),
  });
  let changes = 0;
  const registry = new ProviderRegistry([e.driver], {
    modelCatalog: catalog, npmAvailable: () => false, onModelsChanged: () => { changes++; }, onBattery: options.battery ?? (() => false),
    ...(options.timer ? { modelCatalogDir: dir } : {}),
  });
  await registry.load({ [`${e.kind}-a`]: { driver: e.kind } });
  const ids = () => registry.get(`${e.kind}-a`)!.models.options.map((option) => option.id);
  const label = (id: string) => registry.get(`${e.kind}-a`)!.models.options.find((option) => option.id === id)?.label;
  return { e, registry, catalog, ids, label, changes: () => changes };
}

describe("model lists stay fresh", () => {
  it("shows a model new upstream after one refresh interval, named from its id, and announces the change once", async () => {
    vi.useFakeTimers();
    const { e, registry, catalog, ids, label, changes } = await registryWith({ timer: true });
    await vi.advanceTimersByTimeAsync(0);
    const readsAtStart = e.state.reads;
    e.state.upstream = list("gpt-6.3-astra", "gpt-6.2-sol", "gpt-6.2-astra");
    await vi.advanceTimersByTimeAsync(DUSK_MODELS_REFRESH_MS - 1);
    expect(ids()).not.toContain("gpt-6.3-astra");
    await vi.advanceTimersByTimeAsync(1);
    expect(e.state.reads).toBe(readsAtStart + 1);
    expect(ids()).toEqual(["gpt-6.3-astra", "gpt-6.2-sol", "gpt-6.2-astra"]);
    expect(label("gpt-6.3-astra")).toBe("GPT-6.3 Astra");
    expect(changes()).toBe(1);
    await vi.advanceTimersByTimeAsync(DUSK_MODELS_REFRESH_MS * 1.2);
    expect(changes()).toBe(1);
    catalog.stop();
    await registry.disposeAll();
  });

  it("keeps the list it has when a refresh fails", async () => {
    const { e, registry, ids, changes } = await registryWith({ fetch: (async () => { throw new TypeError("fetch failed"); }) as typeof fetch });
    e.state.fail = true;
    e.state.upstream = list("gpt-6.3-astra");
    await expect(registry.freshenModelLists({ httpMaxAgeMs: 0 })).resolves.toBe(false);
    expect(ids()).toEqual(["gpt-6.2-sol", "gpt-6.2-astra"]);
    expect(changes()).toBe(0);
    await registry.disposeAll();
  });

  it("runs one refresh at a time, joins callers to it, and starts none within the gap", async () => {
    const { e, registry } = await registryWith();
    const [a, b] = [registry.freshenModelLists({ httpMaxAgeMs: 0, minGapMs: 30_000 }), registry.freshenModelLists({ httpMaxAgeMs: 0, minGapMs: 30_000 })];
    expect(a).toBe(b);
    await a;
    expect(e.state.reads).toBe(1);
    await expect(registry.freshenModelLists({ httpMaxAgeMs: 0, minGapMs: 30_000 })).resolves.toBe(false);
    expect(e.state.reads).toBe(1);
    await registry.freshenModelLists({ httpMaxAgeMs: 0 });
    expect(e.state.reads).toBe(2);
    await registry.disposeAll();
  });

  it("reads a list that starts the engine's CLI every 30 minutes in the background, sooner when asked, and not on battery", async () => {
    vi.useFakeTimers();
    let battery = false;
    const { e, catalog, registry, ids } = await registryWith({ timer: true, cli: "fakecli", battery: () => battery });
    await registry.freshenModelLists({ cliMaxAgeMs: 0 });
    const reads = e.state.reads;
    e.state.upstream = list("gpt-6.3-astra");
    await vi.advanceTimersByTimeAsync(DUSK_MODELS_REFRESH_MS * 1.1);
    expect(e.state.reads).toBe(reads);
    // the picker opening: a CLI list over 2 minutes old is read again
    await registry.freshenModelLists({ httpMaxAgeMs: 60_000, cliMaxAgeMs: 2 * 60_000, minGapMs: 30_000 });
    expect(e.state.reads).toBe(reads + 1);
    expect(ids()).toEqual(["gpt-6.3-astra"]);
    await registry.freshenModelLists({ httpMaxAgeMs: 60_000, cliMaxAgeMs: 2 * 60_000 });
    expect(e.state.reads).toBe(reads + 1);
    battery = true;
    await vi.advanceTimersByTimeAsync(40 * 60_000);
    expect(e.state.reads).toBe(reads + 1);
    battery = false;
    await vi.advanceTimersByTimeAsync(DUSK_MODELS_REFRESH_MS * 1.2);
    expect(e.state.reads).toBe(reads + 2);
    catalog.stop();
    await registry.disposeAll();
  });

  it("asks dusk.bot with the last tag, and a 304 keeps the list and counts as fresh", async () => {
    const seen: Array<string | null> = [];
    let now = Date.parse("2026-12-12T00:00:00Z");
    const catalog = new DuskModelCatalog({
      dataDir: dir, env: {}, log: () => {}, bundled: doc("2026-11-01T00:00:00Z"), now: () => now,
      fetch: (async (_url: string, init?: RequestInit) => {
        const tag = new Headers(init?.headers).get("if-none-match");
        seen.push(tag);
        return tag === 'W/"abc12345"' ? new Response(null, { status: 304 }) : new Response(JSON.stringify(doc("2026-12-12T00:00:00Z")), { headers: { etag: 'W/"abc12345"' } });
      }) as typeof fetch,
    });
    expect(await catalog.refresh()).toBe("updated");
    now += DUSK_MODELS_REFRESH_MS;
    expect(await catalog.refresh()).toBe("unchanged");
    expect(catalog.get().updatedAt).toBe("2026-12-12T00:00:00.000Z");
    expect(seen).toEqual([null, 'W/"abc12345"']);
    now += 1000;
    expect(await catalog.refresh()).toBe("fresh");
  });
});
