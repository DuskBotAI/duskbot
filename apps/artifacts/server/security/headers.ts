import type { ServerResponse } from "node:http";

export const ROBOTS_TAG = "noindex, nofollow, noarchive";

export const SHELL_ROBOTS_TXT = [
  "User-agent: AdsBot-Google", "Disallow: /", "",
  "User-agent: AdsBot-Google-Mobile", "Disallow: /", "",
  "User-agent: Mediapartners-Google", "Disallow: /", "",
  "User-agent: *", "Disallow: /a/", "Disallow: /p/", "",
].join("\n");

/**
 * The app shell's policy. Security: untrusted artifact code never runs on this origin; it runs only in frames from the
 * user-content origin, so `frame-src` names that origin alone and the shell allows no inline script.
 */
export function shellCsp(input: { publicUrl: string; usercontentOrigin: string }): string {
  const url = new URL(input.publicUrl);
  const ws = `${url.protocol === "https:" ? "wss:" : "ws:"}//${url.host}`;
  const https = url.protocol === "https:";
  return [
    "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https://dusk.bot https://lh3.googleusercontent.com",
    "font-src 'self'", `connect-src 'self' ${ws}`, `frame-src ${input.usercontentOrigin}`, "worker-src 'self' blob:",
    "object-src 'none'", "base-uri 'none'", "form-action 'self' https://dusk.bot", "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

/** Every response from the shell host: no sniffing, no framing, no referrer, no powerful features, never indexed. */
export function setBaseHeaders(res: ServerResponse) {
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("x-frame-options", "DENY");
  res.setHeader("referrer-policy", "no-referrer");
  res.setHeader("permissions-policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  res.setHeader("x-robots-tag", ROBOTS_TAG);
}

export function setShellHeaders(res: ServerResponse, csp: string) {
  setBaseHeaders(res);
  res.setHeader("content-security-policy", csp);
  res.setHeader("cross-origin-opener-policy", "same-origin");
}
