// an app error's first line and where it was thrown, cut down for usage analytics. Privacy: what a person typed, their
// name in a path, emails, keys, ids and addresses never pass; scrubbing its own output changes nothing, so the account
// service can check a line by scrubbing it again.
import { redactSecretsInText } from "./redact.ts";

export const ERROR_LINE_MAX = 160;
const SOURCE = /^[A-Za-z0-9_.-]{1,80}:\d{1,7}(?::\d{1,7})?$/;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function url(raw: string): string {
  const trail = /[).,;:'"]+$/.exec(raw)?.[0] ?? "";
  const bare = trail ? raw.slice(0, -trail.length) : raw;
  try {
    const parsed = new URL(bare);
    const host = parsed.host.toLowerCase();
    if ((parsed.protocol === "http:" || parsed.protocol === "https:") && (LOCAL_HOSTS.has(parsed.hostname) || /(?:^|\.)dusk\.bot$/.test(parsed.hostname))) return `${parsed.protocol}//${host}${trail}`;
  } catch {}
  return `<url>${trail}`;
}

/** the first line of an error's message, with private parts replaced and at most ERROR_LINE_MAX characters; null when
 * nothing is left */
export function scrubErrorLine(text: unknown): string | null {
  if (typeof text !== "string") return null;
  let line = (text.split(/\r?\n/).find(part => part.trim()) ?? "").replace(/./gsu, ch => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? " " : ch).replace(/\s+/g, " ").trim().replace(/^Uncaught (?:\(in promise\) )?/, "");
  line = redactSecretsInText(line).replace(/«redacted \d+ chars»/g, "<secret>");
  line = line
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s<>]+/gi, url)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "<email>")
    .replace(/(?:[A-Za-z]:)?[\\/](?:Users|home|Documents and Settings)[\\/](?:[^\\/\s'"]+(?: [^\\/\s'"]+)*(?=[\\/])|[^\\/\s'"]+)/gi, "~")
    .replace(/"[^"]*"/g, "\"…\"")
    .replace(/'([^']*)'/g, (whole, inner: string) => /^[\w$.:#/-]{0,40}$/.test(inner) ? whole : "'…'")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "<id>")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, ip => ip === "127.0.0.1" ? ip : "<ip>")
    .replace(/\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{16,}\b/g, "<id>")
    .replace(/\b[0-9a-f]{12,}\b/gi, "<id>")
    .replace(/\b\d{6,}\b/g, "<n>");
  line = line.trim();
  if (!line) return null;
  return line.length > ERROR_LINE_MAX ? `${line.slice(0, ERROR_LINE_MAX - 1).trimEnd()}…` : line;
}

/** "file.js:12:34" from a script address and its line and column, or from the first frame of a stack that has one */
export function errorSource(file: unknown, line?: unknown, column?: unknown): string | null {
  if (typeof file !== "string" || !file) return null;
  let name = file, at = Number.isSafeInteger(line) && (line as number) > 0 ? String(line) : "", col = Number.isSafeInteger(column) && (column as number) > 0 ? String(column) : "";
  if (!at) {
    const frame = /\(?((?:[a-z][a-z0-9+.-]*:\/\/|\/|[A-Za-z]:\\)[^\s()]*?):(\d+)(?::(\d+))?\)?\s*$/im.exec(file.split(/\r?\n/).find(part => /:\d+(?::\d+)?\)?\s*$/.test(part)) ?? "");
    if (!frame) return null;
    [, name, at, col = ""] = frame;
  }
  const base = name.split(/[?#]/)[0].split(/[\\/]/).pop() ?? "";
  const source = `${base}:${at}${col ? `:${col}` : ""}`;
  return SOURCE.test(source) ? source : null;
}

/** what an analytics check accepts: a line exactly as scrubErrorLine leaves it */
export const isScrubbedErrorLine = (value: unknown): value is string => typeof value === "string" && value.length <= ERROR_LINE_MAX && scrubErrorLine(value) === value;
export const isErrorSource = (value: unknown): value is string => typeof value === "string" && SOURCE.test(value);
