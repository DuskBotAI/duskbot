// The message checks the shim, the artifact's SDK and the parent share. `bridgeKit` is self-contained: the shim page
// carries its source text, so the frame and the parent run the same validators.
import type { CapError, CapEvent, CapName, CapReply, CapRequest, ShimLoad, ShimNote } from "../../../shared/artifacts-bridge.ts";
import { ARTIFACT_LIMITS } from "../../../shared/artifacts.ts";
import { APP_FRAME_LIMITS } from "../../../shared/app-frame/bridge.ts";

export type { CapError, CapEvent, CapName, CapReply, CapRequest, ShimLoad, ShimNote };

export const CAP_NAMES: readonly CapName[] = ["db", "room", "sample", "downloads", "user", "links"];
export const CAP_ERRORS: readonly CapError[] = ["sign_in_required", "forbidden", "consent_denied", "not_found", "too_large", "rate_limited", "quota_exceeded", "invalid", "unavailable"];

export const SHIM_PATH = "/shim/v1";
export const SHIM_HELLO = "dusk.shim.hello";
export const SHIM_PORT = "dusk.shim.port";

/** Sandbox flags. Security: the inner frame is never same-origin with anything, so it cannot reach the shim's
 * globals or its MessagePort; neither frame may navigate the top, open windows, download or show modals.
 * A frame's flags are its own attribute plus its parent document's (HTML "sandboxing flag set"), so the inner
 * `allow-forms` needs the outer one too. `allow-forms` only lets the `submit` event and the app's handler run: every
 * frame that holds it is bound by `form-action 'none'` (the shim's header CSP, which the srcdoc inherits, and the
 * srcdoc's own policy), so a submission never navigates or sends anything. */
export const ARTIFACT_SANDBOX = {
  outerSite: "allow-scripts allow-same-origin allow-forms",
  outerOpaque: "allow-scripts allow-forms",
  inner: "allow-scripts allow-forms",
} as const;
export const ARTIFACT_FRAME_ALLOW = "fullscreen; clipboard-write";
/** Security: the artifact itself gets neither; nothing of ours needs them inside the frame */
export const ARTIFACT_INNER_ALLOW = "fullscreen 'none'; clipboard-write 'none'";

export type UsercontentMode = "site" | "opaque";

export const ARTIFACT_BRIDGE_LIMITS = {
  messageBytes: APP_FRAME_LIMITS.messageBytes,
  downloadBytes: 20 * 1024 * 1024,
  sourceBytes: ARTIFACT_LIMITS.appSourceBytes,
  titleChars: ARTIFACT_LIMITS.titleChars,
  linkChars: APP_FRAME_LIMITS.linkChars,
  linkQueryChars: 512,
  inflight: 64,
  errorChars: 2_000,
  errorBuffer: 500,
  nameChars: 200,
  maxHeight: 100_000,
  /** [window ms, max] pairs, all of which must have room. */
  rates: {
    inner: [[1_000, 200]],
    links: [[2_000, 1]],
    downloads: [[3_000, 1], [600_000, 20]],
    user: [[1_000, 20]],
    db: [[1_000, 30], [60_000, 600]],
    room: [[1_000, 30], [60_000, 600]],
    sample: [[1_000, 5], [60_000, 60]],
    errors: [[60_000, APP_FRAME_LIMITS.logsPerMinute]],
  },
  notesEveryMs: 100,
} as const;

export type BridgeLimits = typeof ARTIFACT_BRIDGE_LIMITS;

/** What an artifact's SDK posts to the shim besides capability requests. */
export type InnerNote = Exclude<ShimNote, { t: "ready" }>;

export interface BridgeKit {
  isRecord(value: unknown): value is Record<string, unknown>;
  utf8Bytes(text: string): number;
  /** JSON size in bytes, or null when the value does not serialize. */
  jsonBytes(value: unknown): number | null;
  limiter(rules: ReadonlyArray<readonly [number, number]>, now: () => number): { take(): boolean };
  asCapRequest(data: unknown): CapRequest | null;
  asCapReply(data: unknown): CapReply | null;
  asCapEvent(data: unknown): CapEvent | null;
  asInnerNote(data: unknown): InnerNote | null;
  asShimNote(data: unknown): ShimNote | null;
  asShimLoad(data: unknown): ShimLoad | null;
  /** An https link the parent may offer to open, or null. */
  safeLink(value: unknown): string | null;
  capError(code: CapError, message: string, id: string): CapReply;
}

export function bridgeKit(limits: BridgeLimits): BridgeKit {
  const CAPS = ["db", "room", "sample", "downloads", "user", "links"];
  const ERRORS = ["sign_in_required", "forbidden", "consent_denied", "not_found", "too_large", "rate_limited", "quota_exceeded", "invalid", "unavailable"];
  const ROLES = ["viewer", "commenter", "editor", "owner"];
  const ID = /^[A-Za-z0-9_.:-]{1,64}$/;
  const OP = /^[a-z][A-Za-z0-9_.]{0,39}$/;
  const EV = /^[a-z][A-Za-z0-9_.]{0,39}$/;
  const COLOR = /^(?:#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color)\([0-9a-zA-Z.,%/+\s-]{1,80}\)|transparent)$/;

  const isRecord = (value: unknown): value is Record<string, unknown> => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  };
  const utf8Bytes = (text: string): number => {
    let bytes = 0;
    for (let index = 0; index < text.length; index++) {
      const code = text.charCodeAt(index);
      if (code < 0x80) bytes += 1;
      else if (code < 0x800) bytes += 2;
      else if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length) { bytes += 4; index++; }
      else bytes += 3;
    }
    return bytes;
  };
  const jsonBytes = (value: unknown): number | null => {
    let text: string | undefined;
    try { text = JSON.stringify(value); } catch { return null; }
    if (text === undefined) return null;
    return text.length * 3 <= limits.messageBytes ? text.length : utf8Bytes(text);
  };
  const limiter = (rules: ReadonlyArray<readonly [number, number]>, now: () => number) => {
    const stamps: number[] = [];
    const longest = Math.max(...rules.map((rule) => rule[0]));
    return {
      take(): boolean {
        const at = now();
        while (stamps.length && at - stamps[0]! >= longest) stamps.shift();
        for (const [ms, max] of rules) {
          let inWindow = 0;
          for (const stamp of stamps) if (at - stamp < ms) inWindow++;
          if (inWindow >= max) return false;
        }
        stamps.push(at);
        return true;
      },
    };
  };
  const isPayload = (value: unknown) => typeof value === "string" || value instanceof ArrayBuffer;
  const payloadBytes = (value: unknown) => (typeof value === "string" ? utf8Bytes(value) : (value as ArrayBuffer).byteLength);

  const asCapRequest = (data: unknown): CapRequest | null => {
    if (!isRecord(data) || data.v !== 1 || typeof data.id !== "string" || !ID.test(data.id)) return null;
    if (typeof data.cap !== "string" || !CAPS.includes(data.cap) || typeof data.op !== "string" || !OP.test(data.op)) return null;
    if (data.args !== undefined && !isRecord(data.args)) return null;
    const args = data.args as Record<string, unknown> | undefined;
    // a download's bytes are the one payload past the message cap, and only as a string or an ArrayBuffer
    if (data.cap === "downloads" && data.op === "save" && args && isPayload(args.data)) {
      if (payloadBytes(args.data) > limits.downloadBytes) return null;
      const rest = { ...args, data: null };
      const restBytes = jsonBytes({ v: 1, id: data.id, cap: data.cap, op: data.op, args: rest });
      if (restBytes === null || restBytes > limits.messageBytes) return null;
    } else {
      const bytes = jsonBytes(data);
      if (bytes === null || bytes > limits.messageBytes) return null;
    }
    return { v: 1, id: data.id, cap: data.cap as CapName, op: data.op, ...(args ? { args } : {}) };
  };

  const asCapReply = (data: unknown): CapReply | null => {
    if (!isRecord(data) || data.v !== 1 || typeof data.id !== "string" || !ID.test(data.id) || typeof data.ok !== "boolean") return null;
    const bytes = jsonBytes(data);
    if (bytes === null || bytes > limits.messageBytes) return null;
    if (data.ok) return { v: 1, id: data.id, ok: true, ...("result" in data ? { result: data.result } : {}) };
    const error = data.error;
    if (!isRecord(error) || typeof error.code !== "string" || !ERRORS.includes(error.code) || typeof error.message !== "string") return null;
    return { v: 1, id: data.id, ok: false, error: { code: error.code as CapError, message: error.message.slice(0, 500) } };
  };

  const asCapEvent = (data: unknown): CapEvent | null => {
    if (!isRecord(data) || data.v !== 1 || typeof data.ev !== "string" || !EV.test(data.ev)) return null;
    if (data.sub !== undefined && (typeof data.sub !== "string" || data.sub.length > 200)) return null;
    const bytes = jsonBytes(data);
    if (bytes === null || bytes > limits.messageBytes) return null;
    if (data.ev === "theme" && data.data !== "light" && data.data !== "dark") return null;
    return { v: 1, ev: data.ev, ...(data.sub !== undefined ? { sub: data.sub as string } : {}), ...("data" in data ? { data: data.data } : {}) };
  };

  const asInnerNote = (data: unknown): InnerNote | null => {
    if (!isRecord(data)) return null;
    const finite = (value: unknown, max: number) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max;
    switch (data.t) {
      case "rendered":
        return finite(data.ms, 3_600_000) ? { t: "rendered", ms: Math.round(data.ms as number) } : null;
      case "size":
        return finite(data.height, limits.maxHeight) ? { t: "size", height: Math.ceil(data.height as number) } : null;
      case "bg":
        return typeof data.color === "string" && data.color.length <= 100 && COLOR.test(data.color.trim()) ? { t: "bg", color: data.color.trim() } : null;
      case "error": {
        if (typeof data.message !== "string" || !data.message) return null;
        const message = data.message.slice(0, limits.errorChars);
        return finite(data.line, 10_000_000) ? { t: "error", message, line: Math.floor(data.line as number) } : { t: "error", message };
      }
      default:
        return null;
    }
  };

  const asShimNote = (data: unknown): ShimNote | null => (isRecord(data) && data.t === "ready" ? { t: "ready" } : asInnerNote(data));

  const asShimLoad = (data: unknown): ShimLoad | null => {
    if (!isRecord(data) || data.t !== "load" || data.v !== 1 || data.kind !== "app") return null;
    if (data.format !== "html" && data.format !== "jsx") return null;
    if (typeof data.source !== "string" || utf8Bytes(data.source) > limits.sourceBytes) return null;
    if (typeof data.title !== "string" || data.title.length > limits.titleChars) return null;
    if (data.theme !== "light" && data.theme !== "dark") return null;
    if (!Array.isArray(data.caps) || data.caps.some((cap) => typeof cap !== "string" || !CAPS.includes(cap))) return null;
    const caps = [...new Set(data.caps as CapName[])];
    let user: ShimLoad["user"] = null;
    if (data.user !== null) {
      const raw = data.user;
      if (!isRecord(raw) || typeof raw.id !== "string" || !ID.test(raw.id) || typeof raw.name !== "string" || raw.name.length > limits.nameChars) return null;
      if (typeof raw.role !== "string" || !ROLES.includes(raw.role)) return null;
      if (raw.avatar !== undefined && (typeof raw.avatar !== "string" || raw.avatar.length > limits.linkChars)) return null;
      user = { id: raw.id, name: raw.name, role: raw.role as NonNullable<ShimLoad["user"]>["role"], ...(raw.avatar !== undefined ? { avatar: raw.avatar as string } : {}) };
    }
    return { t: "load", v: 1, kind: "app", format: data.format, source: data.source, title: data.title, theme: data.theme, caps, user };
  };

  const safeLink = (value: unknown): string | null => {
    if (typeof value !== "string" || !value || value.length > limits.linkChars) return null;
    let url: URL;
    try { url = new URL(value); } catch { return null; }
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname) return null;
    if (url.search.length > limits.linkQueryChars + 1) return null;
    return url.href.length <= limits.linkChars ? url.href : null;
  };

  const capError = (code: CapError, message: string, id: string): CapReply => ({ v: 1, id, ok: false, error: { code, message } });

  return { isRecord, utf8Bytes, jsonBytes, limiter, asCapRequest, asCapReply, asCapEvent, asInnerNote, asShimNote, asShimLoad, safeLink, capError };
}

export const kit: BridgeKit = bridgeKit(ARTIFACT_BRIDGE_LIMITS);
