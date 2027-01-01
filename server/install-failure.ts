import { INSTALL_FAIL_REASONS, type InstallFailReason } from "../shared/product-signals.ts";

export { INSTALL_FAIL_REASONS, type InstallFailReason };

export class InstallFailure extends Error {
  readonly reason: InstallFailReason;

  constructor(reason: InstallFailReason, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "InstallFailure";
    this.reason = reason;
  }
}

const NETWORK_CODES = new Set([
  "ENOTFOUND", "EAI_AGAIN", "ECONNRESET", "ECONNREFUSED", "ECONNABORTED", "ETIMEDOUT", "ENETUNREACH", "ENETDOWN", "EHOSTUNREACH",
  "EPIPE", "EPROTO", "CERT_HAS_EXPIRED", "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "SELF_SIGNED_CERT_IN_CHAIN", "DEPTH_ZERO_SELF_SIGNED_CERT",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY", "ERR_TLS_CERT_ALTNAME_INVALID",
]);

function codeOf(error: unknown): string | undefined {
  const code = typeof error === "object" && error !== null ? Reflect.get(error, "code") : undefined;
  return typeof code === "string" ? code : undefined;
}

/** undici reports a socket failure as "fetch failed" with the real error in `cause`. */
function chain(error: unknown): unknown[] {
  const seen: unknown[] = [];
  for (let current = error; current !== undefined && current !== null && seen.length < 5; ) {
    if (seen.includes(current)) break;
    seen.push(current);
    current = typeof current === "object" ? Reflect.get(current, "cause") : undefined;
  }
  return seen;
}

export function installFailureReason(error: unknown): InstallFailReason {
  for (const link of chain(error)) {
    if (link instanceof InstallFailure) return link.reason;
  }
  const links = chain(error);
  const text = links.map((link) => (link instanceof Error ? link.message : typeof link === "string" ? link : "")).join(" ");
  // npm and the vendors' scripts only print theirs
  const codes = [...links.map(codeOf).filter((code): code is string => Boolean(code)), ...(text.match(/\b(?:E[A-Z]{4,}|EAI_AGAIN|[A-Z_]*CERT[A-Z_]*|UNABLE_TO_[A-Z_]+)\b/gu) ?? [])];
  // said with advice about the disk and the network, so it comes first
  if (/does not start|was not found afterwards/u.test(text)) return "start";
  if (codes.includes("ENOSPC") || /no space left|not enough (?:free )?(?:space|disk)|free space to install|disk (?:is )?full/iu.test(text)) return "disk";
  if (/checksum/iu.test(text)) return "checksum";
  if (codes.some((code) => NETWORK_CODES.has(code) || code.startsWith("UND_ERR")) || /fetch failed|network|socket hang up|download failed/iu.test(text)) {
    return "network";
  }
  if (links.some((link) => link instanceof Error && (link.name === "TimeoutError" || link.name === "AbortError"))) return "network";
  if (codes.some((code) => ["EACCES", "EPERM", "EROFS", "EBUSY"].includes(code))) return "permission";
  return "other";
}

export function installFailureLog(what: string, reason: InstallFailReason, error: unknown): string {
  const detail = chain(error)
    .map((link) => (link instanceof Error ? `${link.message}${codeOf(link) ? ` [${codeOf(link)}]` : ""}` : String(link)))
    .filter(Boolean)
    .join(" <- ");
  return `install: ${what} failed (${reason}): ${detail || "no detail"}`;
}
