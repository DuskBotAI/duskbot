// The trusted shim on the user-content origin. It holds the MessagePort to the parent and nothing else: no cookie, no
// token. It frames the artifact in an opaque srcdoc frame, checks every message the artifact sends, and forwards the
// ones it may send. `shimMain` and `fillSrcdoc` are self-contained; the shim page carries their source text.
import type { CapName, CapRequest, ShimLoad, ShimNote } from "../../../shared/artifacts-bridge.ts";
import type { BridgeKit, BridgeLimits, UsercontentMode } from "./protocol.ts";

export type SrcdocSlot = "init" | "titleJson" | "titleHtml" | "sourceJson" | "sourceRaw";
export type SrcdocPart = string | { slot: SrcdocSlot };

export interface ShimConfig {
  parents: string[];
  mode: UsercontentMode;
  limits: BridgeLimits;
  templates: { html: SrcdocPart[]; jsx: SrcdocPart[] };
  sandbox: string;
  allow: string;
  hello: string;
  portType: string;
}

/** The artifact's srcdoc from a template the server built with buildSrcdoc and jsxPageHtml. An html artifact loses
 * declarative shadow roots, which would hide a frame from the SDK. */
export function fillSrcdoc(parts: SrcdocPart[], load: ShimLoad, downloadBytes: number, strip: (html: string) => string): string {
  const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
  const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const values: Record<string, string> = {
    init: scriptJson({ v: 1, caps: load.caps, user: load.user, theme: load.theme, downloadBytes }),
    titleJson: scriptJson(load.title),
    titleHtml: escapeHtml(load.title),
    sourceJson: scriptJson(load.source),
    sourceRaw: strip(load.source).replace(/shadowrootmode/gi, "data-blocked-shadowrootmode"),
  };
  return parts.map((part) => (typeof part === "string" ? part : values[part.slot] ?? "")).join("");
}

type Win = Window & typeof globalThis;

export function shimMain(cfg: ShimConfig, win: Win, kit: BridgeKit, fill: (parts: SrcdocPart[], load: ShimLoad) => string): void {
  const doc = win.document;
  const parent = new win.URLSearchParams(win.location.search).get("parent");
  const nonce = /^#n=([A-Za-z0-9_-]{22,64})$/.exec(win.location.hash)?.[1];
  if (!parent || !cfg.parents.includes(parent) || !nonce || win.parent === win) return;
  const ancestors = win.location.ancestorOrigins;
  if (ancestors && (ancestors.length === 0 || ancestors[0] !== parent)) return;
  try { win.history.replaceState(null, "", win.location.pathname + win.location.search); } catch { /* an opaque document may not */ }

  const now = () => win.performance.now();
  const L = cfg.limits;
  const rates: Record<string, { take(): boolean }> = {};
  for (const cap of ["db", "room", "sample", "downloads", "user", "links"] as CapName[]) rates[cap] = kit.limiter(L.rates[cap], now);
  const innerRate = kit.limiter(L.rates.inner, now);
  const errorRate = kit.limiter(L.rates.errors, now);

  let port: MessagePort | null = null;
  let inner: HTMLIFrameElement | null = null;
  let load: ShimLoad | null = null;
  const pending = new Map<string, string>();
  let seq = 0;
  let errors: ShimNote[] = [];
  let latest: { size?: ShimNote; bg?: ShimNote } = {};
  let timer: number | null = null;

  const toParent = (message: unknown, transfer: Transferable[] = []) => {
    try { port?.postMessage(message, transfer); } catch { /* the parent closed the port */ }
  };
  // the artifact's origin is opaque, so its frame can only be addressed with "*"
  const toInner = (message: unknown) => {
    try { inner?.contentWindow?.postMessage(message, "*"); } catch { /* the frame is gone */ }
  };

  const flush = () => {
    timer = null;
    if (latest.size) toParent(latest.size);
    if (latest.bg) toParent(latest.bg);
    latest = {};
    while (errors.length && errorRate.take()) toParent(errors.shift());
    if (errors.length) schedule();
  };
  const schedule = () => { if (timer === null) timer = win.setTimeout(flush, L.notesEveryMs); };

  const render = (next: ShimLoad) => {
    load = next;
    pending.clear();
    errors = [];
    latest = {};
    inner?.remove();
    const frame = doc.createElement("iframe");
    frame.setAttribute("sandbox", cfg.sandbox);
    frame.setAttribute("allow", cfg.allow);
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.setAttribute("title", next.title || "Artifact");
    frame.srcdoc = fill(cfg.templates[next.format], next);
    doc.body.append(frame);
    inner = frame;
  };

  const onPort = (event: MessageEvent) => {
    const data = event.data;
    if (kit.isRecord(data) && data.t === "load") {
      const next = kit.asShimLoad(data);
      if (next) render(next);
      else toParent({ t: "error", message: "The artifact could not be loaded." });
      return;
    }
    const reply = kit.asCapReply(data);
    if (reply) {
      const innerId = pending.get(reply.id);
      if (innerId === undefined) return;
      pending.delete(reply.id);
      toInner({ ...reply, id: innerId });
      return;
    }
    const capEvent = kit.asCapEvent(data);
    if (capEvent && load && (capEvent.ev === "theme" || load.caps.includes(capEvent.ev.split(".")[0] as CapName))) toInner(capEvent);
  };

  const onInner = (event: MessageEvent) => {
    if (!innerRate.take()) return;
    const data = event.data;
    if (kit.isRecord(data) && data.v === 1 && "note" in data) {
      const note = kit.asInnerNote(data.note);
      if (!note) return;
      if (note.t === "rendered") toParent(note);
      else if (note.t === "error") {
        errors.push(note);
        if (errors.length > L.errorBuffer) errors.shift();
        schedule();
      } else {
        latest[note.t] = note;
        schedule();
      }
      return;
    }
    const request = kit.asCapRequest(data);
    if (!request) {
      if (kit.isRecord(data) && typeof data.id === "string" && /^[A-Za-z0-9_.:-]{1,64}$/.test(data.id)) toInner(kit.capError("invalid", "That request is not one the bridge takes.", data.id));
      return;
    }
    if (!load) return;
    if (!load.caps.includes(request.cap)) return toInner(kit.capError("forbidden", `This artifact cannot use ${request.cap} here.`, request.id));
    if (request.op !== "use" && !rates[request.cap]!.take()) return toInner(kit.capError("rate_limited", "Too many requests. Wait a moment.", request.id));
    if (pending.size >= L.inflight) return toInner(kit.capError("rate_limited", "Too many requests are waiting. Wait a moment.", request.id));
    const id = `s${++seq}`;
    pending.set(id, request.id);
    const forwarded: CapRequest = { ...request, id };
    const payload = request.args?.data;
    toParent(forwarded, payload instanceof win.ArrayBuffer ? [payload] : []);
  };

  win.addEventListener("message", (event) => {
    if (event.source === win.parent) {
      // the handshake: once, from the allowlisted parent, with this frame's nonce
      if (port || event.origin !== parent) return;
      const data = event.data;
      if (!kit.isRecord(data) || data.t !== cfg.portType || data.v !== 1 || data.n !== nonce || event.ports.length !== 1) return;
      port = event.ports[0]!;
      port.onmessage = onPort;
      toParent({ t: "ready" });
      return;
    }
    if (inner && event.source === inner.contentWindow) onInner(event);
  });

  win.parent.postMessage({ t: cfg.hello, v: 1, n: nonce }, parent);
}
