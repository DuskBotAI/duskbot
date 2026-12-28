import { hostname } from "node:os";
import { ACCOUNT_ROUTES, type AdminGrantAnswer } from "../../../shared/account-api.ts";
import type { CredentialStore } from "./credential.ts";

export const ORIGINS = { production: "https://dusk.bot", preview: "https://preview.dusk.bot" } as const;
export interface Environment { name: string; origin: string }
/** production unless named; a url of one's own only on this computer, for a fixture */
export function environmentOf(name = "production", url?: string): Environment {
  if (url !== undefined) {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname)) throw new Error("--url takes a fixture on this computer only (http://127.0.0.1:PORT).");
    return { name: "local", origin: parsed.origin };
  }
  if (name !== "production" && name !== "preview") throw new Error("--env is production or preview.");
  return { name, origin: ORIGINS[name] };
}

export class ToolError extends Error {}
export type Switches = { data?: "own"; tests?: boolean; money?: "test" | "all" };
export interface CallOptions { method?: string; query?: Record<string, string | number | undefined>; body?: unknown; switches?: Switches }
export interface Pending { approvalCode: string; url: string; expiresAt: number }

const READ_TIMEOUT_MS = 40_000, WRITE_TIMEOUT_MS = 90_000, SLOW_RETRIES = 4;
const wait = (ms: number) => new Promise<void>(resolve => { setTimeout(resolve, ms); });

export function createClient(options: { environment: Environment; store: CredentialStore; fetch?: typeof fetch; pollMs?: number }) {
  const { environment, store } = options, fetcher = options.fetch ?? fetch;
  let pending: (Pending & { done: Promise<void> }) | null = null, lastFailure: string | null = null;

  const signedOut = (why: string) => new ToolError(`${why} Sign in with the \`session\` tool (action "sign_in"): the owner approves it once in their browser.`);
  function credential() {
    const found = store.read();
    if (!found || found.origin !== environment.origin) return null;
    return found.expiresAt > Date.now() ? found : null;
  }

  /** a redirect is refused, so the token never follows one to another address */
  const send = (path: string, init: RequestInit, timeoutMs: number) => fetcher(`${environment.origin}${path}`, { ...init, redirect: "error", signal: AbortSignal.timeout(timeoutMs) });

  async function raw(path: string, call: CallOptions = {}): Promise<Response> {
    const held = credential(), method = call.method ?? "GET", read = method === "GET";
    if (!held) throw signedOut(`Not signed in to ${environment.name}.`);
    const query = new URLSearchParams(Object.entries(call.query ?? {}).flatMap(([key, value]) => value === undefined ? [] : [[key, String(value)]]));
    const headers: Record<string, string> = { accept: "application/json", authorization: `Bearer ${held.token}`, ...(call.switches?.data ? { "x-dusk-admin-data": call.switches.data } : {}),
      ...(call.switches?.tests ? { "x-dusk-admin-tests": "show" } : {}), ...(call.switches?.money ? { "x-dusk-admin-money": call.switches.money } : {}), ...(read ? {} : { "content-type": "application/json" }) };
    for (let tries = 0; ; tries++) {
      let res: Response;
      try { res = await send(`/v1/admin${path}${query.size ? `?${query}` : ""}`, { method, headers, ...(read ? {} : { body: JSON.stringify(call.body ?? {}) }) }, read ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS); }
      catch (error) {
        const why = (error as Error).name === "TimeoutError" ? "did not answer in time" : "can't be reached";
        throw new ToolError(read ? `The ${environment.name} admin ${why}.` : `The ${environment.name} admin ${why}, so this change may or may not have happened. Read the current state before trying again.`);
      }
      if (res.ok) return res;
      const answer = await res.json().catch(() => null) as { error?: string; code?: string } | null;
      if (read && answer?.code === "admin_slow" && tries < SLOW_RETRIES) { await wait(1_000); continue; }
      if (res.status === 401) throw signedOut(`Admin access to ${environment.name} has ended or was revoked.`);
      if (answer?.code === "not_admin") throw new ToolError(`${held.email} is not a full admin on ${environment.name}, so this is refused and its access has ended.`);
      const unsure = !read && res.status >= 500 ? " It may have happened in part: read the current state before trying again." : "";
      throw new ToolError(`${answer?.error ?? `The admin answered ${res.status}.`} (${answer?.code ?? res.status})${unsure}`);
    }
  }
  const json = async <T = unknown>(path: string, call?: CallOptions) => await (await raw(path, call)).json() as T;

  async function post(path: string, body: unknown) {
    let res: Response;
    try { res = await send(path, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) }, READ_TIMEOUT_MS); }
    catch { throw new ToolError(`${environment.origin} can't be reached.`); }
    return { ok: res.ok, data: await res.json().catch(() => ({})) as Record<string, unknown> };
  }

  async function poll(deviceCode: string, expiresAt: number, intervalMs: number) {
    let every = intervalMs;
    while (Date.now() < expiresAt) {
      await wait(every);
      const { ok, data } = await post(ACCOUNT_ROUTES.desktopToken, { deviceCode }).catch(() => ({ ok: false, data: { error: "authorization_pending" } as Record<string, unknown> }));
      if (ok) {
        const grant = data as unknown as AdminGrantAnswer;
        if (grant.scope !== "admin") throw new ToolError("The service answered with something other than admin access. Nothing was saved.");
        store.write({ origin: environment.origin, token: grant.accessToken, expiresAt: grant.expiresAt, grantId: grant.grantId, email: grant.email });
        return;
      }
      if (data.error === "slow_down") every += 5_000;
      else if (data.error === "access_denied") throw new ToolError("The sign-in was denied.");
      else if (data.error === "expired_token" || data.error === "invalid_grant") break;
    }
    throw new ToolError("The sign-in link ran out before it was approved. Start again.");
  }

  /** asks for admin access; the answer lands in the store once the owner approves it */
  async function signIn(): Promise<Pending> {
    if (pending && pending.expiresAt > Date.now()) return pending;
    lastFailure = null;
    const { ok, data } = await post(ACCOUNT_ROUTES.desktopAuthorize, { scope: "admin", deviceName: `dusk admin mcp on ${hostname().replace(/\.local$/, "")}`.slice(0, 100), platform: ["darwin", "win32"].includes(process.platform) ? process.platform : "linux" });
    if (!ok) throw new ToolError(`The sign-in could not start (${String(data.error ?? "failed")}).`);
    // an older service ignores the scope and would hand out an app session instead
    if (data.scope !== "admin" || typeof data.approvalCode !== "string") throw new ToolError(`${environment.name} does not offer admin access for tools yet. Deploy a version that has it first.`);
    const expiresAt = Date.now() + Number(data.expiresIn) * 1000;
    const started: Pending = { approvalCode: String(data.approvalCode), url: String(data.verificationUriComplete), expiresAt };
    if (new URL(started.url).origin !== environment.origin) throw new ToolError("The service named an approval page at another address. Nothing was opened.");
    const done = poll(String(data.deviceCode), expiresAt, options.pollMs ?? Number(data.interval) * 1000);
    done.catch((error: Error) => { lastFailure = error.message; }).finally(() => { pending = null; });
    pending = { ...started, done };
    return started;
  }
  /** waits for the owner's answer to the sign-in under way, at most `ms` */
  async function settled(ms: number) { if (pending) await Promise.race([pending.done.catch(() => {}), wait(ms)]); }

  async function signOut() {
    const held = credential();
    let ended = false;
    if (held) {
      const res = await send(ACCOUNT_ROUTES.adminGrant, { method: "DELETE", headers: { authorization: `Bearer ${held.token}`, "content-type": "application/json" }, body: "{}" }, READ_TIMEOUT_MS)
        .catch(() => { throw new ToolError(`${environment.origin} can't be reached, so the access was not ended. Try again.`); });
      if (!res.ok && res.status !== 401) throw new ToolError(`The access could not be ended (${res.status}). Try again.`);
      ended = res.ok;
    }
    store.clear();
    return ended;
  }

  return { environment, raw, json, signIn, settled, signOut, credential, where: store.where,
    get pending(): Pending | null { return pending; }, get lastFailure() { return lastFailure; } };
}
export type AdminClient = ReturnType<typeof createClient>;
