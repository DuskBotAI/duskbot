// The Google sign-in URLs Antigravity CLI 1.5+ prints, the code or redirect a person pastes back, and the loopback
// callback forwarded to the CLI's own listener.
import { request as httpRequest } from "node:http";

export const ANTIGRAVITY_CODE_REDIRECT_URI = "https://antigravity.google/oauth-callback";

export interface AntigravityAuthorizationUrl {
  authorizationUrl: string;
  redirectUri: string;
  state: string;
}

export function parseAntigravityAuthorizationUrl(
  authorizationUrl: string,
  kind: "loopback" | "code" = "loopback",
): AntigravityAuthorizationUrl {
  if (authorizationUrl.length > 16_384 || /\s/u.test(authorizationUrl)) {
    throw new Error("Antigravity returned an invalid Google sign-in URL.");
  }
  const url = new URL(authorizationUrl);
  const state = url.searchParams.get("state");
  const redirectUri = url.searchParams.get("redirect_uri");
  const validPath = kind === "loopback"
    ? url.pathname === "/o/oauth2/v2/auth"
    : url.pathname === "/o/oauth2/auth" || url.pathname === "/o/oauth2/v2/auth";
  const validRedirect = kind === "loopback"
    ? Boolean(redirectUri && /^http:\/\/127\.0\.0\.1:[1-9][0-9]{0,4}\/$/u.test(redirectUri))
    : redirectUri === ANTIGRAVITY_CODE_REDIRECT_URI;
  if (
    url.origin !== "https://accounts.google.com" ||
    !validPath ||
    url.username || url.password || url.hash ||
    url.searchParams.getAll("state").length !== 1 ||
    url.searchParams.getAll("redirect_uri").length !== 1 ||
    url.searchParams.getAll("response_type").length !== 1 ||
    url.searchParams.get("response_type") !== "code" ||
    !state || state.length > 512 || /\s/u.test(state) ||
    !redirectUri || !validRedirect
  ) {
    throw new Error("Antigravity returned an invalid Google sign-in URL.");
  }
  if (kind === "loopback") {
    const redirect = new URL(redirectUri);
    if (Number(redirect.port) < 1024 || Number(redirect.port) > 65535) {
      throw new Error("Antigravity returned an invalid Google sign-in URL.");
    }
  }
  return { authorizationUrl, redirectUri, state };
}

const LOGIN_CODE = /^[\w./~-]{1,2048}$/u;

/** What a paste turned into: the line for `agy acp --login`, or why it was turned away. `stale` is a page from an
 * earlier sign-in, whose code only that sign-in's ended login process could have used. */
export type AntigravityLoginPaste = { line: string } | { refused: "invalid" | "stale" };

/** A paste as people bring it: wrapped across lines, in quotes, with a label in front, the code still %-encoded, or
 * the page's address with or without its `https://`. */
export function readAntigravityLoginResponse(
  pending: Pick<AntigravityAuthorizationUrl, "redirectUri" | "state">,
  response: string,
  earlierStates: readonly string[] = [],
): AntigravityLoginPaste {
  if (response.length > 16_384) return { refused: "invalid" };
  const unwrap = (text: string) => text.replace(/[\s​-‍⁠﻿]+/gu, "").replace(/^[`'"<([“‘]+|[`'">)\]”’]+$/gu, "");
  const joined = readOne(pending, unwrap(response), earlierStates);
  if ("line" in joined || joined.refused === "stale") return joined;
  const labelled = /^[\p{L}\p{N} ]{1,40}:\s+(\S+)\s*$/u.exec(response.trim());
  return labelled ? readOne(pending, unwrap(labelled[1]!), earlierStates) : joined;
}

function readOne(
  pending: Pick<AntigravityAuthorizationUrl, "redirectUri" | "state">,
  value: string,
  earlierStates: readonly string[],
): AntigravityLoginPaste {
  if (!value) return { refused: "invalid" };
  if (LOGIN_CODE.test(value)) return { line: value };
  const redirect = new URL(pending.redirectUri);
  const address = /^[a-z][a-z\d+.-]*:\/\//iu.test(value) ? value
    : value.startsWith(`${redirect.host}${redirect.pathname}`) ? `${redirect.protocol}//${value}`
      : /^[?&]?code=/u.test(value) ? `${pending.redirectUri}?${value.replace(/^[?&]/u, "")}`
        : null;
  if (!address) {
    // the bare code copied out of the page's address, still %-encoded (4%2F0A...)
    if (!value.includes("%")) return { refused: "invalid" };
    try {
      const decoded = decodeURIComponent(value);
      return LOGIN_CODE.test(decoded) ? { line: decoded } : { refused: "invalid" };
    } catch {
      return { refused: "invalid" };
    }
  }
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return { refused: "invalid" };
  }
  const codes = url.searchParams.getAll("code");
  const states = url.searchParams.getAll("state");
  if (
    `${url.origin}${url.pathname}` !== pending.redirectUri ||
    url.username !== "" ||
    url.password !== "" ||
    codes.length !== 1 || !codes[0] || !LOGIN_CODE.test(codes[0]) ||
    states.length > 1
  ) {
    return { refused: "invalid" };
  }
  if (states.length === 0) return { line: codes[0] };
  if (states[0] === pending.state) return { line: url.href === address ? address : url.href };
  return { refused: earlierStates.includes(states[0]!) ? "stale" : "invalid" };
}

/** Validates what `agy acp --login` accepts on stdin: the code from the Antigravity page or that page's full URL. */
export function antigravityLoginResponse(
  pending: Pick<AntigravityAuthorizationUrl, "redirectUri" | "state">,
  response: string,
): string | undefined {
  const read = readAntigravityLoginResponse(pending, response);
  return "line" in read ? read.line : undefined;
}

export function validateAntigravityCallbackUrl(
  pending: { redirectUri: string; state: string },
  callbackUrl: string,
): URL {
  if (callbackUrl.length > 16_384) throw new Error("The sign-in response URL is too long.");
  let callback: URL;
  try { callback = new URL(callbackUrl); }
  catch { throw new Error("Paste the complete redirect URL from Google."); }
  const expected = new URL(pending.redirectUri);
  const states = callback.searchParams.getAll("state");
  const codes = callback.searchParams.getAll("code");
  const errors = callback.searchParams.getAll("error");
  const issuers = callback.searchParams.getAll("iss");
  if (
    callback.protocol !== "http:" || callback.hostname !== "127.0.0.1" ||
    callback.origin !== expected.origin || callback.pathname !== expected.pathname ||
    callback.username || callback.password || callback.hash ||
    states.length !== 1 || states[0] !== pending.state ||
    !((codes.length === 1 && codes[0] && errors.length === 0) ||
      (errors.length === 1 && errors[0] && codes.length === 0)) ||
    issuers.length > 1 || (issuers.length === 1 && issuers[0] !== "https://accounts.google.com")
  ) throw new Error("This redirect URL does not belong to the current sign-in.");
  return callback;
}

export function forwardAntigravityCallback(callback: URL): Promise<void> {
  return new Promise((resolveForward, reject) => {
    const req = httpRequest({
      protocol: "http:",
      hostname: "127.0.0.1",
      port: callback.port,
      path: `${callback.pathname}${callback.search}`,
      method: "GET",
      agent: false,
      timeout: 10_000,
    }, (response) => {
      response.resume();
      response.once("end", () => {
        const status = response.statusCode ?? 0;
        if (status >= 200 && status < 300) resolveForward();
        else reject(new Error("Could not deliver the Google sign-in response."));
      });
      response.once("error", reject);
    });
    req.once("timeout", () => req.destroy(new Error("The Google sign-in response timed out.")));
    req.once("error", reject);
    req.end();
  });
}
