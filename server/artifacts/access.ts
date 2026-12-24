// Who this server writes artifacts as: the dusk account it is signed in to. A Cloud home signs a token request with the
// bootstrap secret it shares with the account service; a desktop's main process fetches its sign-in's own short-lived
// `dusk_ar_` token and hands it over on the private parent port. Security: neither is ever written to config, sent to a
// client, given to an engine or put in a frame.
import { createHash, createHmac, randomBytes } from "node:crypto";
import { ARTIFACT_TOKEN } from "../../shared/artifacts.ts";

export const ARTIFACTS_TOKEN_PATH = "/api/cloud/artifacts/token";
export const ARTIFACTS_DESKTOP_PATH = "/api/cloud/desktop/services/artifacts";
/** Artifacts are on unless this is "0": the bot tools and their prompt line, the harness routes and the apps' pane and
 * card. The desktop's main process reads the same name for its token sync and opener. */
export const ARTIFACTS_ENV = "DUSK_ARTIFACTS";
export const artifactsEnabled = (env: NodeJS.ProcessEnv = process.env): boolean => env[ARTIFACTS_ENV] !== "0";
/** How often a Cloud home asks again while the account service says artifacts are off, so turning them on reaches it
 * within this long; until an answer says otherwise they stay hidden. */
export const HOME_RECHECK_MS = 5 * 60_000;
/** How long the server waits for the desktop's main process to answer a fresh token request. */
export const DESKTOP_REFRESH_MS = 5_000;
// `*.localhost` is loopback by RFC 6761; the artifacts service runs on artifacts.localhost in development
const loopback = (hostname: string) => ["127.0.0.1", "localhost", "[::1]"].includes(hostname) || hostname.endsWith(".localhost");

export type ArtifactsAccess =
  | { kind: "desktop"; url: string; token: string; expiresAt: number }
  | { kind: "home"; tokenUrl: string; machineId: string; secret: string }
  | { kind: "server"; tokenUrl: string; grant: string; server: string };

/** Must match apps/dashboard/server/artifacts-link/service.ts, which checks it. */
export function artifactsHomeSignature(secret: string, machineId: string, timestamp: string, nonce: string, body: string): string {
  const bodyHash = createHash("sha256").update(body).digest("base64url");
  return createHmac("sha256", secret).update(`dusk-artifacts-v1\n${machineId}\n${timestamp}\n${nonce}\n${bodyHash}`).digest("base64url");
}

export function artifactsHomeHeaders(access: { machineId: string; secret: string }, body: string, now = Date.now()): Record<string, string> {
  const timestamp = String(Math.floor(now / 1000)), nonce = randomBytes(18).toString("base64url");
  return {
    "x-dusk-cloud-machine": access.machineId,
    "x-dusk-cloud-timestamp": timestamp,
    "x-dusk-cloud-nonce": nonce,
    "x-dusk-cloud-signature": `v1=${artifactsHomeSignature(access.secret, access.machineId, timestamp, nonce, body)}`,
  };
}

/** Security: a token goes only to an https service, or to a loopback one in development and tests. */
export function artifactsServiceUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash) return null;
    return url.protocol === "https:" || (url.protocol === "http:" && loopback(url.hostname)) ? url.origin : null;
  } catch {
    return null;
  }
}

/** The `exp` a `dusk_ar_` token carries, in ms; null when it can't be read. The service still checks the signature. */
export function artifactTokenExpiry(token: string): number | null {
  if (!ARTIFACT_TOKEN.test(token)) return null;
  try {
    const payload = JSON.parse(Buffer.from(token.slice("dusk_ar_".length, token.indexOf(".")), "base64url").toString("utf8")) as { exp?: unknown };
    return Number.isSafeInteger(payload.exp) ? Number(payload.exp) * 1000 : null;
  } catch {
    return null;
  }
}

let desktop: { url: string; token: string; expiresAt: number } | null = null;
let desktopNotOffered = false;
let homeNotOffered = false;
const changeListeners = new Set<() => void>();
export type DesktopRefresh = "answered" | "failed" | "timeout";
let desktopWaiters: Array<(outcome: DesktopRefresh) => void> = [];

// one process is either a Cloud home or not, so one flag answers for both
const offState = () => homeNotOffered || (!desktop && desktopNotOffered);
function changing(apply: () => void): void {
  const before = offState();
  apply();
  if (offState() === before) return;
  for (const listener of changeListeners) {
    try { listener(); } catch (error) { console.warn(`artifacts: could not tell the apps they changed: ${error instanceof Error ? error.message : String(error)}`); }
  }
}

/** Called when the account service's answer flips whether artifacts are offered here, so the apps can show or hide them. */
export function onArtifactsOfferChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}

/** A Cloud home's token request answered whether the account service offers artifacts. */
export function noteHomeOffered(offered: boolean): void {
  changing(() => { homeNotOffered = !offered; });
}

type ParentPort = { postMessage(message: unknown): void };
/** Asks the desktop's main process for its sign-in's artifacts token now, and waits (at most `ms`) for its answer:
 * "answered" (a token, a refusal or signed out, already applied), "failed" (signed in, but no token could be fetched
 * now) or "timeout". Off the desktop there is no parent port and nothing to ask. */
export function requestDesktopAccess(ms = DESKTOP_REFRESH_MS, port: ParentPort | undefined = (process as NodeJS.Process & { parentPort?: ParentPort }).parentPort): Promise<DesktopRefresh> {
  if (!port) return Promise.resolve("timeout");
  return new Promise((resolve) => {
    let done = false;
    const finish = (outcome: DesktopRefresh) => { if (done) return; done = true; clearTimeout(timer); desktopWaiters = desktopWaiters.filter((w) => w !== finish); resolve(outcome); };
    const timer = setTimeout(() => finish("timeout"), ms);
    timer.unref?.();
    desktopWaiters.push(finish);
    try { port.postMessage({ type: "duskbot:artifacts-refresh" }); } catch { finish("timeout"); }
  });
}
function wakeDesktopWaiters(outcome: DesktopRefresh): void {
  const waiting = desktopWaiters;
  desktopWaiters = [];
  for (const wake of waiting) wake(outcome);
}

/** `{ type: "duskbot:included-artifacts", access: { url, token } | null, offered?: false }` or
 * `{ type: "duskbot:artifacts-refresh-failed" }` from the desktop's main process. True when it was one (then applied), false for any other message; a malformed one throws and changes nothing. */
export function applyIncludedArtifactsMessage(message: unknown): boolean {
  if (!message || typeof message !== "object") return false;
  // main is signed in but could not fetch a token just now: nothing changes, the waiting call answers "unavailable"
  if ((message as { type?: unknown }).type === "duskbot:artifacts-refresh-failed") { wakeDesktopWaiters("failed"); return true; }
  if ((message as { type?: unknown }).type !== "duskbot:included-artifacts") return false;
  const access = (message as { access?: unknown }).access;
  if (access === null) {
    changing(() => { desktop = null; desktopNotOffered = (message as { offered?: unknown }).offered === false; });
  } else {
    const { url, token } = (access && typeof access === "object" ? access : {}) as { url?: unknown; token?: unknown };
    const target = artifactsServiceUrl(url), expiresAt = typeof token === "string" ? artifactTokenExpiry(token) : null;
    if (!target || expiresAt === null) throw new Error("invalid artifacts access");
    changing(() => { desktop = { url: target, token: token as string, expiresAt }; desktopNotOffered = false; });
  }
  wakeDesktopWaiters("answered");
  return true;
}

export function artifactsNotOffered(home: unknown): boolean {
  return home ? homeNotOffered : !desktop && desktopNotOffered;
}

/** Artifacts are switched on here and the account service has not said it offers none: the bot gets the tools and the
 * apps show the pane and card. Signed out still counts as on, so the tool can tell the person to sign in. */
export function artifactsAvailable(home: unknown, env: NodeJS.ProcessEnv = process.env): boolean {
  return artifactsEnabled(env) && !artifactsNotOffered(home);
}

/** A Cloud home's own credential, else a self-hosted server's link, else a signed-in desktop's; null when this server is
 * signed in to no dusk account. */
export function artifactsAccess(home: { adminOrigin: string; machineId: string; bootstrapSecret: string } | null,
  serverLink: { access(): { tokenUrl: string; grant: string; server: string } | null } | null = null): ArtifactsAccess | null {
  if (home) return { kind: "home", tokenUrl: `${home.adminOrigin}${ARTIFACTS_TOKEN_PATH}`, machineId: home.machineId, secret: home.bootstrapSecret };
  if (serverLink) { const linked = serverLink.access(); return linked ? { kind: "server", ...linked } : null; }
  return desktop ? { kind: "desktop", ...desktop } : null;
}
