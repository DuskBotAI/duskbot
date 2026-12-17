// The account service's side of dusk Artifacts: it stays the source of truth for who someone is. It signs the bots'
// short-lived `dusk_ar_` tokens (Ed25519, verified offline by the artifacts service), runs the web sign-in handoff
// (a single-use code redeemed over the internal secret), answers account re-checks and address lookups for sharing,
// sends the sign-up invite to people sharing reaches who have no account, and tells the artifacts service when an
// account is deleted.
import { createHash, randomBytes, sign, timingSafeEqual } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";
import { join } from "node:path";
import { artifactsHomeSignature } from "../../../../server/artifacts/access.ts";
import { ARTIFACT_SERVER_GRANT, SERVER_KEY } from "../../../../server/artifacts/server-link.ts";
import { ARTIFACT_ID, ARTIFACT_ROUTES, BOT_SHARE_SCOPE, requestsShare } from "../../../../shared/artifacts.ts";
import { cleanEmail } from "../../../../shared/email-address.ts";
import { parseEntitlementSigner, type EntitlementSigner } from "../../../../shared/entitlement.ts";
import { createJsonStore } from "../billing/json-store.ts";
import type { StoredCloud } from "../clouds/types.ts";

export const ARTIFACT_TOKEN_TTL_S = 3600;
export const HANDOFF_CODE_TTL_MS = 60_000;
/** sign-up invites one address may get a day, whoever sends them; the artifacts service also limits each sender */
export const INVITE_MAILS_PER_ADDRESS = 3;
const loopback = (hostname: string) => ["127.0.0.1", "localhost", "[::1]"].includes(hostname) || hostname.endsWith(".localhost");
const HOME_SKEW_MS = 300_000, MAX_CODES = 10_000, MAX_NONCES = 10_000;
const RETRY_EVERY_MS = 60_000, RETRY_MAX_MS = 6 * 3_600_000, NOTICE_KEPT_MS = 30 * 86_400_000;
const INVITE_WINDOW_MS = 86_400_000, MAX_INVITE_ADDRESSES = 10_000;
/** self-hosted servers one account may link (the least recently used one goes past it), and in all */
export const SERVER_GRANTS_PER_ACCOUNT = 20;
const MAX_SERVER_GRANTS = 50_000, GRANT_USED_EVERY_MS = 86_400_000;

/** A deletion the artifacts service has not confirmed yet: kept until it does, so a restart never loses one. */
interface DeletionNotice { accountId: string; at: number; tries: number; nextAt: number }
const validOutbox = (value: unknown): value is { deletions: DeletionNotice[] } => {
  const list = (value as { deletions?: unknown } | null)?.deletions;
  return Array.isArray(list) && list.every(n => n && typeof n.accountId === "string" && [n.at, n.tries, n.nextAt].every(Number.isSafeInteger));
};
/** The sign-up invites each address got in the last day, by the address's digest: kept, so a restart hands out no fresh ones. */
interface InviteLog { mailed: Record<string, number[]> }
const validInviteLog = (value: unknown): value is InviteLog => {
  const mailed = (value as { mailed?: unknown } | null)?.mailed;
  return !!mailed && typeof mailed === "object" && Object.values(mailed).every(times => Array.isArray(times) && times.every(Number.isSafeInteger));
};

/** A self-hosted server's link to an account: only the digest of its `dusk_ag_` grant is kept. */
interface ServerGrant { id: string; accountId: string; server: string; name: string; hash: string; createdAt: number; usedAt: number }
const validServerGrants = (value: unknown): value is { grants: ServerGrant[] } => {
  const list = (value as { grants?: unknown } | null)?.grants;
  return Array.isArray(list) && list.every(g => g && typeof g.id === "string" && typeof g.accountId === "string" && typeof g.server === "string" && typeof g.hash === "string"
    && typeof g.name === "string" && Number.isSafeInteger(g.createdAt) && Number.isSafeInteger(g.usedAt));
};

export interface ArtifactsAccount { id: string; name?: string | null; email: string; avatarUrl?: string | null; createdAt: number }
export interface ArtifactsInviteMail { to: string; from: string; title: string; artifactId: string }
export interface ArtifactsTokenAnswer { cloudContractVersion: 1; url: string; token: string; expiresAt: number }
export interface ArtifactsServerGrantAnswer { cloudContractVersion: 1; grant: string; account: string }

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const header = (headers: IncomingHttpHeaders, key: string) => typeof headers[key] === "string" ? headers[key] as string : "";
const sameSecret = (given: string, secret: string) => {
  const a = Buffer.from(digest(given)), b = Buffer.from(digest(secret));
  return timingSafeEqual(a, b);
};

/** Security: the artifacts service's address is https, or loopback in development and tests; only its origin is kept. */
export function artifactsOrigin(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || (url.protocol === "http:" && loopback(url.hostname)) ? url.origin : null;
  } catch {
    return null;
  }
}

/** `share`: the requesting harness declared share_artifact (ARTIFACT_TOKEN_REQUEST), so the token may change sharing. */
export function signArtifactToken(signer: EntitlementSigner, input: { accountId: string; src: string; now: number; jti: string; share?: boolean }): { token: string; expiresAt: number } {
  const iat = Math.floor(input.now / 1000), exp = iat + ARTIFACT_TOKEN_TTL_S;
  const payload = { v: 1, kid: signer.kid, sub: input.accountId, aud: "artifacts", scope: input.share ? ["bot:write", BOT_SHARE_SCOPE] : ["bot:write"], src: input.src, iat, exp, jti: input.jti };
  // the signature covers the base64url payload alone (apps/artifacts/server/auth/tokens.ts verifies exactly that)
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return { token: `dusk_ar_${body}.${sign(null, Buffer.from(body), signer.privateKey).toString("base64url")}`, expiresAt: exp * 1000 };
}

export function createArtifactsLink(options: {
  url: string; internalSecret: string; signer: EntitlementSigner;
  /** Where the deletion outbox is kept (MongoDB's `stores` in production, a JSON file in tests and fixtures). */
  dataDir: string;
  clouds: { get(id: string): StoredCloud | null };
  unseal(value: string): string;
  account(id: string): ArtifactsAccount | null;
  accountByEmail?(email: string): ArtifactsAccount | null;
  /** sends the dusk bot sign-up invite for an artifact; delivery failures are the mailer's to log */
  inviteMail?(message: ArtifactsInviteMail): void;
  /** "paid" raises the account's artifacts limits. */
  plan?(accountId: string): "paid" | "free";
  /** whether the account's web sign-in `sessionId` is still signed in; an artifacts session made from it ends with it */
  sessionLive?(sessionId: string, accountId: string): boolean;
  now?: () => number; random?: (size: number) => Buffer; fetch?: typeof fetch;
  log?: (line: string) => void;
  /** false: no retry timer (tests call retryDue). */
  timer?: boolean;
}) {
  const now = options.now ?? Date.now, random = options.random ?? randomBytes, http = options.fetch ?? fetch, log = options.log ?? console.warn;
  let retrying = false;
  const outbox = createJsonStore(join(options.dataDir, "artifacts-link.json"), () => ({ deletions: [] as DeletionNotice[] }), validOutbox);
  const invites = createJsonStore<InviteLog>(join(options.dataDir, "artifacts-invites.json"), () => ({ mailed: {} }), validInviteLog);
  const servers = createJsonStore(join(options.dataDir, "artifacts-servers.json"), () => ({ grants: [] as ServerGrant[] }), validServerGrants);
  const codes = new Map<string, { accountId: string; state: string; session: string | null; expiresAt: number }>(), nonces = new Map<string, number>();

  const cleanup = () => {
    const at = now();
    for (const [key, item] of codes) if (item.expiresAt <= at) codes.delete(key);
    for (const [key, expiry] of nonces) if (expiry <= at) nonces.delete(key);
    const mailed = invites.state.mailed;
    for (const key of Object.keys(mailed)) if (mailed[key]!.every(time => time <= at - INVITE_WINDOW_MS)) delete mailed[key];
  };
  const issue = (accountId: string, src: string, share = false): ArtifactsTokenAnswer => {
    const minted = signArtifactToken(options.signer, { accountId, src, now: now(), jti: random(16).toString("base64url"), share });
    return { cloudContractVersion: 1, url: options.url, ...minted };
  };
  const profile = (accountId: string) => {
    const found = options.account(accountId);
    if (!found) return null;
    let plan: "paid" | "free" = "free";
    try { plan = options.plan?.(found.id) ?? "free"; } catch { log("artifacts: reading an account's plan failed"); }
    return { id: found.id, email: found.email, ...(found.name ? { name: found.name } : {}), ...(found.avatarUrl ? { avatarUrl: found.avatarUrl } : {}), createdAt: found.createdAt, plan };
  };
  const byEmail = (email: string | null) => {
    const found = email ? options.accountByEmail?.(email) ?? null : null;
    return found ? profile(found.id) : null;
  };
  const text = (value: unknown, max: number) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

  const timer = options.timer === false ? null : setInterval(() => { void retryDue(); }, RETRY_EVERY_MS);
  timer?.unref?.();
  if (timer) queueMicrotask(() => { void retryDue(); });
  return {
    url: options.url,
    issue,
    /** A Cloud home's signed request for its account's token; null when the signature, the clock, the nonce or the
     * Cloud is not good. Security: same checks as the pages mint, with its own signing domain. */
    issueForHome(headers: IncomingHttpHeaders, rawBody: string): ArtifactsTokenAnswer | null {
      cleanup();
      const machine = header(headers, "x-dusk-cloud-machine"), timestamp = header(headers, "x-dusk-cloud-timestamp"), nonce = header(headers, "x-dusk-cloud-nonce"), signature = header(headers, "x-dusk-cloud-signature");
      const cloud = options.clouds.get(machine), nonceKey = `${machine}:${nonce}`;
      if (header(headers, "authorization") || !cloud || ["destroyed", "destroying", "suspended", "checkout"].includes(cloud.status) || cloud.ended || cloud.suspended !== null
        || (cloud.endsAt !== undefined && cloud.endsAt <= now()) || (cloud.destroyAt !== null && cloud.destroyAt <= now())
        || !/^\d{1,12}$/.test(timestamp) || Math.abs(Number(timestamp) * 1000 - now()) > HOME_SKEW_MS || !/^[A-Za-z0-9_-]{16,128}$/.test(nonce) || nonces.has(nonceKey) || nonces.size >= MAX_NONCES) return null;
      try {
        const expected = Buffer.from(`v1=${artifactsHomeSignature(options.unseal(cloud.bootstrapSecret), machine, timestamp, nonce, rawBody)}`), actual = Buffer.from(signature);
        if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
      } catch {
        return null;
      }
      nonces.set(nonceKey, now() + 2 * HOME_SKEW_MS);
      let body: unknown = null;
      try { body = JSON.parse(rawBody); } catch { body = null; }
      return issue(cloud.accountId, `cloud:${cloud.id}`, requestsShare(body));
    },
    /** A new grant for one of the account's self-hosted servers (`server`: the key the server keeps), replacing the one
     * it had; null when the request is not good, "full" when no more can be kept. Security: only a signed-in app asks,
     * for its own account, and hands the grant to its owner's server; the grant is shown once and kept as a digest. */
    linkServer(accountId: string, input: unknown): ArtifactsServerGrantAnswer | "full" | null {
      const body = (input && typeof input === "object" ? input : {}) as { server?: unknown; name?: unknown };
      if (typeof body.server !== "string" || !SERVER_KEY.test(body.server) || !options.account(accountId)) return null;
      const at = now(), mine = servers.state.grants.filter(g => g.accountId === accountId && g.server !== body.server).sort((a, b) => b.usedAt - a.usedAt);
      const kept = new Set(mine.slice(0, SERVER_GRANTS_PER_ACCOUNT - 1));
      const rest = servers.state.grants.filter(g => g.accountId !== accountId || kept.has(g));
      if (rest.length >= MAX_SERVER_GRANTS) return "full";
      const grant = `dusk_ag_${random(32).toString("base64url")}`;
      servers.state.grants = [...rest, { id: `sg_${random(12).toString("base64url")}`, accountId, server: body.server, name: text(body.name, 80), hash: digest(grant), createdAt: at, usedAt: at }];
      servers.commit();
      return { cloudContractVersion: 1, grant, account: accountId };
    },
    /** A self-hosted server's token, asked with its grant; null when the grant is not one this service holds, or its
     * account is gone. */
    issueForServer(authorization: string | undefined, rawBody: string): ArtifactsTokenAnswer | null {
      const grant = /^Bearer (\S{1,128})$/.exec(authorization ?? "")?.[1] ?? "";
      if (!ARTIFACT_SERVER_GRANT.test(grant)) return null;
      const hash = digest(grant), found = servers.state.grants.find(g => g.hash === hash);
      if (!found || !options.account(found.accountId)) return null;
      if (now() - found.usedAt >= GRANT_USED_EVERY_MS) { found.usedAt = now(); servers.changedRow("grants", found); }
      let body: unknown = null;
      try { body = JSON.parse(rawBody); } catch { body = null; }
      return issue(found.accountId, `server:${found.id}`, requestsShare(body));
    },
    /** The single-use code a signed-in browser carries back to the artifacts service, bound to its `state` and to the web
     * sign-in (`session`) it was minted in. */
    mintCode(accountId: string, state: string, session: string | null = null): string | null {
      cleanup();
      if (codes.size >= MAX_CODES) return null;
      const code = random(32).toString("base64url");
      codes.set(digest(code), { accountId, state, session, expiresAt: now() + HANDOFF_CODE_TTL_MS });
      return code;
    },
    /** The code's account, with the web sign-in it came from as `session`, which the artifacts service asks about again. */
    redeem(secret: string, code: unknown, state: unknown): (NonNullable<ReturnType<typeof profile>> & { session?: string }) | null | "forbidden" {
      if (!sameSecret(secret, options.internalSecret)) return "forbidden";
      cleanup();
      if (typeof code !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(code)) return null;
      const key = digest(code), grant = codes.get(key);
      codes.delete(key);
      if (!grant || typeof state !== "string" || state !== grant.state) return null;
      const found = profile(grant.accountId);
      return found && grant.session ? { ...found, session: grant.session } : found;
    },
    /** The account now; asked with the web sign-in an artifacts session came from, `signedOut` once that sign-in ended. */
    lookup(secret: string, accountId: string, session?: string | null): (NonNullable<ReturnType<typeof profile>> & { signedOut?: true }) | null | "forbidden" {
      if (!sameSecret(secret, options.internalSecret)) return "forbidden";
      const found = profile(accountId);
      return found && session && options.sessionLive && !options.sessionLive(session, accountId) ? { ...found, signedOut: true } : found;
    },
    /** Whether an address belongs to a dusk bot account. Security: this tells who has an account, so only the internal
     * secret's holder may ask, and the artifacts service asks only for an artifact's owner or editors, rate-limited.
     * null when the value is not an address. */
    lookupEmail(secret: string, value: unknown): { status: "user"; account: NonNullable<ReturnType<typeof profile>> } | { status: "not_a_user" } | "forbidden" | null {
      if (!sameSecret(secret, options.internalSecret)) return "forbidden";
      const email = cleanEmail(value);
      if (!email) return null;
      const account = byEmail(email);
      return account ? { status: "user", account } : { status: "not_a_user" };
    },
    /** The dusk bot sign-up invite to someone without an account: "user" when the address has one by now (nothing is
     * sent), "limited" once the address had its invites for the day. null when the request is not good. */
    sendInvite(secret: string, input: { email?: unknown; from?: unknown; title?: unknown; artifactId?: unknown }): { status: "sent" | "user" | "limited" } | "forbidden" | null {
      if (!sameSecret(secret, options.internalSecret)) return "forbidden";
      const to = cleanEmail(input.email), from = text(input.from, 120), title = text(input.title, 120);
      if (!to || !from || !title || typeof input.artifactId !== "string" || !ARTIFACT_ID.test(input.artifactId) || !options.inviteMail) return null;
      if (byEmail(to)) return { status: "user" };
      cleanup();
      const mailed = invites.state.mailed, key = digest(to), at = now(), recent = (mailed[key] ?? []).filter(time => time > at - INVITE_WINDOW_MS);
      if (recent.length >= INVITE_MAILS_PER_ADDRESS || (!Object.hasOwn(mailed, key) && Object.keys(mailed).length >= MAX_INVITE_ADDRESSES)) return { status: "limited" };
      // counted and stored before the send, so neither a send that dies part way nor a restart earns the address an extra mail
      mailed[key] = [...recent, at];
      invites.commit();
      options.inviteMail({ to, from, title, artifactId: input.artifactId });
      return { status: "sent" };
    },
    /** Tells the artifacts service an account is gone, so it deletes that account's artifacts, sessions and memberships.
     * The call is idempotent there, so a retry is safe. */
    async accountDeleted(accountId: string): Promise<boolean> {
      if (servers.state.grants.some(g => g.accountId === accountId)) {
        servers.state.grants = servers.state.grants.filter(g => g.accountId !== accountId);
        servers.commit();
      }
      if (!outbox.state.deletions.some(n => n.accountId === accountId)) {
        outbox.state.deletions.push({ accountId, at: now(), tries: 0, nextAt: now() });
        outbox.commit();
      }
      return send(accountId);
    },
    /** Sends every notice whose retry time has come; run at start and every minute. */
    retryDue,
    pendingDeletions: () => outbox.state.deletions.map(n => ({ ...n })),
    moderationHealth,
    close() { if (timer) clearInterval(timer); outbox.close(); invites.close(); servers.close(); },
  };

  /** The artifacts service's own health (its automatic check, user-content host and database), over the internal secret;
   *  a service that does not answer is itself the problem. */
  async function moderationHealth(): Promise<ArtifactsHealth> {
    try {
      const response = await http(`${options.url}/v1/internal/moderation/health`, { redirect: "error", signal: AbortSignal.timeout(6_000), headers: { authorization: `Bearer ${options.internalSecret}` } });
      if (!response.ok) { await response.body?.cancel().catch(() => {}); return { ok: false, problems: [`artifacts: the service answered ${response.status}`] }; }
      const body = await response.json() as ArtifactsHealth;
      return { ...body, ok: body.ok === true, problems: Array.isArray(body.problems) ? body.problems.map(String).slice(0, 20) : [] };
    } catch (error) {
      log(`artifacts: the health check got no answer (${(error as Error).name})`);
      return { ok: false, problems: ["artifacts: the service did not answer"] };
    }
  }

  /** True once the artifacts service confirmed (or the notice could never succeed and was dropped). */
  async function send(accountId: string): Promise<boolean> {
    const target = `${options.url}${ARTIFACT_ROUTES.internalDeleted.replace(":id", encodeURIComponent(accountId))}`;
    let status = 0;
    try {
      const response = await http(target, { method: "POST", redirect: "error", signal: AbortSignal.timeout(15_000),
        headers: { authorization: `Bearer ${options.internalSecret}`, "content-type": "application/json" }, body: "{}" });
      status = response.status;
    } catch { status = 0; }
    const notice = outbox.state.deletions.find(n => n.accountId === accountId);
    if (!notice) return true;
    const done = (status >= 200 && status < 300) || status === 404;
    const hopeless = status >= 400 && status < 500 && status !== 404 && status !== 408 && status !== 429;
    if (done || hopeless || notice.at + NOTICE_KEPT_MS <= now()) {
      if (!done) log(`artifacts: a deletion notice for account ${digest(accountId).slice(0, 12)} was dropped after ${status ? `status ${status}` : "no answer"}`);
      outbox.state.deletions = outbox.state.deletions.filter(n => n !== notice);
      outbox.commit();
      return done;
    }
    notice.tries += 1;
    notice.nextAt = now() + Math.min(RETRY_MAX_MS, RETRY_EVERY_MS * 2 ** Math.min(notice.tries - 1, 12));
    outbox.commit();
    log(`artifacts: telling the artifacts service account ${digest(accountId).slice(0, 12)} was deleted failed (${status || "no answer"}); retrying later`);
    return false;
  }
  async function retryDue(): Promise<void> {
    if (retrying) return;
    retrying = true;
    try {
      for (const notice of outbox.state.deletions.filter(n => n.nextAt <= now())) await send(notice.accountId);
    } finally {
      retrying = false;
    }
  }
}
export type ArtifactsLink = ReturnType<typeof createArtifactsLink>;
/** GET /v1/internal/moderation/health on the artifacts service; `problems` empty when ok */
export interface ArtifactsHealth {
  ok: boolean; problems: string[];
  scanning?: boolean; autoHold?: boolean; mail?: "on" | "off";
  usercontent?: { ok: boolean; status: number | null };
  queue?: { pending: number; overdue: number; oldestOverdueMs: number; dead: number };
  lastScanAt?: number | null;
  flags?: { open: { high: number; medium: number; low: number }; oldestOpenHighMs: number };
  underReview?: number;
  mailFailures?: { total: number; lastAt: number | null; givenUp: number; pending: number };
}

/** Off (null) unless DUSK_ARTIFACTS_URL, DUSK_ARTIFACTS_INTERNAL_SECRET and DUSK_ARTIFACTS_SIGNING_KEY are all set. */
export function artifactsLinkFromEnv(env: NodeJS.ProcessEnv, deps: Omit<Parameters<typeof createArtifactsLink>[0], "url" | "internalSecret" | "signer">): ArtifactsLink | null {
  const url = artifactsOrigin(env.DUSK_ARTIFACTS_URL), secret = env.DUSK_ARTIFACTS_INTERNAL_SECRET?.trim(), key = env.DUSK_ARTIFACTS_SIGNING_KEY?.trim();
  if (!url || !secret || !key) return null;
  if (secret.length < 32) throw new Error("DUSK_ARTIFACTS_INTERNAL_SECRET must be at least 32 characters.");
  return createArtifactsLink({ ...deps, url, internalSecret: secret, signer: parseEntitlementSigner(key) });
}
