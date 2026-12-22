import { createHmac } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Duplex } from "node:stream";
import { extname, join, normalize, resolve, sep } from "node:path";
import { clientIp, networkIp, rateIp } from "../../dashboard/server/client-ip.ts";
import type { ObjectStore } from "../../dashboard/server/pages/object-store.ts";
import { adminRoutes } from "./admin/routes.ts";
import { artifactRoutes } from "./artifacts/routes.ts";
import { createArtifactService, type LiveHooks, type Mail, type Viewer } from "./artifacts/service.ts";
import type { AccountClient } from "./auth/account-client.ts";
import { createLiveTokens } from "./auth/live-token.ts";
import { authRoutes } from "./auth/routes.ts";
import { createSessions, type SignedIn } from "./auth/session.ts";
import { verifyBotToken } from "./auth/tokens.ts";
import { botRoutes } from "./bot/routes.ts";
import type { ArtifactsConfig } from "./config.ts";
import type { Ctx, Deps } from "./context.ts";
import type { ArtifactRecord, ArtifactsRepo } from "./db/types.ts";
import type { Role } from "../../../shared/artifacts.ts";
import type { DocStore, DocVersionSink } from "./doc-store.ts";
import { HttpError, fail, match, readJson, send, sendBytes, type Route } from "./http.ts";
import { createLimiter, type Limiter } from "./rate.ts";
import { reportRoutes } from "./reports/routes.ts";
import { ROBOTS_TAG, SHELL_ROBOTS_TXT, setBaseHeaders, setShellHeaders, shellCsp } from "./security/headers.ts";
import { shareRoutes } from "./share/routes.ts";
import { createModeration, type Moderation } from "./moderation/moderation.ts";
import type { ScanRunner } from "./moderation/runner.ts";
import { createMemoryModerationStore, type ModerationStore } from "./moderation/store.ts";

/** an IPv6 address's /56, from the /64 the REST limits key on; anything else as it is */
export function liveIp(address: string): string {
  const v64 = rateIp(address);
  const m = /^([0-9a-f]{1,4}):([0-9a-f]{1,4}):([0-9a-f]{1,4}):([0-9a-f]{1,4})::\/64$/.exec(v64);
  return m ? `${m[1]}:${m[2]}:${m[3]}:${(parseInt(m[4]!, 16) & 0xff00).toString(16)}::/56` : v64;
}

/** /v1/health answers 503 when the database takes longer than this to answer a ping */
export const HEALTH_PING_TIMEOUT_MS = 2_000;

export type UpgradeHandler = (req: IncomingMessage, socket: Duplex, head: Buffer) => void;
export type RequestHandler = (req: IncomingMessage, res: ServerResponse) => void;

export interface AppOptions {
  config: ArtifactsConfig;
  repo: ArtifactsRepo;
  objects: ObjectStore;
  /** the doc store, given the sink every doc version is cut through (the service's cutDocVersion) */
  docs: (sink: DocVersionSink) => DocStore;
  accounts: AccountClient | null;
  mail?: Mail | null;
  live?: LiveHooks & { upgrade?: UpgradeHandler };
  /** the user-content host's handler; without one that host answers 404 */
  usercontent?: RequestHandler | null;
  version?: string;
  now?: () => number;
  limiter?: Limiter;
  log?: (line: string) => void;
  /** a request that failed unexpectedly, for the error reporter */
  onError?: (error: unknown) => void;
  /** the automatic check's state (MongoDB in production, memory otherwise), its scan runner and the user-content probe */
  moderation?: { store?: ModerationStore; runner?: ScanRunner; probeUsercontent?: () => Promise<{ ok: boolean; status: number | null }> };
}

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8", ".map": "application/json", ".webmanifest": "application/manifest+json" };
const USERCONTENT_PLACEHOLDER = "__DUSK_USERCONTENT__";
const SPA_PATHS = /^\/(?:$|a\/|p\/|auth\/|trash$|shared$)/;
const BOT_BODY_PREVIEW = 2 * 1024 * 1024 + 64 * 1024;

export function createArtifactsApp(options: AppOptions) {
  const { config, repo } = options;
  const log = options.log ?? (line => console.warn(line));
  const now = options.now ?? Date.now;
  const limiter = options.limiter ?? createLimiter(now, (id, windowEndsAt) => repo.hitRate(id, windowEndsAt), log);
  const sessions = createSessions({ repo, secret: config.sessionSecret, secure: config.publicUrl.startsWith("https:"), accounts: options.accounts, now, log });
  const liveTokens = createLiveTokens(config.sessionSecret, now);
  const service = createArtifactService({ repo, objects: options.objects, docs: options.docs({ cutDocVersion: (id, version) => service.cutDocVersion(id, version) }), limiter, publicUrl: config.publicUrl, secret: config.sessionSecret,
    publicViewing: config.publicViewing, linkEdit: config.linkEdit, live: options.live, mail: options.mail, accounts: options.accounts, reportEmails: config.reportEmails, now, log,
    onChange: (record, why, sharerIp) => moderation.changed(record, why, sharerIp) });
  const moderation: Moderation = createModeration({ repo, service, store: options.moderation?.store ?? createMemoryModerationStore(() => "all" in repo ? (repo as { all(): ArtifactRecord[] }).all() : []),
    scanning: config.moderation, autoHold: config.autoHold, publicUrl: config.publicUrl, usercontentOrigin: config.usercontentOrigin, reportEmails: config.reportEmails, mail: options.mail ?? null,
    closeLive: id => { try { options.live?.closeArtifact(id); } catch (error) { log(`live: closing ${id} failed (${(error as Error).message})`); } },
    runner: options.moderation?.runner, probeUsercontent: options.moderation?.probeUsercontent, now, log });
  const deps: Deps = { config, repo, service, sessions, liveTokens, limiter, accounts: options.accounts, log, moderation };
  /** an account whose bot reaches this service before its person ever signed in here: what was shared with its address waits for it */
  async function firstSeen(accountId: string) {
    if (!options.accounts) return null;
    try {
      const profile = await options.accounts.account(accountId);
      if (!profile) return null;
      await sessions.remember(profile);
      return repo.getAccount(accountId);
    } catch (error) {
      log(`bot: reading a new account failed (${(error as Error).message})`);
      return null;
    }
  }
  const routes: Route<Ctx>[] = [...authRoutes(deps), ...artifactRoutes(deps), ...shareRoutes(deps), ...reportRoutes(deps), ...adminRoutes(deps, databaseAnswers), ...botRoutes(deps)];
  const csp = shellCsp({ publicUrl: config.publicUrl, usercontentOrigin: config.usercontentOrigin });
  const shellHost = new URL(config.publicUrl).host;
  const usercontentHost = new URL(config.usercontentOrigin).host;
  const staticRoot = config.staticDir ? resolve(config.staticDir) : null;
  // the web app reads where to frame artifacts from its page: "<mode> <origin>"
  const usercontentMeta = `${config.usercontentMode} ${config.usercontentOrigin}`.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  function context(req: IncomingMessage, res: ServerResponse, url: URL): Ctx {
    const ip = clientIp(req, config.trustProxy);
    const ipHash = createHmac("sha256", config.sessionSecret).update(`ip:${rateIp(ip)}`).digest("base64url").slice(0, 22);
    const networkHash = createHmac("sha256", config.sessionSecret).update(`net:${networkIp(ip)}`).digest("base64url").slice(0, 22);
    let signed: Promise<SignedIn | null> | null = null;
    let parsed: Promise<Record<string, unknown>> | null = null;
    const personOf = (found: SignedIn): Viewer => ({ accountId: found.account._id, email: found.account.email, kind: "person", ipHash, networkHash, account: found.account });
    const anon: Viewer = { accountId: null, email: null, kind: "anon", ipHash, networkHash };
    const sameOrigin = () => {
      if (req.headers.origin !== config.publicUrl) fail(403, "forbidden", "Request is not allowed.");
      // a body must be JSON; a bodiless POST (restore, view) is covered by the Origin check and, signed in, the CSRF header
      const hasBody = Number(req.headers["content-length"] ?? 0) > 0 || req.headers["transfer-encoding"] !== undefined;
      if (hasBody && !/^application\/json\s*(;|$)/i.test(req.headers["content-type"] ?? "")) fail(415, "invalid", "Send JSON.");
    };
    const ctx: Ctx = {
      req, res, url, ipHash,
      signedIn: () => (signed ??= sessions.read(req)),
      async viewer() { const found = await ctx.signedIn(); return found ? personOf(found) : anon; },
      async mutation() {
        sameOrigin();
        const found = await ctx.signedIn();
        if (!found) return fail(401, "sign_in_required", "Sign in to continue.");
        if (!sessions.csrfOk(req, found.session)) fail(403, "csrf", "Refresh the page and try again.");
        return { signedIn: found, viewer: personOf(found) };
      },
      async sameSite() {
        sameOrigin();
        const found = await ctx.signedIn();
        return found && sessions.csrfOk(req, found.session) ? personOf(found) : anon;
      },
      async bot() {
        const header = req.headers.authorization ?? "";
        const check = header.startsWith("Bearer ") ? verifyBotToken(header.slice(7).trim(), config.verifyKeys, now()) : { ok: false as const, reason: "format" as const };
        if (!check.ok) { if (header) log(`bot: token refused (${check.reason})`); return fail(401, "invalid_token", "The artifacts token is missing or expired. Get a new one."); }
        const account = await repo.getAccount(check.payload.sub) ?? await firstSeen(check.payload.sub);
        if (account?.deletedAt) fail(401, "invalid_token", "This account was deleted.");
        let botName: string | undefined;
        if (req.method === "POST" || req.method === "PUT") {
          const body = await ctx.body(BOT_BODY_PREVIEW);
          if (typeof body.botName === "string") botName = body.botName.replace(/\s+/g, " ").trim().slice(0, 60) || undefined;
        }
        return { accountId: check.payload.sub, email: account?.email || null, kind: "bot", ipHash, networkHash, account, scope: check.payload.scope, ...(botName ? { botName } : {}) };
      },
      body: (maxBytes = 64 * 1024) => (parsed ??= Number(req.headers["content-length"] ?? 0) > 0 || req.headers["transfer-encoding"] !== undefined ? readJson(req, maxBytes) : Promise.resolve({})),
    };
    return ctx;
  }

  async function serveStatic(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
    if (!staticRoot || (req.method !== "GET" && req.method !== "HEAD")) return false;
    let decoded: string;
    try { decoded = decodeURIComponent(path); } catch { return false; }
    let target = normalize(join(staticRoot, decoded));
    if (target !== staticRoot && !target.startsWith(staticRoot + sep)) return false;
    let info = await stat(target).catch(() => null);
    if (!info?.isFile()) {
      if (!SPA_PATHS.test(path)) return false;
      target = join(staticRoot, "index.html");
      info = await stat(target).catch(() => null);
      if (!info?.isFile()) return false;
    }
    const type = TYPES[extname(target)] ?? "application/octet-stream";
    setShellHeaders(res, csp);
    const immutable = path.startsWith("/assets/");
    let body = req.method === "HEAD" ? Buffer.alloc(0) : await readFile(target);
    if (extname(target) === ".html" && body.length) body = Buffer.from(body.toString("utf8").replaceAll(USERCONTENT_PLACEHOLDER, usercontentMeta));
    sendBytes(res, 200, body, { "content-type": type,
      ...(immutable ? { "cache-control": "public, max-age=31536000, immutable" } : {}) });
    return true;
  }

  async function databaseAnswers(): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([repo.ping(), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`no answer in ${HEALTH_PING_TIMEOUT_MS} ms`)), HEALTH_PING_TIMEOUT_MS); })]);
      return true;
    } catch (error) {
      log(`health: database ping failed (${(error as Error).message})`);
      return false;
    } finally { clearTimeout(timer); }
  }

  async function handleShell(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", config.publicUrl);
    const path = url.pathname;
    setBaseHeaders(res);
    if (path === "/v1/health" && req.method === "GET") {
      if (!await databaseAnswers()) return send(res, 503, { ok: false, error: "The database is not answering." });
      return send(res, 200, { ok: true, version: options.version ?? null, store: config.mongo ? "mongodb" : "memory" });
    }
    if (path === "/robots.txt") return sendBytes(res, 200, SHELL_ROBOTS_TXT, { "content-type": "text/plain; charset=utf-8" });
    const found = match(routes, req.method ?? "GET", path);
    if (found === "method") return send(res, 405, { error: "invalid", message: "Method not allowed." });
    if (found) return found.route.handler(context(req, res, url), found.params);
    if (await serveStatic(req, res, path)) return;
    send(res, 404, { error: "not_found", message: "Not found." });
  }

  function handle(req: IncomingMessage, res: ServerResponse) {
    const host = (req.headers.host ?? "").toLowerCase();
    if (host === usercontentHost) {
      if (options.usercontent) return options.usercontent(req, res);
      res.setHeader("x-robots-tag", ROBOTS_TAG);
      if ((req.url ?? "").split("?")[0] === "/robots.txt") return sendBytes(res, 200, "User-agent: *\nDisallow: /\n", { "content-type": "text/plain; charset=utf-8" });
      return sendBytes(res, 404, "Not found.", { "content-type": "text/plain; charset=utf-8" });
    }
    // a request naming another host (a probe or a misrouted proxy) gets nothing from either site
    if (host !== shellHost && !config.dev) return sendBytes(res, 421, "Misdirected request.", { "content-type": "text/plain; charset=utf-8" });
    handleShell(req, res).catch(error => {
      if (res.headersSent) { res.destroy(); return; }
      if (error instanceof HttpError) return send(res, error.status, { error: error.code, message: error.message, ...error.fields });
      options.onError?.(error);
      log(`request ${req.method} ${(req.url ?? "").split("?")[0]} failed: ${(error as Error)?.stack ?? error}`);
      send(res, 500, { error: "unavailable", message: "Something went wrong. Try again." });
    });
  }

  function upgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
    const host = (req.headers.host ?? "").toLowerCase();
    const path = (req.url ?? "").split("?")[0];
    if ((host === shellHost || config.dev) && path === "/v1/live" && options.live?.upgrade) return options.live.upgrade(req, socket, head);
    socket.end("HTTP/1.1 404 Not Found\r\nconnection: close\r\ncontent-length: 0\r\n\r\n");
  }

  /** What a live grant may do now, read from the artifact and the account as they are, never from the token. */
  async function liveAccess(grant: { artifactId: string; accountId: string | null }): Promise<{ role: Role; linkEdit: boolean }> {
    const record = await repo.getArtifact(grant.artifactId);
    if (!record) return { role: "none", linkEdit: false };
    const account = grant.accountId ? await repo.getAccount(grant.accountId) : null;
    if (grant.accountId && account?.deletedAt) return { role: "none", linkEdit: false };
    return service.liveAccess(record, { accountId: grant.accountId, email: account?.email || null, kind: grant.accountId ? "person" : "anon", ipHash: "" });
  }
  /** the live socket's client, for the guest limits: an IPv4 address, or an IPv6 /56 (one home or office gets a /56 or
   * more, so a /64 per request would hand one sender a fresh budget each time) */
  const liveClientKey = (req: IncomingMessage) => createHmac("sha256", config.sessionSecret).update(`live:${liveIp(clientIp(req, config.trustProxy))}`).digest("base64url").slice(0, 22);
  const liveSignedIn = async (req: IncomingMessage) => !!(await sessions.read(req));

  return { handle, upgrade, service, sessions, liveTokens, verifyLiveToken: liveTokens.verify, liveAccess, liveClientKey, liveSignedIn, limiter, sweep: () => service.sweep(), moderation };
}
export type ArtifactsApp = ReturnType<typeof createArtifactsApp>;
