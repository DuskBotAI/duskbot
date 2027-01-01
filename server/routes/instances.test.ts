// A finished sign-in step changes what an engine reports: the next engine list probes its CLI again.
import { createServer, type Server } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { instanceConfigs, type AppConfig } from "../config.ts";
import type { ProviderAuthenticationStart, ProviderAuthenticationStatus } from "../contracts.ts";
import { ENGINE_LIST_REUSE_MS, ProviderRegistry } from "../harness/registry.ts";
import { json, readBody } from "../harness/http.ts";
import { InstallFailure } from "../install-failure.ts";
import { ProviderAuthSessions } from "../provider-auth-sessions.ts";
import { makeFakeDriver } from "../testing/fake-driver.ts";
import { createInstanceRoutes, type InstanceRouteDeps } from "./instances.ts";
import { dispatchRoutes } from "./table.ts";

const servers: Server[] = [], dirs: string[] = [];
afterEach(async () => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
});

async function serve(extra: Partial<InstanceRouteDeps> = {}) {
  const fake = makeFakeDriver();
  const registry = new ProviderRegistry([fake.driver]);
  await registry.load({ a: { driver: "fake" } });
  const sign = {
    start: { phase: "waiting", flowId: "flow-1", authorizationUrl: "https://example.test/sign-in", expiresAt: null } as ProviderAuthenticationStart,
    status: { phase: "waiting", flowId: "flow-1", authorizationUrl: null, expiresAt: null } as ProviderAuthenticationStatus,
  };
  Object.assign(registry.get("a")!, {
    startAuthentication: async () => ({ ...sign.start }),
    getAuthentication: async () => ({ ...sign.status }),
    completeAuthentication: async () => {},
    cancelAuthentication: async () => {},
    signOut: async () => {},
  });
  const deps = {
    store: { bots: [], tasks: () => [] },
    cfg: { instances: { a: { driver: "fake" } } } as unknown as AppConfig,
    registry,
    sessions: { isLive: () => true },
    providerAuthSessions: new ProviderAuthSessions(),

    providerConfigBusy: { get: () => false, set: () => {} },
    providerInstancesChanging: new Set<string>(),
    describeInstances: () => registry.describe({ reuse: { ms: ENGINE_LIST_REUSE_MS, changed: () => {} } }),
    threadBusy: () => false,
    botForThread: () => null,
    activeGroupTurnForBot: () => null,
    ...extra,
  } as unknown as InstanceRouteDeps;
  const routes = [createInstanceRoutes(deps)];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const handled = await dispatchRoutes(routes, {
      req, res, url, path: url.pathname, method: req.method ?? "GET",
      auth: { kind: "loopback", scopes: ["admin"] }, json, readBody,
    });
    if (!handled) json(res, 404, { from: "inline routes" });
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${base}${path}`, {
      method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
    });
    expect(response.status, `${method} ${path}`).toBe(200);
    return response.json() as Promise<any>;
  };
  const probesAfterList = async () => {
    await call("GET", "/api/instances");
    return fake.probes.length;
  };
  return { sign, call, probesAfterList, base, fake, registry };
}

describe("engine sign-in routes", () => {
  it("probe the engine again after a sign-in that finished at once, a device sign-in, a pasted code or a sign-out", async () => {
    const { sign, call, probesAfterList } = await serve();
    expect(await probesAfterList()).toBe(1);
    expect(await probesAfterList()).toBe(1);

    // Still waiting: nothing changed yet.
    expect((await call("POST", "/api/instances/a/auth/start", {})).auth).toMatchObject({ phase: "waiting" });
    expect((await call("GET", "/api/instances/a/auth/status?flowId=flow-1")).auth).toMatchObject({ phase: "waiting" });
    expect(await probesAfterList()).toBe(1);

    sign.status.phase = "succeeded";
    expect((await call("GET", "/api/instances/a/auth/status?flowId=flow-1")).auth).toMatchObject({ phase: "succeeded" });
    expect(await probesAfterList()).toBe(2);

    sign.start.flowId = "flow-2";
    await call("POST", "/api/instances/a/auth/start", {});
    expect(await probesAfterList()).toBe(2);
    await call("POST", "/api/instances/a/auth/complete", { flowId: "flow-2", code: "pasted-code" });
    expect(await probesAfterList()).toBe(3);

    sign.start.phase = "succeeded";
    expect((await call("POST", "/api/instances/a/auth/start", {})).auth).toMatchObject({ phase: "succeeded" });
    expect(await probesAfterList()).toBe(4);

    await call("POST", "/api/instances/a/auth/sign-out", {});
    expect(await probesAfterList()).toBe(5);
  });
});

describe("updating Claude", () => {
  /** One Claude started by its name's link and by its full path, a second copy, and an updater that waits for `go`. */
  async function two(more: Partial<InstanceRouteDeps> = {}) {
    const dir = mkdtempSync(join(tmpdir(), "dusk-claude-route-")), log = join(dir, "updates");
    dirs.push(dir);
    const windows = process.platform === "win32";
    const program = (name: string) => {
      const script = join(dir, `${name}.js`), file = (end: string) => JSON.stringify(join(dir, end));
      writeFileSync(script, `#!${process.execPath}
const { appendFileSync, existsSync, readFileSync, writeFileSync } = require("node:fs");
if (process.argv[2] === "--version") console.log(readFileSync(${file(`${name}.version`)}, "utf8") + " (Claude Code)");
if (process.argv[2] === "update") {
  appendFileSync(${file("updates")}, "x\\n");
  const wait = setInterval(() => { if (existsSync(${file("go")})) { clearInterval(wait); writeFileSync(${file(`${name}.version`)}, "2.1.358"); } }, 20);
}
`, { mode: 0o755 });
      writeFileSync(join(dir, `${name}.version`), "2.1.314");
      if (!windows) return script;
      writeFileSync(join(dir, `${name}.cmd`), `@echo off\r\n"${process.execPath}" "%~dp0\\${name}.js" %*\r\n`);
      return join(dir, `${name}.cmd`);
    };
    const one = program("one"), other = program("other"), link = windows ? join(dir, "ONE.CMD") : join(dir, "link");
    if (!windows) symlinkSync(one, link);
    const cli: Record<string, string> = { claude: one, work: link, apart: other }, stopped: string[] = [], refreshed: string[] = [];
    const registry = {
      entries: () => Object.keys(cli).map((instanceId) => ({ instanceId })),
      cliTarget: (id: string) => cli[id] ? { driverKind: "claudeAgent", cli: cli[id] } : null,
      get: (id: string) => cli[id] ? { snapshot: async () => ({ state: "available" }), adapter: { stopAll: async () => { stopped.push(id); } } } : null,
      refreshModels: async (id: string) => { refreshed.push(id); return true; },
      forgetSnapshots: () => {},
    } as unknown as InstanceRouteDeps["registry"];
    const providerInstancesChanging = new Set<string>();
    const served = await serve({ registry, providerInstancesChanging, describeInstances: async () => [], cliProbeEnvironment: () => ({ ...process.env }), ...more });
    return { ...served, stopped, refreshed, providerInstancesChanging, go: () => writeFileSync(join(dir, "go"), ""), updates: () => existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").length : 0 };
  }

  it("runs one update for two names of one copy, holds their turns, shows it as running, and lets go after", async () => {
    const t = await two();
    const first = t.call("POST", "/api/instances/claude/claude-update", {});
    await vi.waitFor(() => expect(t.updates()).toBe(1));
    expect([...t.providerInstancesChanging].sort()).toEqual(["claude", "work"]);
    expect(t.stopped.sort()).toEqual(["claude", "work"]);
    expect(await t.call("GET", "/api/instances/work/install")).toMatchObject({ installing: true });
    expect(await t.call("GET", "/api/instances/apart/install")).toMatchObject({ installing: false });
    const second = t.call("POST", "/api/instances/work/claude-update", {}), third = t.call("POST", "/api/instances/claude/install", {});
    const changed = await fetch(`${t.base}/api/instances/work`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ cli: "" }) });
    expect(changed.status).toBe(409);
    t.go();
    expect(await first).toEqual({ ok: true, version: "2.1.358 (Claude Code)" });
    expect(await second).toEqual({ ok: true, version: "2.1.358 (Claude Code)" });
    expect(await third).toEqual({ instances: [] });
    expect(t.updates()).toBe(1);
    expect([...t.providerInstancesChanging]).toEqual([]);
    expect(t.refreshed.sort()).toEqual(["claude", "work"]);
    expect(await t.call("GET", "/api/instances/work/install")).toMatchObject({ installing: false });
  });

  it("waits for a bot that works on the same copy under its other name, not for one on another copy", async () => {
    const bot = (instanceId: string) => ({ bots: [{ id: "b", busy: true, modelSelection: { instanceId, model: "claude-opus-5-6" } }], tasks: () => [] }) as unknown as InstanceRouteDeps["store"];
    const busy = await two({ store: bot("work") });
    const refused = await fetch(`${busy.base}/api/instances/claude/claude-update`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect([refused.status, busy.updates()]).toEqual([409, 0]);
    const apart = await two({ store: bot("apart") });
    apart.go();
    expect(await apart.call("POST", "/api/instances/claude/claude-update", {})).toMatchObject({ ok: true });
  });
});

describe("ending a sign-in early", () => {
  it("books a person's cancel, a lost one and a retried one each as what it was, and stops a start whose link has not come yet", async () => {
    const outcomes: string[] = [];
    const { sign, call } = await serve({ providerAuthSessions: new ProviderAuthSessions({ outcome: (_id, outcome) => outcomes.push(outcome) }) });
    await call("POST", "/api/instances/a/auth/start", {});
    await call("POST", "/api/instances/a/auth/cancel", { flowId: "flow-1" });
    sign.start.flowId = "flow-2";
    await call("POST", "/api/instances/a/auth/start", {});
    await call("POST", "/api/instances/a/auth/cancel", { flowId: "flow-2", why: "lost" });
    sign.start.flowId = "flow-3";
    await call("POST", "/api/instances/a/auth/start", {});
    await call("POST", "/api/instances/a/auth/cancel", { flowId: "flow-3", why: "retry" });
    sign.start.flowId = "flow-4";
    await call("POST", "/api/instances/a/auth/start", {});
    expect(outcomes).toEqual(["started", "cancelled", "started", "failed", "started"]);
    // the app did not have this flow's id yet when the person cancelled
    await call("POST", "/api/instances/a/auth/cancel", { flowId: "", pending: true });
    expect(outcomes).toEqual(["started", "cancelled", "started", "failed", "started", "cancelled"]);
  });
});

describe("starting a sign-in", () => {
  it("records the provider as the person's choice, so one only found on this computer is used once signed in", async () => {
    const chosen: string[] = [];
    const { call } = await serve({ chooseProvider: (instanceId) => chosen.push(instanceId) });
    await call("POST", "/api/instances/a/auth/start", {});
    expect(chosen).toEqual(["a"]);
  });
});

describe("the engine list", () => {
  it("answers again from the last status read, and reads every engine again when asked for fresh", async () => {
    const { call, probesAfterList, fake } = await serve();
    expect(await probesAfterList()).toBe(1);
    expect(await probesAfterList()).toBe(1);
    await call("GET", "/api/instances?fresh=1");
    expect(fake.probes).toHaveLength(2);
    expect(await probesAfterList()).toBe(2);
  });
});

describe("an engine's check", () => {
  it("goes through the server's tested-AI record, so the welcome's test also settles the new-bot default", async () => {
    const asked: string[] = [];
    const { call } = await serve({ checkInstance: async (instance) => { asked.push(instance.instanceId); return { ok: false, error: "no answer" }; } });
    expect(await call("POST", "/api/instances/a/check", {})).toEqual({ ok: false, error: "no answer" });
    expect(asked).toEqual(["a"]);
  });
});

describe("installing an engine's own build from Settings", () => {
  async function serveInstall(options: { useCli?: string; busy?: boolean }) {
    const persisted: Array<{ instanceId: string; instances: unknown }> = [];
    const deps = {
      store: { bots: [], tasks: () => [] },
      cfg: { instances: { opencode: { driver: "opencodeGo" } } } as unknown as AppConfig,
      registry: {
        installRuntime: async () => options.useCli ? { useCli: options.useCli } : true,
        get: () => null,
        forgetSnapshots: () => {},
        refreshModels: async () => true,
        cliTarget: () => null,
      },
      sessions: { isLive: () => true },
      providerAuthSessions: new ProviderAuthSessions(),

      providerConfigBusy: { get: () => options.busy === true, set: () => {} },
      providerInstancesChanging: new Set<string>(),
      describeInstances: async () => [],
      persistProviderInstance: async (instanceId: string, instances: unknown) => { persisted.push({ instanceId, instances }); },
      threadBusy: () => false,
      botForThread: () => null,
      activeGroupTurnForBot: () => null,
    } as unknown as InstanceRouteDeps;
    const routes = [createInstanceRoutes(deps)];
    const server = createServer(async (req, res) => {
      const url = new URL(req.url ?? "/", "http://localhost");
      await dispatchRoutes(routes, { req, res, url, path: url.pathname, method: req.method ?? "GET", auth: { kind: "loopback", scopes: ["admin"] }, json, readBody });
    });
    servers.push(server);
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/instances/opencode/install`, {
      method: "POST", headers: { "content-type": "application/json" }, body: "{}",
    });
    return { status: response.status, body: await response.json() as Record<string, unknown>, persisted };
  }

  it("points the engine at the app's own copy, as Set CLI would, and says so", async () => {
    const appCopy = "/data/tools/standalone/opencode/bin/opencode";
    const { status, body, persisted } = await serveInstall({ useCli: appCopy });
    expect(status).toBe(200);
    expect(body.usingAppCopy).toBe(true);
    expect(persisted).toEqual([{ instanceId: "opencode", instances: { opencode: { driver: "opencodeGo", config: { cli: appCopy } } } }]);
  });

  it("changes nothing while provider settings are being saved", async () => {
    const { body, persisted } = await serveInstall({ useCli: "/data/tools/standalone/opencode/bin/opencode", busy: true });
    expect(body.usingAppCopy).toBeUndefined();
    expect(persisted).toEqual([]);
  });

  it("changes nothing when the CLI already starts", async () => {
    const { body, persisted } = await serveInstall({});
    expect(body.usingAppCopy).toBeUndefined();
    expect(persisted).toEqual([]);
  });
});

describe("a server's reply wait", () => {
  it("saves minutes for an OpenAI-compatible server, clears them with null, and refuses other engines or bad values", async () => {
    const persisted: Array<Record<string, { driver: string; config?: Record<string, unknown> }>> = [];
    const cfg = { instances: { a: { driver: "fake" }, "openai-compat-1": { driver: "openai-compat", config: { url: "http://127.0.0.1:11434/v1", key: "k" } } } };
    const { call, base } = await serve({
      cfg: cfg as unknown as AppConfig,
      persistProviderInstance: async (_id: string, instances: typeof persisted[number]) => {
        persisted.push(structuredClone(instances));
        (cfg as { instances: unknown }).instances = instances;
      },
    });
    await call("PATCH", "/api/instances/openai-compat-1", { replyWaitMinutes: 20 });
    expect(persisted.at(-1)!["openai-compat-1"]!.config).toEqual({ url: "http://127.0.0.1:11434/v1", key: "k", replyWaitMinutes: 20 });
    await call("PATCH", "/api/instances/openai-compat-1", { replyWaitMinutes: null });
    expect(persisted.at(-1)!["openai-compat-1"]!.config).toEqual({ url: "http://127.0.0.1:11434/v1", key: "k" });
    const status = async (id: string, body: unknown) => (await fetch(`${base}/api/instances/${id}`, {
      method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    })).status;
    expect(await status("a", { replyWaitMinutes: 20 })).toBe(400);
    for (const bad of [0, 61, 2.5, "10"]) expect(await status("openai-compat-1", { replyWaitMinutes: bad })).toBe(400);
    expect(persisted).toHaveLength(2);
  });

  it("saves minutes for the built-in OpenAI-compatible server, such as a local Ollama set by its base URL", async () => {
    const persisted: Array<Record<string, { driver: string; config?: Record<string, unknown> }>> = [];
    const cfg = { openaiCompat: { url: "http://127.0.0.1:11434/v1" } };
    const { call } = await serve({
      cfg: cfg as unknown as AppConfig,
      persistProviderInstance: async (_id: string, instances: typeof persisted[number]) => {
        persisted.push(structuredClone(instances));
        (cfg as { instances?: unknown }).instances = instances;
      },
    });
    await call("PATCH", "/api/instances/openaiCompat", { replyWaitMinutes: 30 });
    expect(persisted.at(-1)!.openaiCompat).toEqual({ driver: "openai-compat", config: { replyWaitMinutes: 30 } });
    expect(instanceConfigs(cfg as unknown as AppConfig).openaiCompat!.config).toMatchObject({ url: "http://127.0.0.1:11434/v1", replyWaitMinutes: 30 });
  });
});

describe("hiding a provider", () => {
  it("hides a built-in provider, lists it apart, refuses while a bot uses it, and unhides", async () => {
    const persisted: Array<Record<string, { driver: string; hidden?: boolean }>> = [];
    const cfg = { instances: { a: { driver: "fake" }, hermes: { driver: "fake", displayName: "Hermes" } } };
    const bots = [{ id: "pen", modelSelection: { instanceId: "a", model: "m" } }];
    const { call, base } = await serve({
      cfg: cfg as unknown as AppConfig,
      store: { bots, tasks: () => [] } as never,
      persistProviderInstance: async (_id: string, instances: typeof persisted[number]) => {
        persisted.push(structuredClone(instances));
        (cfg as { instances: unknown }).instances = instances;
      },
    });
    const status = async (id: string, body: unknown) => (await fetch(`${base}/api/instances/${id}`, {
      method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    })).status;
    expect(await status("a", { hidden: true })).toBe(409);
    await call("PATCH", "/api/instances/hermes", { hidden: true });
    expect(persisted.at(-1)!.hermes).toMatchObject({ driver: "fake", hidden: true });
    expect((await call("GET", "/api/instances/hidden")).instances).toEqual([{ instanceId: "hermes", driverKind: "fake", displayName: "Hermes" }]);
    await call("PATCH", "/api/instances/hermes", { hidden: false });
    expect(persisted.at(-1)!.hermes).not.toHaveProperty("hidden");
    expect((await call("GET", "/api/instances/hidden")).instances).toEqual([]);
  });

  it("marks a disconnected provider the person added as removable, and removes it", async () => {
    const cfg = { instances: { a: { driver: "fake" }, hermes: { driver: "fake", displayName: "Hermes", hidden: true },
      "openai-compat-lab": { driver: "openai-compat", displayName: "Lab", hidden: true, config: { url: "http://127.0.0.1:11434/v1" } } } };
    const { call } = await serve({
      cfg: cfg as unknown as AppConfig,
      store: { bots: [{ id: "pen", modelSelection: { instanceId: "a", model: "m" } }], tasks: () => [] } as never,
      persistProviderInstance: async (_id: string, instances: Record<string, unknown>) => { (cfg as { instances: unknown }).instances = instances; },
    });
    expect((await call("GET", "/api/instances/hidden")).instances).toEqual([
      { instanceId: "hermes", driverKind: "fake", displayName: "Hermes" },
      { instanceId: "openai-compat-lab", driverKind: "openai-compat", displayName: "Lab", removable: true },
    ]);
    await call("DELETE", "/api/instances/openai-compat-lab");
    expect(cfg.instances).not.toHaveProperty("openai-compat-lab");
    expect((await call("GET", "/api/instances/hidden")).instances).toEqual([{ instanceId: "hermes", driverKind: "fake", displayName: "Hermes" }]);
  });

  it("disconnects a provider in use by moving what uses it off first, and Use it marks one chosen", async () => {
    const persisted: Array<Record<string, { driver: string; hidden?: boolean; chosen?: boolean }>> = [];
    const cfg = { instances: { a: { driver: "fake" }, grok: { driver: "fake", displayName: "Grok" } } };
    const bots = [{ id: "pen", modelSelection: { instanceId: "grok", model: "m" } }];
    const released: string[] = [];
    const { call } = await serve({
      cfg: cfg as unknown as AppConfig,
      store: { bots, tasks: () => [] } as never,
      persistProviderInstance: async (_id: string, instances: typeof persisted[number]) => {
        persisted.push(structuredClone(instances));
        (cfg as { instances: unknown }).instances = instances;
      },
      releaseProvider: async (instanceId: string) => {
        released.push(instanceId);
        bots[0]!.modelSelection = { instanceId: "a", model: "m" };
      },
    });
    await call("PATCH", "/api/instances/grok", { chosen: true });
    expect(persisted.at(-1)!.grok).toMatchObject({ chosen: true });
    await call("PATCH", "/api/instances/grok", { hidden: true });
    expect(released).toEqual(["grok"]);
    expect(persisted.at(-1)!.grok).toMatchObject({ hidden: true });
    expect(persisted.at(-1)!.grok).not.toHaveProperty("chosen");
    await call("PATCH", "/api/instances/grok", { hidden: false });
    expect(persisted.at(-1)!.grok).toMatchObject({ chosen: true });
    expect(persisted.at(-1)!.grok).not.toHaveProperty("hidden");
  });
});


describe("engine install route", () => {
  it("keeps installing after the client drops its request, and says so until the install ends", async () => {
    const { call, base, registry } = await serve();
    let finish: () => void = () => {};
    let runs = 0;
    registry.installRuntime = async () => { runs++; await new Promise<void>((done) => { finish = done; }); return true; };
    expect(await call("GET", "/api/instances/a/install")).toEqual({ progress: null, installing: false });
    const dropped = new AbortController();
    const first = fetch(`${base}/api/instances/a/install`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}", signal: dropped.signal }).catch(() => null);
    await expect.poll(() => runs).toBe(1);
    dropped.abort();
    await first;
    expect(await call("GET", "/api/instances/a/install")).toMatchObject({ installing: true });
    finish();
    await expect.poll(async () => (await call("GET", "/api/instances/a/install")).installing).toBe(false);
  });

  it("answers a failed install with its reason code, and reports only that code", async () => {
    const reported: Array<[string, string]> = [];
    const { base, registry } = await serve({ installFailed: (instanceId, reason) => reported.push([instanceId, reason]) });
    registry.installRuntime = async () => { throw new InstallFailure("conflict", "Antigravity runtime verification failed (running beside it: gemini): timed out"); };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await fetch(`${base}/api/instances/a/install`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ reason: "conflict" });
    expect(reported).toEqual([["a", "conflict"]]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("install: a failed (conflict): Antigravity runtime verification failed"));
    warn.mockRestore();
  });
});

describe("model list refresh on demand", () => {
  it("answers at once and asks the registry for HTTP lists over a minute old and CLI lists over two, at most every 30 seconds", async () => {
    const { base, registry } = await serve();
    const freshen = vi.spyOn(registry, "freshenModelLists").mockResolvedValue(false);
    const post = (headers: Record<string, string>) => fetch(`${base}/api/instances/refresh-models`, { method: "POST", headers, body: "{}" });
    expect((await post({ "content-type": "application/json" })).status).toBe(202);
    expect(freshen).toHaveBeenCalledWith({ httpMaxAgeMs: 60_000, cliMaxAgeMs: 120_000, minGapMs: 30_000 });
    expect((await post({ "content-type": "text/plain" })).status).toBe(415);
    expect(freshen).toHaveBeenCalledTimes(1);
  });
});
