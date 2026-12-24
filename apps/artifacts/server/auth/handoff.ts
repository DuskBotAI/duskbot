import { randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { ARTIFACT_ID } from "../../../../shared/artifacts.ts";
import { readCookie } from "./session.ts";

const STATE = /^[A-Za-z0-9_-]{32}$/;
const STATE_MAX_AGE_S = 600;

/** Where to land after sign-in: the list, or one artifact (the account service refuses any other `next`). */
export function safeNext(value: unknown): string {
  if (typeof value !== "string") return "/";
  const match = /^\/[ap]\/([^/]+)$/.exec(value);
  return match && ARTIFACT_ID.test(match[1]!) ? value : "/";
}

export type SignInFailure = "expired" | "state" | "failed" | "unavailable" | "rate_limited";

/** The web app's sign-in notice, which reads `reason`; `next` is kept so a retry can land where the person was going. */
export function signInErrorUrl(reason: SignInFailure, next: string): string {
  const query = new URLSearchParams({ reason });
  const safe = safeNext(next);
  if (safe !== "/") query.set("next", safe);
  return `/auth/error?${query.toString()}`;
}

/**
 * Step one of the sign-in handoff: a state bound to this browser by a cookie, and the account service URL to send it to.
 * The account service sends the browser back to exactly `{publicUrl}/auth/callback` with a one-time code and the state.
 */
export function startHandoff(input: { next: unknown; accountUrl: string; stateCookie: string; secure: boolean; switchAccount?: boolean }): { location: string; cookie: string } {
  const state = randomBytes(24).toString("base64url");
  const next = safeNext(input.next);
  const location = new URL("/v1/artifacts/handoff", input.accountUrl);
  location.searchParams.set("state", state);
  location.searchParams.set("next", next);
  if (input.switchAccount) location.searchParams.set("switch", "1");
  const cookie = `${input.stateCookie}=${state}.${Buffer.from(next).toString("base64url")}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${STATE_MAX_AGE_S}${input.secure ? "; Secure" : ""}`;
  return { location: location.href, cookie };
}

export type HandoffCheck = { ok: true; code: string; state: string; next: string } | { ok: false; reason: "no_state" | "state_mismatch" | "no_code"; next: string };

/** Step three: the callback's state must be the one this browser was given. */
export function checkCallback(req: IncomingMessage, query: URLSearchParams, stateCookie: string): HandoffCheck {
  const cookie = readCookie(req, stateCookie);
  const [saved, nextB64] = (cookie ?? "").split(".");
  const next = safeNext(Buffer.from(nextB64 ?? "", "base64url").toString("utf8"));
  if (!saved || !STATE.test(saved)) return { ok: false, reason: "no_state", next };
  const sent = query.get("state") ?? "";
  if (sent.length !== saved.length || !timingSafeEqual(Buffer.from(sent), Buffer.from(saved))) return { ok: false, reason: "state_mismatch", next };
  const code = query.get("code") ?? "";
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(code)) return { ok: false, reason: "no_code", next };
  return { ok: true, code, state: saved, next };
}

export const clearStateCookie = (stateCookie: string, secure: boolean) => `${stateCookie}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
