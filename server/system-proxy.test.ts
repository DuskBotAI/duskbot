import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { alwaysDirect, createProxyResolver, installSystemProxy, routeFromRule, type ProxyResolveRequest } from "./system-proxy.ts";

const LEGACY = Symbol.for("undici.globalDispatcher.1");
const CURRENT = Symbol.for("undici.globalDispatcher.2");
const globals = globalThis as unknown as Record<symbol, unknown>;
const saved = { legacy: globals[LEGACY], current: globals[CURRENT] };
const servers: Server[] = [];

afterEach(async () => {
  globals[LEGACY] = saved.legacy;
  globals[CURRENT] = saved.current;
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => { server.closeAllConnections(); server.close(done); })));
});

async function listen(handler: Parameters<typeof createServer>[1]): Promise<{ server: Server; port: number }> {
  const server = createServer(handler);
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return { server, port: (server.address() as AddressInfo).port };
}

/** an HTTP proxy that answers plain requests itself and refuses CONNECT, recording what reached it */
async function fakeProxy() {
  const seen: string[] = [];
  const { server, port } = await listen((request, response) => {
    seen.push(`${request.method} ${request.url}`);
    response.end("via proxy");
  });
  server.on("connect", (request, socket) => {
    seen.push(`CONNECT ${request.url}`);
    socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
  });
  return { seen, port };
}

function fakeParent(answer: (request: ProxyResolveRequest) => string | null) {
  const asked: string[] = [];
  const listeners: Array<(event: { data?: unknown }) => void> = [];
  return {
    asked,
    on(_event: "message", listener: (event: { data?: unknown }) => void) { listeners.push(listener); },
    postMessage(message: object) {
      const request = message as ProxyResolveRequest;
      asked.push(request.url);
      queueMicrotask(() => { for (const listener of listeners) listener({ data: { type: "duskbot:resolve-proxy-result", requestId: request.requestId, rule: answer(request) } }); });
    },
  };
}

describe("routeFromRule", () => {
  it("takes the first entry this process speaks", () => {
    expect(routeFromRule("PROXY proxy.corp:8080; DIRECT")).toEqual({ kind: "proxy", uri: "http://proxy.corp:8080" });
    expect(routeFromRule("HTTPS secure.corp:443")).toEqual({ kind: "proxy", uri: "https://secure.corp:443" });
    expect(routeFromRule("SOCKS old.corp:1080; SOCKS5 new.corp:1080")).toEqual({ kind: "proxy", uri: "socks5://new.corp:1080" });
    expect(routeFromRule("PROXY [fd00::1]:3128")).toEqual({ kind: "proxy", uri: "http://[fd00::1]:3128" });
    expect(routeFromRule("DIRECT; PROXY proxy.corp:8080")).toEqual({ kind: "direct" });
  });

  it("goes direct for no answer or one it cannot use", () => {
    for (const rule of [null, "", "SOCKS old.corp:1080", "PROXY user@evil:80", "PROXY no-port", "QUIC x:443"]) {
      expect(routeFromRule(rule), String(rule)).toEqual({ kind: "direct" });
    }
  });
});

describe("alwaysDirect", () => {
  it("keeps this machine, its network and mDNS names off the proxy", () => {
    for (const host of ["localhost", "app.localhost", "127.0.0.1", "[::1]", "192.168.1.20", "10.0.0.5", "100.101.102.103", "169.254.1.1", "[fe80::1]", "my-mac.local", "my-mac.local."]) {
      expect(alwaysDirect(host), host).toBe(true);
    }
    for (const host of ["models.dev", "api.openai.com", "8.8.8.8", "[2606:4700::1111]", "local.example.com"]) expect(alwaysDirect(host), host).toBe(false);
  });
});

describe("createProxyResolver", () => {
  it("answers null when the parent never replies or cannot be reached", async () => {
    expect(await createProxyResolver(() => true, { timeoutMs: 10 }).resolve("https://models.dev/")).toBeNull();
    expect(await createProxyResolver(() => false).resolve("https://models.dev/")).toBeNull();
  });

  it("stops asking a parent that never answers, then tries again later", async () => {
    let clock = 0;
    const sent: string[] = [];
    const resolver = createProxyResolver((request) => { sent.push(request.url); return true; }, { timeoutMs: 10, quietMs: 1_000, now: () => clock });
    expect(await resolver.resolve("https://models.dev/")).toBeNull();
    expect(await resolver.resolve("https://api.openai.com/")).toBeNull();
    expect(sent).toEqual(["https://models.dev/"]);
    clock = 1_000;
    expect(await resolver.resolve("https://api.openai.com/")).toBeNull();
    expect(sent).toEqual(["https://models.dev/", "https://api.openai.com/"]);
  });

  it("drops an answer of the wrong shape", async () => {
    const resolver = createProxyResolver((request) => {
      queueMicrotask(() => resolver.receive({ type: "duskbot:resolve-proxy-result", requestId: request.requestId, rule: 42 }));
      return true;
    });
    expect(await resolver.resolve("https://models.dev/")).toBeNull();
  });
});

describe("installSystemProxy", () => {
  it("sends the harness's own fetch through the proxy the computer's settings name", async () => {
    const proxy = await fakeProxy();
    const parent = fakeParent(() => `PROXY 127.0.0.1:${proxy.port}; DIRECT`);
    await installSystemProxy(parent, {});

    const response = await fetch("http://models.example.test/api.json");
    expect(await response.text()).toBe("via proxy");
    expect(proxy.seen).toEqual(["GET http://models.example.test/api.json"]);
    expect(parent.asked).toEqual(["http://models.example.test/"]);

    await expect(fetch("https://models.example.test/api.json")).rejects.toThrow();
    expect(proxy.seen).toContain("CONNECT models.example.test:443");
    expect(parent.asked).toEqual(["http://models.example.test/", "https://models.example.test/"]);
  });

  it("asks once per origin and goes direct where the settings say so", async () => {
    const proxy = await fakeProxy();
    const target = await listen((_request, response) => response.end("direct"));
    const parent = fakeParent((request) => (request.url.includes("bypassed") ? "DIRECT" : `PROXY 127.0.0.1:${proxy.port}`));
    await installSystemProxy(parent, {});

    await fetch("http://models.example.test/a").then((response) => response.text());
    await fetch("http://models.example.test/b").then((response) => response.text());
    expect(parent.asked).toEqual(["http://models.example.test/"]);

    const local = await fetch(`http://127.0.0.1:${target.port}/`);
    expect(await local.text()).toBe("direct");
    const named = await fetch(`http://localhost:${target.port}/`);
    expect(await named.text()).toBe("direct");
    expect(parent.asked).toEqual(["http://models.example.test/"]);

    await expect(fetch("http://bypassed.example.test/", { signal: AbortSignal.timeout(5_000) })).rejects.toThrow();
    expect(proxy.seen).toEqual(["GET http://models.example.test/a", "GET http://models.example.test/b"]);
  });

  it("keeps a proxy the person set in the environment over the system one, loopback still direct", async () => {
    const system = await fakeProxy();
    const own = await fakeProxy();
    const target = await listen((_request, response) => response.end("direct"));
    const parent = fakeParent(() => `PROXY 127.0.0.1:${system.port}`);
    await installSystemProxy(parent, { HTTP_PROXY: `http://127.0.0.1:${own.port}` });

    expect(await (await fetch("http://models.example.test/")).text()).toBe("via proxy");
    expect(await (await fetch(`http://127.0.0.1:${target.port}/`)).text()).toBe("direct");
    expect(own.seen).toEqual(["GET http://models.example.test/"]);
    expect(system.seen).toEqual([]);
    expect(parent.asked).toEqual([]);
  });
});
