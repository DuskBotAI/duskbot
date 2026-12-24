// Email sign-in through the dusk bot control plane: the code exchange is server-side, so a browser only talks to this
// server, and a server with an empty allow-list does not expose the routes. The result is an ordinary local session.
import { hostname } from "node:os";

import { resolveCompanionControlPlaneURL } from "../electron/companion-account-service.mjs";
import { ControlPlaneError, createControlPlaneClient, normalizeAccountEmail, type ControlPlaneClient } from "../electron/control-plane-client.mjs";
import type { Scope } from "./sessions.ts";

/** Who may sign in. `a@b.com` is that address; `@b.com` is everyone at b.com. */
export interface SignInAllowList {
  admins: string[];
  members: string[];
}

/** Commas, spaces or newlines between entries; case does not matter. */
export function parseAllowList(value: string | undefined | null): string[] {
  return (value ?? "")
    .split(/[,\s]+/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function allowedScopes(rawEmail: string, list: SignInAllowList): Scope[] | null {
  const email = rawEmail.trim().toLowerCase();
  if (!email.includes("@")) return null;
  const matches = (entry: string) => (entry.startsWith("@") ? email.endsWith(entry) && email.length > entry.length : entry === email);
  if (list.admins.some(matches)) return ["admin", "client"];
  if (list.members.some(matches)) return ["client"];
  return null;
}

export function signInEnabled(list: SignInAllowList): boolean {
  return list.admins.length + list.members.length > 0;
}

export type SignInFailure = { ok: false; status: number; error: string };

export interface EmailSignIn {
  enabled(): boolean;
  start(email: string): Promise<{ ok: true } | SignInFailure>;
  verify(email: string, code: string): Promise<{ ok: true; email: string; userId: string; scopes: Scope[] } | SignInFailure>;
}

const NOT_WELCOME: SignInFailure = { ok: false, status: 403, error: "this email is not on this server's sign-in list; ask the server's owner to add it" };

/** a code request's attempt, held here so the browser only ever sends the email and the code */
const MAX_PENDING = 500;

export function createEmailSignIn(options: {
  allow: SignInAllowList | (() => SignInAllowList);
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  client?: ControlPlaneClient;
  version?: string;
  now?: () => number;
  log?: (line: string) => void;
}): EmailSignIn {
  const env = options.env ?? process.env;
  const now = options.now ?? Date.now;
  const log = options.log ?? ((line: string) => console.warn(line));
  const allow = () => (typeof options.allow === "function" ? options.allow() : options.allow);
  const device = { name: `${hostname().slice(0, 80) || "server"} (dusk bot server)`, platform: process.platform, appVersion: options.version ?? "0.0.0" };
  const pending = new Map<string, { attempt: string; expiresAt: number }>();
  let client: ControlPlaneClient | null = options.client ?? null;
  const controlPlane = (): ControlPlaneClient => {
    if (client) return client;
    const url = resolveCompanionControlPlaneURL({ isPackaged: true, environment: env });
    if (!url) throw new Error("DUSK_CONTROL_PLANE_URL is set but is not an https address");
    client = createControlPlaneClient({ baseURL: url, fetchImpl: options.fetchImpl });
    return client;
  };
  const unavailable = (step: string, error: unknown): SignInFailure => {
    log(`email sign-in: ${step} failed: ${failureDetail(error)}`);
    if (error instanceof ControlPlaneError && error.status === 429) return TOO_MANY;
    return UNAVAILABLE;
  };
  return {
    enabled: () => signInEnabled(allow()),
    async start(rawEmail) {
      const email = normalizeAccountEmail(rawEmail);
      if (!email) return { ok: false, status: 400, error: "enter a valid email address" };
      if (!allowedScopes(email, allow())) return NOT_WELCOME;
      let started: { attempt: string; expiresIn: number };
      try {
        started = await controlPlane().startEmailSignIn(email, device);
      } catch (error) {
        return unavailable("sending the code", error);
      }
      for (const [key, item] of pending) if (item.expiresAt <= now()) pending.delete(key);
      pending.delete(email);
      if (pending.size >= MAX_PENDING) pending.delete(pending.keys().next().value as string);
      pending.set(email, { attempt: started.attempt, expiresAt: now() + Math.min(started.expiresIn, 3600) * 1000 });
      return { ok: true };
    },
    async verify(rawEmail, code) {
      const email = normalizeAccountEmail(rawEmail);
      if (!email || !allowedScopes(email, allow())) return NOT_WELCOME;
      const held = pending.get(email);
      if (!held || held.expiresAt <= now()) {
        pending.delete(email);
        return EXPIRED;
      }
      let verified: { accountToken: string; user: { id: string; email: string } };
      try {
        verified = await controlPlane().finishEmailSignIn(email, held.attempt, code);
      } catch (error) {
        // the client refuses a malformed code before any request (status 0)
        if (error instanceof ControlPlaneError && error.code === "invalid_otp" && !error.status) {
          return { ok: false, status: 400, error: "enter the 8-digit code from the email" };
        }
        if (error instanceof ControlPlaneError && error.status === 400 && error.code === "invalid_code") {
          return { ok: false, status: 401, error: "that code is wrong or has expired; request a new one" };
        }
        if (error instanceof ControlPlaneError && (error.status === 410 || error.status === 401 || error.status === 403)) {
          pending.delete(email);
          if (error.code === "signup_closed") log("email sign-in: the account service is not taking new accounts");
          return EXPIRED;
        }
        return unavailable("checking the code", error);
      }
      pending.delete(email);
      void controlPlane()
        .endAppSession(verified.accountToken)
        .catch((error: unknown) => log(`email sign-in: ending the account session failed: ${failureDetail(error)}`));
      const scopes = allowedScopes(verified.user.email, allow());
      if (!scopes) return NOT_WELCOME;
      return { ok: true, email: verified.user.email, userId: verified.user.id, scopes };
    },
  };
}

const UNAVAILABLE: SignInFailure = { ok: false, status: 502, error: "the sign-in email could not be sent right now; try again in a moment, or use a pairing code" };
const TOO_MANY: SignInFailure = { ok: false, status: 429, error: "too many attempts; wait a minute and request a new code" };
const EXPIRED: SignInFailure = { ok: false, status: 401, error: "that code is wrong or has expired; request a new one" };

function failureDetail(error: unknown): string {
  if (error instanceof ControlPlaneError) return `${error.code}${error.status ? ` (${error.status})` : ""}${error.requestId ? ` request ${error.requestId}` : ""}`;
  return error instanceof Error ? error.message : String(error);
}
