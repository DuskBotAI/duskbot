import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";

/** How a sender signs its deliveries: github (X-Hub-Signature-256), stripe (Stripe-Signature), slack (X-Slack-Signature),
 * standard (Standard Webhooks and Svix: webhook-signature or svix-signature), shopify (X-Shopify-Hmac-Sha256), and hmac:
 * a hex HMAC-SHA256 of the body in X-Signature, X-Webhook-Signature or X-Hub-Signature-256, with or without "sha256=". */
export const SIGNING_SCHEMES = ["github", "stripe", "slack", "standard", "shopify", "hmac"] as const;
export type SigningScheme = (typeof SIGNING_SCHEMES)[number];
/** These senders make the signing secret themselves; the person pastes theirs in. dusk bot makes one for the rest. */
export const SENDER_MADE_SECRET: ReadonlySet<SigningScheme> = new Set(["stripe", "slack", "shopify"]);
/** Stripe, Slack and Standard Webhooks sign a timestamp too; an older or later one is a replay. */
export const SIGNATURE_TOLERANCE_MS = 5 * 60_000;

export const SIGNATURE_MISMATCH = "Webhook signature did not match";
const missing = (header: string) => `Webhook signature is missing (${header})`;
const STALE = "Webhook signature is too old or from the future";

export function newSigningSecret(scheme: SigningScheme): string {
  return scheme === "standard" ? `whsec_${randomBytes(24).toString("base64")}` : `whsig_${randomBytes(32).toString("base64url")}`;
}

const header = (headers: IncomingHttpHeaders, name: string): string => {
  const value = headers[name];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
};
const mac = (key: string | Buffer, parts: Array<string | Buffer>) => createHmac("sha256", key).update(Buffer.concat(parts.map((part) => typeof part === "string" ? Buffer.from(part) : part)));
const same = (given: string, expected: string): boolean => {
  const a = Buffer.from(given), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};
const fresh = (seconds: string, now: number): boolean => /^\d{1,12}$/.test(seconds) && Math.abs(now - Number(seconds) * 1000) <= SIGNATURE_TOLERANCE_MS;

/** Null when `body` carries a good signature for `secret`; otherwise why not, in words safe to answer the sender with. */
export function signatureProblem(scheme: SigningScheme, secret: string, body: Buffer, headers: IncomingHttpHeaders, now: number): string | null {
  switch (scheme) {
    case "github": {
      const given = header(headers, "x-hub-signature-256");
      if (!given) return missing("X-Hub-Signature-256");
      return same(given.toLowerCase(), `sha256=${mac(secret, [body]).digest("hex")}`) ? null : SIGNATURE_MISMATCH;
    }
    case "hmac": {
      const given = header(headers, "x-signature") || header(headers, "x-webhook-signature") || header(headers, "x-hub-signature-256");
      if (!given) return missing("X-Signature");
      return same(given.toLowerCase().replace(/^sha256=/, ""), mac(secret, [body]).digest("hex")) ? null : SIGNATURE_MISMATCH;
    }
    case "shopify": {
      const given = header(headers, "x-shopify-hmac-sha256");
      if (!given) return missing("X-Shopify-Hmac-Sha256");
      return same(given, mac(secret, [body]).digest("base64")) ? null : SIGNATURE_MISMATCH;
    }
    case "stripe": {
      const fields = header(headers, "stripe-signature").split(",").map((part) => part.trim().split("="));
      const at = fields.find(([key]) => key === "t")?.[1] ?? "";
      const signatures = fields.filter(([key]) => key === "v1").map(([, value]) => value ?? "");
      if (!at || !signatures.length) return missing("Stripe-Signature");
      if (!fresh(at, now)) return STALE;
      const expected = mac(secret, [`${at}.`, body]).digest("hex");
      return signatures.some((given) => same(given, expected)) ? null : SIGNATURE_MISMATCH;
    }
    case "slack": {
      const at = header(headers, "x-slack-request-timestamp"), given = header(headers, "x-slack-signature");
      if (!at || !given) return missing("X-Slack-Signature");
      if (!fresh(at, now)) return STALE;
      return same(given, `v0=${mac(secret, [`v0:${at}:`, body]).digest("hex")}`) ? null : SIGNATURE_MISMATCH;
    }
    case "standard": {
      const id = header(headers, "webhook-id") || header(headers, "svix-id");
      const at = header(headers, "webhook-timestamp") || header(headers, "svix-timestamp");
      const given = header(headers, "webhook-signature") || header(headers, "svix-signature");
      if (!id || !at || !given) return missing("webhook-signature");
      if (!fresh(at, now)) return STALE;
      const key = secret.startsWith("whsec_") ? Buffer.from(secret.slice(6), "base64") : Buffer.from(secret);
      const expected = mac(key, [`${id}.${at}.`, body]).digest("base64");
      return given.split(" ").some((entry) => entry.startsWith("v1,") && same(entry.slice(3), expected)) ? null : SIGNATURE_MISMATCH;
    }
  }
}
