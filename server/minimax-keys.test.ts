// A MiniMax key of any kind is accepted once, kept, and runs turns: a global key, a China-region key (which works only
// on api.minimax.cn), a Token Plan key, and two keys side by side, each bot sending with its own. The fake answers the
// way MiniMax documents (https://platform.minimax.io/docs/api-reference/errorcode): a key from the other region gets
// 401 "login fail (1004)", and some refusals come back as HTTP 200 with a nonzero base_resp.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";

import { connectedProviders, providerOfInstance } from "../shared/model-providers.ts";
import { createCardSealer } from "./card-seal.ts";
import type { InstanceConfigMap } from "./contracts.ts";
import { OpenAICompatDriver } from "./drivers/openai-compat.ts";
import { json, readBody } from "./harness/http.ts";
import { ModelCatalogStore } from "./model-catalog/catalog.ts";
import { instanceIcon } from "./provider-icon.ts";
import type { RequestAuth } from "./request-auth.ts";
import { createModelProviderRoutes } from "./routes/model-providers.ts";
import { createInternalAiKeyRoutes, providerKeyLabel, type KeySwitch } from "./routes/internal-ai-keys.ts";
import type { BotRecord, Message } from "./store.ts";
import { dispatchRoutes } from "./routes/table.ts";
import { recordEvents } from "./testing/events.ts";

const realFetch = globalThis.fetch;
const GLOBAL_KEY = "sk-api-global-fixture-0001";
const CHINA_KEY = "sk-api-china-fixture-0002";
const PLAN_KEY = "sk-cp-tokenplan-fixture-0003";
const SECOND_KEY = "sk-api-global-fixture-0004";
const KEYS: Record<string, { region: "global" | "cn"; plan?: true }> = {
  [GLOBAL_KEY]: { region: "global" }, [CHINA_KEY]: { region: "cn" }, [PLAN_KEY]: { region: "global", plan: true }, [SECOND_KEY]: { region: "global" },
};
const HOSTS: Record<string, "global" | "cn"> = { "api.minimax.io": "global", "api.minimax.cn": "cn", "api.minimaxi.com": "cn" };
const PLAN_MODELS = new Set(["MiniMax-M4", "MiniMax-M3.1-Flash"]);
const LOGIN_FAIL = { type: "error", error: { type: "authorized_error", message: "login fail: Please carry the API secret key in the 'Authorization' field of the request header (1004)", http_code: "401" } };

interface Seen { host: string; path: string; auth: string; model?: string }

function fakeMiniMax(seen: Seen[]) {
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const auth = new Headers(init?.headers).get("authorization") ?? "";
    const body = init?.body ? JSON.parse(String(init.body)) as { model?: string; stream?: boolean; reasoning_effort?: string } : {};
    seen.push({ host: url.host, path: url.pathname, auth, ...(body.model ? { model: body.model } : {}) });
    const region = HOSTS[url.host];
    if (!region) throw new TypeError("fetch failed");
    const key = auth.replace(/^Bearer /, "");
    if (key === "sk-api-refused-in-200") return Response.json({ id: "", base_resp: { status_code: 2049, status_msg: "invalid api key" } });
    if (KEYS[key]?.region !== region) return Response.json(LOGIN_FAIL, { status: 401 });
    if (url.pathname === "/v1/models") return Response.json({ object: "list", data: ["MiniMax-M4", "MiniMax-M3.1-Flash", "MiniMax-M3"].map((id) => ({ id, object: "model", owned_by: "minimax" })) });
    if (body.reasoning_effort === "none") return Response.json({ base_resp: { status_code: 2013, status_msg: "thinking.type=\"disabled\" is not allowed (2013)" } }, { status: 400 });
    if (KEYS[key]?.plan && !PLAN_MODELS.has(body.model ?? "")) return Response.json({ base_resp: { status_code: 2061, status_msg: "your current token plan does not support this model" } });
    if (!body.stream) return Response.json({ id: "r1", model: body.model, choices: [{ index: 0, message: { role: "assistant", content: "", reasoning_content: "ok" }, finish_reason: "length" }], base_resp: { status_code: 0, status_msg: "" } });
    const chunk = (delta: object, finish: string | null = null) => `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }], base_resp: { status_code: 0 } })}\n\n`;
    // MiniMax closes the stream after the finish chunk and sends no [DONE]
    return new Response(chunk({ content: `Hi from ${key.slice(-4)}.` }) + chunk({}, "stop"), { headers: { "content-type": "text/event-stream" } });
  });
}

const servers: Server[] = [];
afterEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
});

async function serve(fetchImpl: typeof fetch) {
  const saved: InstanceConfigMap = {};
  const catalog = new ModelCatalogStore({ dataDir: "/nonexistent", fetchDisabled: true, openCodeCachePath: null, log: () => {} });
  const providerRoutes = createModelProviderRoutes({
    catalog, place: "cloud", sealer: createCardSealer(),
    describeInstances: async () => Object.entries(saved).map(([instanceId, entry]) => ({
      instanceId, driverKind: entry.driver, displayName: entry.displayName, access: entry.access, ...instanceIcon(entry), snapshot: { state: "available", authenticated: true },
    })),
    instances: () => saved,
    persistProviderInstance: async (_id, instances) => { Object.assign(saved, instances); },
    busy: { get: () => false, set: () => {} },
    fetch: fetchImpl,
  });
  const routes = [providerRoutes];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const auth = { kind: "loopback", scopes: ["admin"] } as unknown as RequestAuth;
    if (!await dispatchRoutes(routes, { req, res, url, path: url.pathname, method: req.method ?? "GET", auth, json, readBody })) json(res, 404, {});
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const connect = async (key: string, displayName?: string) => {
    const response = await realFetch(`${base}/api/model-providers/connect`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider: "minimax", key, ...(displayName ? { displayName } : {}) }) });
    const text = await response.text();
    return { status: response.status, body: JSON.parse(text) as Record<string, any>, text };
  };
  const providers = async () => (await (await realFetch(`${base}/api/model-providers`)).json()) as { providers: Array<{ id: string; connected: string[] }> };
  return { saved, connect, providers, providerRoutes };
}

/** One turn on a saved connection, through the same driver the app runs it with. */
async function turn(id: string, entry: InstanceConfigMap[string], model?: string) {
  const instance = await OpenAICompatDriver.create({
    instanceId: id, displayName: entry.displayName ?? id, enabled: true,
    config: OpenAICompatDriver.decodeConfig(entry.config), environment: {},
  });
  const recorder = recordEvents(instance.adapter);
  try {
    await instance.adapter.sendTurn({ threadId: `t-${id}`, text: "Hi.", ...(model ? { model } : {}) });
    return { completed: await recorder.until((event) => event.type === "turn.completed"), models: instance.models };
  } finally { recorder.stop(); await instance.dispose(); }
}

describe("MiniMax keys", () => {
  it("accept a global, a China and a Token Plan key once each, keep them where they work, and run a turn on each", async () => {
    const seen: Seen[] = [];
    const minimax = fakeMiniMax(seen);
    const { saved, connect, providers } = await serve(minimax as unknown as typeof fetch);
    vi.stubGlobal("fetch", minimax);

    const global = await connect(GLOBAL_KEY);
    const china = await connect(CHINA_KEY);
    const plan = await connect(PLAN_KEY);
    for (const answer of [global, china, plan]) {
      expect(answer.status).toBe(201);
      expect(answer.text).not.toMatch(/sk-(api|cp)-/);
    }
    expect(saved[global.body.instanceId]).toMatchObject({ driver: "openai-compat", displayName: "MiniMax", config: { url: "https://api.minimax.io/v1", key: GLOBAL_KEY, model: "MiniMax-M3.1-Flash" } });
    // the China key was refused by the global address, then taken by the China one, and saved there
    expect(saved[china.body.instanceId]).toMatchObject({ displayName: "MiniMax key 2", config: { url: "https://api.minimax.cn/v1", key: CHINA_KEY } });
    expect(seen.filter((call) => call.auth === `Bearer ${CHINA_KEY}`).map((call) => call.host)).toEqual(["api.minimax.io", "api.minimax.cn"]);
    expect(saved[plan.body.instanceId]).toMatchObject({ displayName: "MiniMax key 3", config: { url: "https://api.minimax.io/v1", key: PLAN_KEY } });

    // Settings shows MiniMax connected with all three keys, so it never asks for one again
    const minimaxRow = (await providers()).providers.find((provider) => provider.id === "minimax")!;
    expect(minimaxRow.connected.sort()).toEqual([global.body.instanceId, china.body.instanceId, plan.body.instanceId].sort());

    for (const [id, key] of [[global.body.instanceId, GLOBAL_KEY], [china.body.instanceId, CHINA_KEY], [plan.body.instanceId, PLAN_KEY]] as const) {
      seen.length = 0;
      const done = await turn(id, saved[id]!);
      expect(done.completed).toMatchObject({ ok: true });
      const chat = seen.filter((call) => call.path === "/v1/chat/completions");
      expect(chat.length).toBeGreaterThan(0);
      expect(chat.every((call) => call.auth === `Bearer ${key}`)).toBe(true);
      expect(done.models.options.map((option) => option.id)).toContain("MiniMax-M3.1-Flash");
    }
  });

  it("refuse a wrong key in either region, and a key MiniMax turns down with HTTP 200, with one plain line and nothing saved", async () => {
    const seen: Seen[] = [];
    const { saved, connect } = await serve(fakeMiniMax(seen) as unknown as typeof fetch);
    const wrong = await connect("sk-api-not-a-real-key-9999");
    expect(wrong).toMatchObject({ status: 400, body: { check: "wrong_key", error: "MiniMax did not accept this key. Copy it again from your MiniMax account and paste it here." } });
    expect(new Set(seen.map((call) => call.host))).toEqual(new Set(["api.minimax.io", "api.minimax.cn", "api.minimaxi.com"]));
    expect((await connect("sk-api-refused-in-200")).body).toMatchObject({ check: "wrong_key" });
    expect(saved).toEqual({});
  });

  it("keep two keys of one provider apart: named, both connected, and each bot's turn sends its own key", async () => {
    const seen: Seen[] = [];
    const minimax = fakeMiniMax(seen);
    const { saved, connect } = await serve(minimax as unknown as typeof fetch);
    const first = await connect(GLOBAL_KEY, "Work");
    const second = await connect(SECOND_KEY);
    expect(saved[first.body.instanceId]!.displayName).toBe("Work");
    expect(second.body.displayName).toBe("MiniMax key 2");
    const described = Object.entries(saved).map(([instanceId, entry]) => ({ instanceId, driverKind: entry.driver, ...instanceIcon(entry), snapshot: { state: "available" } }));
    expect(described.every((instance) => providerOfInstance(instance)?.id === "minimax")).toBe(true);
    expect(connectedProviders(described).get("minimax")).toHaveLength(2);

    vi.stubGlobal("fetch", minimax);
    seen.length = 0;
    // Mia on key 1, Leo on key 2
    const [mia, leo] = await Promise.all([turn(first.body.instanceId, saved[first.body.instanceId]!), turn(second.body.instanceId, saved[second.body.instanceId]!)]);
    expect(mia.completed).toMatchObject({ ok: true });
    expect(leo.completed).toMatchObject({ ok: true });
    const chat = seen.filter((call) => call.path === "/v1/chat/completions");
    expect(chat.filter((call) => call.auth === `Bearer ${GLOBAL_KEY}`).length).toBeGreaterThan(0);
    expect(chat.filter((call) => call.auth === `Bearer ${SECOND_KEY}`).length).toBeGreaterThan(0);
    expect(chat.every((call) => call.auth === `Bearer ${GLOBAL_KEY}` || call.auth === `Bearer ${SECOND_KEY}`)).toBe(true);
  });
});

describe("a MiniMax key pasted in chat", () => {
  it("is told apart from a secret for code by its label", () => {
    expect(providerKeyLabel("MiniMax API key")?.id).toBe("minimax");
    expect(providerKeyLabel("minimax key 2")?.id).toBe("minimax");
    expect(providerKeyLabel("my groq key")?.id).toBe("groq");
    expect(providerKeyLabel("MINIMAX_API_KEY")).toBeUndefined();
    expect(providerKeyLabel("Notion token")).toBeUndefined();
  });

  const said = (role: "user" | "bot", text: string) => ({ id: text, at: 0, role, kind: "text", text }) as Message;
  const bot = (id: string, name: string) => ({ id, name, threadId: `t-${id}`, modelSelection: { instanceId: "opencodeGo", model: "opencode/big-pickle" } }) as unknown as BotRecord;

  async function chat(messages: Message[], body: Record<string, unknown>, providerRoutes: Awaited<ReturnType<typeof serve>>["providerRoutes"], switched: Array<[string, string]>, refuse: Set<string> = new Set()) {
    const mia = bot("mia", "Mia"), leo = bot("leo", "Leo");
    const route = createInternalAiKeyRoutes({
      caller: () => ({ bot: mia, threadId: "t-mia" }), requireActive: () => {}, path: () => messages, bots: () => [mia, leo],
      connect: providerRoutes.connect,
      switchModel: (one, selection): KeySwitch => { if (refuse.has(one.name)) return "needs_ok"; switched.push([one.name, `${selection.instanceId}/${selection.model}`]); return "switched"; },
    });
    const server = createServer(async (req, res) => {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (!await dispatchRoutes([route], { req, res, url, path: url.pathname, method: req.method ?? "GET", auth: { kind: "loopback", scopes: ["admin"] } as unknown as RequestAuth, json, readBody })) json(res, 404, {});
    });
    servers.push(server);
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
    const response = await realFetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/internal/ai-keys`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const text = await response.text();
    return { status: response.status, body: JSON.parse(text) as Record<string, any>, text };
  }

  it("is connected by the bot from the person's own message, checked, moved onto by every bot asked, and runs a turn, with the key in no answer", async () => {
    const seen: Seen[] = [];
    const minimax = fakeMiniMax(seen);
    const { saved, providerRoutes } = await serve(minimax as unknown as typeof fetch);
    const switched: Array<[string, string]> = [];
    const messages = [said("user", `here is my minimax key ${CHINA_KEY} use it for all bots`)];
    const answer = await chat(messages, { provider: "MiniMax", useFor: ["all"] }, providerRoutes, switched);
    expect(answer.status).toBe(200);
    expect(answer.text).not.toContain(CHINA_KEY);
    const [id, entry] = Object.entries(saved)[0]!;
    expect(entry).toMatchObject({ displayName: "MiniMax", config: { url: "https://api.minimax.cn/v1", key: CHINA_KEY, model: "MiniMax-M3.1-Flash" } });
    expect(answer.body).toMatchObject({ instanceId: id, name: "MiniMax", switched: ["Mia", "Leo"] });
    expect(answer.body.text).toContain("Mia and Leo now use it with MiniMax-M3.1-Flash.");
    expect(switched).toEqual([["Mia", `${id}/MiniMax-M3.1-Flash`], ["Leo", `${id}/MiniMax-M3.1-Flash`]]);

    // the same paste again is the same connection, never a copy
    const again = await chat(messages, { provider: "minimax" }, providerRoutes, []);
    expect(again.body).toMatchObject({ instanceId: id });
    expect(Object.keys(saved)).toHaveLength(1);

    vi.stubGlobal("fetch", minimax);
    seen.length = 0;
    const done = await turn(id, saved[id]!);
    expect(done.completed).toMatchObject({ ok: true });
    expect(seen.filter((call) => call.path === "/v1/chat/completions").every((call) => call.host === "api.minimax.cn" && call.auth === `Bearer ${CHINA_KEY}`)).toBe(true);
  });

  it("takes the labelled one of two pasted keys, names it, and moves only the bot named", async () => {
    const { saved, providerRoutes } = await serve(fakeMiniMax([]) as unknown as typeof fetch);
    const switched: Array<[string, string]> = [];
    const messages = [said("user", `I have two MiniMax keys\nKey 1: ${GLOBAL_KEY}\nKey 2: ${SECOND_KEY}`)];
    await chat(messages, { provider: "MiniMax", keyName: "Key 1" }, providerRoutes, []);
    const second = await chat(messages, { provider: "MiniMax", keyName: "Key 2", name: "Key 2", useFor: ["Leo", "Rex"] }, providerRoutes, switched, new Set());
    expect(Object.values(saved).map((entry) => [entry.displayName, (entry.config as { key: string }).key])).toEqual([["MiniMax", GLOBAL_KEY], ["Key 2", SECOND_KEY]]);
    expect(switched.map(([name]) => name)).toEqual(["Leo"]);
    expect(second.body.text).toContain("No bot is called Rex.");
  });

  it("refuses a wrong key in one plain line and saves nothing, asks in chat when no key was pasted, and says when a bot needs the person's OK", async () => {
    const { saved, providerRoutes } = await serve(fakeMiniMax([]) as unknown as typeof fetch);
    const wrong = await chat([said("user", "my minimax key sk-api-not-a-real-key-9999")], { provider: "MiniMax" }, providerRoutes, []);
    expect(wrong.body).toMatchObject({ failed: true });
    expect(wrong.body.text).toContain("MiniMax did not accept this key.");
    expect(saved).toEqual({});
    const none = await chat([said("user", "can you use minimax?")], { provider: "MiniMax" }, providerRoutes, []);
    expect(none.body).toMatchObject({ missing: true });
    expect(none.body.text).toContain("paste it in this chat");
    expect(none.body.text).toContain("never send them to Settings or the Vault");
    const held = await chat([said("user", `minimax key: ${GLOBAL_KEY}`)], { provider: "MiniMax", useFor: ["me", "Leo"] }, providerRoutes, [], new Set(["Leo"]));
    expect(held.body.needsOk).toEqual(["Leo"]);
    expect(held.body.text).toContain("Leo stayed on its current AI");
    expect((await chat([], { provider: "Acme AI" }, providerRoutes, [])).status).toBe(400);
  });
});
