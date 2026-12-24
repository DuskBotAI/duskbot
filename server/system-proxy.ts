import { randomUUID } from "node:crypto";
import type { Dispatcher } from "undici";
import { isIP } from "node:net";
import { addressClass } from "../electron/egress-addresses.mjs";

/** asked of the desktop main process: `rule` is Chromium's `session.resolveProxy` answer for `url` (PAC syntax,
 * "PROXY host:port; DIRECT"), so the computer's own proxy settings, PAC script and WPAD apply; null when it has none */
export type ProxyResolveRequest = { type: "duskbot:resolve-proxy"; requestId: string; url: string };
export type ProxyResolveResult = { type: "duskbot:resolve-proxy-result"; requestId: string; rule: string | null };

export type ProxyRoute = { kind: "direct" } | { kind: "proxy"; uri: string };
const DIRECT: ProxyRoute = { kind: "direct" };
const SCHEMES: Record<string, string> = { PROXY: "http", HTTPS: "https", SOCKS5: "socks5" };

/** the first entry of a PAC answer this process can speak; SOCKS (v4) and malformed entries are skipped */
export function routeFromRule(rule: string | null | undefined): ProxyRoute {
  for (const entry of String(rule ?? "").split(";")) {
    const [kind = "", address = ""] = entry.trim().split(/\s+/);
    if (/^DIRECT$/i.test(kind)) return DIRECT;
    const scheme = SCHEMES[kind.toUpperCase()];
    if (scheme && /^(\[[0-9a-f:.]+\]|[^\s/@:[\]]+):\d{1,5}$/i.test(address)) return { kind: "proxy", uri: `${scheme}://${address}` };
  }
  return DIRECT;
}

/** A desktop app older than this harness never answers; after one unanswered ask the harness goes direct for
 * `quietMs` instead of making every new origin wait out the timeout. */
export function createProxyResolver(send: (message: ProxyResolveRequest) => boolean, { timeoutMs = 2_000, quietMs = 10 * 60_000, now = Date.now } = {}) {
  const pending = new Map<string, (rule: string | null) => void>();
  let quietUntil = 0;
  return {
    resolve(url: string): Promise<string | null> {
      if (now() < quietUntil) return Promise.resolve(null);
      return new Promise((resolve) => {
        const requestId = randomUUID();
        const timer = setTimeout(() => { pending.delete(requestId); quietUntil = now() + quietMs; resolve(null); }, timeoutMs);
        timer.unref?.();
        pending.set(requestId, (rule) => { clearTimeout(timer); pending.delete(requestId); resolve(rule); });
        if (!send({ type: "duskbot:resolve-proxy", requestId, url })) pending.get(requestId)!(null);
      });
    },
    receive(raw: unknown): boolean {
      if (!raw || typeof raw !== "object" || (raw as { type?: unknown }).type !== "duskbot:resolve-proxy-result") return false;
      const message = raw as Partial<ProxyResolveResult>;
      if (typeof message.requestId === "string") pending.get(message.requestId)?.(typeof message.rule === "string" ? message.rule : null);
      return true;
    },
  };
}

/** this machine, its network and mDNS names: a proxy elsewhere cannot reach them */
export function alwaysDirect(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase().replace(/\.$/, "");
  if (isIP(host)) return addressClass(host) !== "public";
  return host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local");
}

const PROXY_ENV = ["HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy"];
export const envProxySet = (env: NodeJS.ProcessEnv) => PROXY_ENV.some((name) => Boolean(env[name]?.trim()));

/**
 * The harness's own outbound fetch, WebSocket and EventSource follow the computer's proxy: a proxy the person set in the
 * environment wins, otherwise each origin goes where Chromium's resolver says (cached for `ttlMs`). Engines, MCP
 * servers and the bot box are separate processes and keep their own env.
 */
export async function systemProxyDispatcher({ resolve, env = process.env, ttlMs = 60_000, now = Date.now }: {
  resolve: (url: string) => Promise<string | null>;
  env?: NodeJS.ProcessEnv;
  ttlMs?: number;
  now?: () => number;
}): Promise<Dispatcher> {
  const { Agent, EnvHttpProxyAgent, ProxyAgent, Socks5ProxyAgent } = await import("undici");
  const direct = new Agent();
  const fromEnv = envProxySet(env) ? new EnvHttpProxyAgent({
    httpProxy: env.http_proxy || env.HTTP_PROXY || "",
    httpsProxy: env.https_proxy || env.HTTPS_PROXY || "",
    noProxy: env.no_proxy || env.NO_PROXY || "",
  }) : null;
  const proxies = new Map<string, Dispatcher>();
  const routes = new Map<string, { at: number; route: Promise<ProxyRoute> }>();
  const via = (route: ProxyRoute): Dispatcher => {
    if (route.kind === "direct") return direct;
    let agent = proxies.get(route.uri);
    if (!agent) proxies.set(route.uri, agent = route.uri.startsWith("socks5:") ? new Socks5ProxyAgent(route.uri) : new ProxyAgent(route.uri));
    return agent;
  };
  const routeFor = (origin: string): Promise<ProxyRoute> => {
    const cached = routes.get(origin);
    if (cached && now() - cached.at < ttlMs) return cached.route;
    const route = resolve(`${origin}/`).then(routeFromRule, () => DIRECT);
    routes.set(origin, { at: now(), route });
    return route;
  };
  return direct.compose((dispatch) => (opts, handler) => {
    const origin = new URL(String(opts.origin));
    if (alwaysDirect(origin.hostname)) return dispatch(opts, handler);
    if (fromEnv) return fromEnv.dispatch(opts, handler);
    void routeFor(origin.origin).then((route) => {
      try {
        via(route).dispatch(opts, handler);
      } catch (error) {
        handler.onResponseError?.(null as never, error instanceof Error ? error : new Error(String(error)));
      }
    });
    return true;
  });
}

type ParentPort = { on(event: "message", listener: (event: { data?: unknown }) => void): void; postMessage(message: object): void };

export async function installSystemProxy(port: ParentPort, env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const resolver = createProxyResolver((message) => {
    try { port.postMessage(message); return true; } catch { return false; }
  });
  port.on("message", ({ data }) => { resolver.receive(data); });
  const { setGlobalDispatcher } = await import("undici");
  setGlobalDispatcher(await systemProxyDispatcher({ resolve: resolver.resolve, env }));
}

// Only Electron's utility process supplies parentPort (the desktop app's harness); plain Node leaves it absent.
const parentPort = (process as NodeJS.Process & { parentPort?: ParentPort }).parentPort;
if (parentPort) void installSystemProxy(parentPort).catch((error) => console.warn(`system proxy: ${(error as Error).message}`));
