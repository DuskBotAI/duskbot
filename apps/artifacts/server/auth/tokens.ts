import { createPublicKey, verify, type KeyObject } from "node:crypto";
import { ARTIFACT_TOKEN } from "../../../../shared/artifacts.ts";

export interface VerifyKey { kid: string; key: KeyObject }

/**
 * A bot token's payload: `dusk_ar_<b64url JSON>.<b64url Ed25519 signature over the b64url JSON>`. `kid`, when present,
 * names the signing key; without it every configured key is tried.
 */
export interface BotTokenPayload { v: 1; sub: string; aud: "artifacts"; scope: string[]; src: string; iat: number; exp: number; jti: string; kid?: string }

export type BotTokenCheck = { ok: true; payload: BotTokenPayload } | { ok: false; reason: "format" | "signature" | "unknown_kid" | "expired" | "not_yet" | "audience" | "scope" | "payload" };

const KID = /^[a-z0-9][a-z0-9-]{0,31}$/;
const B64 = /^[A-Za-z0-9+/_-]+={0,2}$/;
const SKEW_S = 60;

/** `kid:<base64 SPKI DER>` or `kid:<base64url raw 32-byte Ed25519 key>`, comma separated */
export function parseVerifyKeys(value: string | undefined): VerifyKey[] {
  if (!value?.trim()) return [];
  return value.split(",").map(item => item.trim()).filter(Boolean).map(item => {
    const at = item.indexOf(":");
    const kid = item.slice(0, at), body = item.slice(at + 1).trim();
    if (at < 1 || !KID.test(kid) || !B64.test(body)) throw new Error("Invalid DUSK_ARTIFACTS_VERIFY_KEYS entry.");
    const der = Buffer.from(body, body.includes("+") || body.includes("/") ? "base64" : "base64url");
    const key = der.length === 32
      ? createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: der.toString("base64url") }, format: "jwk" })
      : createPublicKey({ key: der, format: "der", type: "spki" });
    if (key.asymmetricKeyType !== "ed25519") throw new Error("DUSK_ARTIFACTS_VERIFY_KEYS holds Ed25519 keys only.");
    return { kid, key };
  });
}

export function verifyBotToken(token: string, keys: readonly VerifyKey[], nowMs = Date.now()): BotTokenCheck {
  if (typeof token !== "string" || token.length > 4096 || !ARTIFACT_TOKEN.test(token)) return { ok: false, reason: "format" };
  const [body, signature] = token.slice("dusk_ar_".length).split(".") as [string, string];
  const sig = Buffer.from(signature, "base64url");
  if (sig.length !== 64) return { ok: false, reason: "format" };
  let payload: BotTokenPayload;
  try { payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as BotTokenPayload; } catch { return { ok: false, reason: "format" }; }
  if (!payload || typeof payload !== "object") return { ok: false, reason: "format" };
  let candidates = keys;
  if (payload.kid !== undefined) {
    candidates = keys.filter(key => key.kid === payload.kid);
    if (!candidates.length) return { ok: false, reason: "unknown_kid" };
  }
  const data = Buffer.from(body, "utf8");
  if (!candidates.some(({ key }) => { try { return verify(null, data, key, sig); } catch { return false; } })) return { ok: false, reason: "signature" };
  if (payload.v !== 1 || typeof payload.sub !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(payload.sub) || typeof payload.iat !== "number" || typeof payload.exp !== "number"
    || !Array.isArray(payload.scope) || typeof payload.src !== "string") return { ok: false, reason: "payload" };
  if (payload.aud !== "artifacts") return { ok: false, reason: "audience" };
  if (!payload.scope.includes("bot:write")) return { ok: false, reason: "scope" };
  const now = Math.floor(nowMs / 1000);
  if (payload.exp <= now) return { ok: false, reason: "expired" };
  if (payload.iat > now + SKEW_S || payload.exp - payload.iat > 24 * 3600) return { ok: false, reason: "not_yet" };
  return { ok: true, payload };
}
