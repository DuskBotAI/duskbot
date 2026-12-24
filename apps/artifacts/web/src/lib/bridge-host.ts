// The parent side of the artifact sandbox: it makes the shim frame, runs the handshake, and answers every capability
// request itself. Security: it holds the session; nothing it sends into the frame carries a cookie, a CSRF value or a
// token, and every request is checked again here whatever the shim already checked.
import type { CapError, CapName, CapRequest, ShimLoad, ShimNote } from "../../../../../shared/artifacts-bridge.ts";
import { ARTIFACT_BRIDGE_LIMITS, ARTIFACT_FRAME_ALLOW, ARTIFACT_SANDBOX, kit, SHIM_HELLO, SHIM_PATH, SHIM_PORT, type UsercontentMode } from "../../../usercontent/protocol.ts";

export interface UsercontentTarget {
  origin: string;
  mode: UsercontentMode;
}

export type ArtifactLoad = Omit<ShimLoad, "t" | "v" | "kind">;

export interface DownloadAsk { name: string; mime: string; bytes: number }

export interface CapContext { load: ArtifactLoad; frame: HTMLIFrameElement }
export type CapHandler = (request: CapRequest, context: CapContext) => Promise<unknown>;

export class CapFailure extends Error {
  readonly code: CapError;
  constructor(code: CapError, message: string) {
    super(message);
    this.code = code;
  }
}

export interface ArtifactFrameOptions {
  container: HTMLElement;
  usercontent: UsercontentTarget;
  load: ArtifactLoad;
  onNote?: (note: ShimNote) => void;
  /** The click on Save is the user gesture the download needs. */
  confirmDownload?: (ask: DownloadAsk) => Promise<boolean>;
  confirmLink?: (url: string) => Promise<boolean>;
  notice?: (notice: { kind: "alert" | "confirm" | "prompt"; text: string }) => void;
  /** Handlers for capabilities this file answers `unavailable` to (db, room, sample). */
  handlers?: Partial<Record<CapName, CapHandler>>;
  /** Tests pass happy-dom's window; the app uses its own. */
  win?: Window & typeof globalThis;
}

export interface ArtifactFrame {
  readonly frame: HTMLIFrameElement;
  /** Resolves once the shim is connected and has the artifact. */
  readonly ready: Promise<void>;
  setTheme(theme: "light" | "dark"): void;
  reload(load: ArtifactLoad): void;
  destroy(): void;
}

export function outerSandbox(mode: UsercontentMode): string {
  return mode === "site" ? ARTIFACT_SANDBOX.outerSite : ARTIFACT_SANDBOX.outerOpaque;
}

/** The shell names its user-content host in `<meta name="dusk-usercontent" content="opaque https://usercontent.dusk.bot">`;
 * without it, this host with "artifacts" in its first label read as "usercontent" (artifacts-preview.dusk.bot gives
 * usercontent-preview.dusk.bot, artifacts.localhost:5410 gives usercontent.localhost:5410), in opaque mode. */
export function usercontentFromPage(doc: Document = document): UsercontentTarget {
  const content = doc.querySelector('meta[name="dusk-usercontent"]')?.getAttribute("content")?.trim().split(/\s+/) ?? [];
  const [mode, origin] = content;
  if ((mode === "opaque" || mode === "site") && origin && /^https?:\/\/[^/]+$/.test(origin)) return { mode, origin };
  const here = doc.location ?? location;
  const [first = "", ...rest] = here.hostname.split(".");
  return { mode: "opaque", origin: `${here.protocol}//${[first.replace("artifacts", "usercontent"), ...rest].join(".")}${here.port ? `:${here.port}` : ""}` };
}

export const DOWNLOAD_MIME = /^(?:text\/(?!javascript|ecmascript)[a-z0-9.+-]+|application\/json|application\/pdf|application\/zip|text\/csv|image\/(?:png|jpeg|svg\+xml|webp)|application\/vnd\.openxmlformats-officedocument\.(?:wordprocessingml\.document|spreadsheetml\.sheet))$/;
export const BLOCKED_EXTENSIONS = new Set(["exe", "dmg", "pkg", "msi", "msix", "sh", "command", "bat", "cmd", "com", "scr", "apk", "app", "js", "mjs", "cjs",
  "jar", "vbs", "vbe", "ps1", "psm1", "hta", "wsf", "cpl", "lnk", "reg", "deb", "rpm", "appimage", "run", "bin", "dll", "so", "dylib", "workflow", "terminal", "url", "webloc"]);

/** A file name the person sees and saves, or null when it is one that runs. */
export function downloadName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  // control characters, path separators and reserved characters never reach the save dialog
  const name = [...value].map((char) => (char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127 || /[\\/:*?"<>|]/.test(char) ? "_" : char)).join("").trim().replace(/^\.+/, "");
  if (!name || name.length > ARTIFACT_BRIDGE_LIMITS.nameChars) return null;
  const parts = name.toLowerCase().split(".");
  for (const part of parts.slice(1)) if (BLOCKED_EXTENSIONS.has(part.trim())) return null;
  return name;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function nonce(win: Window & typeof globalThis): string {
  const bytes = new Uint8Array(16);
  win.crypto.getRandomValues(bytes);
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return win.btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const DIALOG_STYLE = [
  "border:0;padding:20px;border-radius:14px;max-width:min(420px,calc(100vw - 32px));font:14px/1.5 system-ui,sans-serif;",
  "color:light-dark(#18181b,#f4f4f5);background:light-dark(#fff,#1c1c1f);box-shadow:0 12px 40px rgba(0,0,0,.18);color-scheme:light dark",
].join("");
const BUTTON_STYLE = "font:inherit;border:0;border-radius:9px;padding:7px 14px;cursor:pointer;";

/** A plain native dialog: Esc and Cancel say no. The confirm button wakes after a moment, so a click aimed at the page
 * underneath cannot land on it. */
export function askInDialog(doc: Document, input: { title: string; body: string; confirm: string; cancel?: string }): Promise<boolean> {
  return new Promise((resolve) => {
    const dialog = doc.createElement("dialog");
    dialog.setAttribute("style", DIALOG_STYLE);
    dialog.setAttribute("aria-labelledby", "dusk-ask-title");
    const title = doc.createElement("p");
    title.id = "dusk-ask-title";
    title.textContent = input.title;
    title.setAttribute("style", "margin:0 0 6px;font-weight:600");
    const body = doc.createElement("p");
    body.textContent = input.body;
    body.setAttribute("style", "margin:0 0 16px;overflow-wrap:anywhere;opacity:.8");
    const row = doc.createElement("div");
    row.setAttribute("style", "display:flex;gap:8px;justify-content:flex-end");
    const buttons: HTMLButtonElement[] = [];
    let settled = false;
    const finish = (answer: boolean) => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      resolve(answer);
    };
    if (input.cancel) {
      const cancel = doc.createElement("button");
      cancel.type = "button";
      cancel.textContent = input.cancel;
      cancel.setAttribute("style", `${BUTTON_STYLE}background:light-dark(#f4f4f5,#2a2a2e);color:inherit`);
      cancel.addEventListener("click", () => finish(false));
      buttons.push(cancel);
    }
    const confirm = doc.createElement("button");
    confirm.type = "button";
    confirm.textContent = input.confirm;
    confirm.disabled = Boolean(input.cancel);
    confirm.setAttribute("style", `${BUTTON_STYLE}background:light-dark(#18181b,#f4f4f5);color:light-dark(#fff,#18181b)`);
    confirm.addEventListener("click", () => finish(true));
    buttons.push(confirm);
    row.append(...buttons);
    dialog.append(title, body, row);
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); finish(false); });
    doc.body.append(dialog);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    if (confirm.disabled) (doc.defaultView ?? window).setTimeout(() => { confirm.disabled = false; }, 600);
    (input.cancel ? buttons[0] : confirm)!.focus();
  });
}

export function mountArtifactFrame(options: ArtifactFrameOptions): ArtifactFrame {
  const win = options.win ?? (window as Window & typeof globalThis);
  const doc = options.container.ownerDocument;
  const { origin: ucOrigin, mode } = options.usercontent;
  const parentOrigin = win.location.origin;
  const now = () => win.performance.now();
  const rates = {
    downloads: kit.limiter(ARTIFACT_BRIDGE_LIMITS.rates.downloads, now),
    links: kit.limiter(ARTIFACT_BRIDGE_LIMITS.rates.links, now),
    notice: kit.limiter([[3_000, 1], [60_000, 5]], now),
  };
  let load = options.load;
  let port: MessagePort | null = null;
  let destroyed = false;
  const secret = nonce(win);
  let markReady: () => void = () => {};
  const ready = new Promise<void>((resolve) => { markReady = resolve; });

  const frame = doc.createElement("iframe");
  frame.setAttribute("sandbox", outerSandbox(mode));
  frame.setAttribute("allow", ARTIFACT_FRAME_ALLOW);
  frame.setAttribute("referrerpolicy", "no-referrer");
  frame.setAttribute("title", load.title || "Artifact");
  frame.setAttribute("style", "display:block;border:0;width:100%;height:100%;background:transparent");
  frame.src = `${ucOrigin}${SHIM_PATH}?parent=${encodeURIComponent(parentOrigin)}#n=${secret}`;

  const sendLoad = () => port?.postMessage({ t: "load", v: 1, kind: "app", ...load } satisfies ShimLoad);

  const confirmDownload = options.confirmDownload ?? ((ask: DownloadAsk) => askInDialog(doc, {
    title: "Save a file from this artifact?",
    body: `This artifact wants to save ${ask.name} (${formatBytes(ask.bytes)}).`,
    confirm: "Save",
    cancel: "Cancel",
  }));
  const confirmLink = options.confirmLink ?? ((url: string) => askInDialog(doc, { title: "You're leaving dusk bot", body: url, confirm: "Open link", cancel: "Cancel" }));
  const notice = options.notice ?? ((shown: { kind: string; text: string }) => { void askInDialog(doc, { title: "This artifact says", body: shown.text || "(no text)", confirm: "OK" }); });

  const builtIn: Record<CapName, CapHandler> = {
    async downloads(request) {
      if (request.op === "use") return null;
      if (request.op !== "save") throw new CapFailure("invalid", "downloads takes save.");
      const args = request.args ?? {};
      const name = downloadName(args.name);
      if (!name) throw new CapFailure("invalid", "That file name cannot be saved.");
      const mime = typeof args.mime === "string" ? args.mime.toLowerCase().trim() : "";
      if (!DOWNLOAD_MIME.test(mime)) throw new CapFailure("invalid", "That kind of file cannot be saved.");
      const data = args.data;
      if (typeof data !== "string" && !(data instanceof win.ArrayBuffer)) throw new CapFailure("invalid", "save() needs data.");
      const bytes = typeof data === "string" ? new win.TextEncoder().encode(data).length : data.byteLength;
      if (bytes > ARTIFACT_BRIDGE_LIMITS.downloadBytes) throw new CapFailure("too_large", "A download can be at most 20 MB.");
      if (!rates.downloads.take()) throw new CapFailure("rate_limited", "Too many downloads. Wait a moment.");
      if (!(await confirmDownload({ name, mime, bytes }))) throw new CapFailure("consent_denied", "The person chose not to save it.");
      const url = win.URL.createObjectURL(new win.Blob([data], { type: mime }));
      const link = doc.createElement("a");
      link.href = url;
      link.download = name;
      link.rel = "noopener";
      link.click();
      win.setTimeout(() => win.URL.revokeObjectURL(url), 60_000);
      return null;
    },
    async links(request) {
      if (request.op === "use") return null;
      if (request.op !== "open") throw new CapFailure("invalid", "links takes open.");
      const url = kit.safeLink(request.args?.url);
      if (!url) throw new CapFailure("invalid", "Only https links of at most 2,048 characters, with a short query and no user name or password, can be opened.");
      if (!rates.links.take()) throw new CapFailure("rate_limited", "Too many links. Wait a moment.");
      if (!(await confirmLink(url))) throw new CapFailure("consent_denied", "The person chose not to open it.");
      win.open(url, "_blank", "noopener,noreferrer");
      return null;
    },
    async user(request) {
      if (request.op === "use" || request.op === "get") return load.user;
      if (request.op === "notice") {
        const kind = request.args?.kind;
        if (kind !== "alert" && kind !== "confirm" && kind !== "prompt") throw new CapFailure("invalid", "notice takes alert, confirm or prompt.");
        if (rates.notice.take()) notice({ kind, text: String(request.args?.text ?? "").slice(0, 500) });
        return null;
      }
      throw new CapFailure("invalid", "user takes get.");
    },
    db: () => Promise.reject(new CapFailure("unavailable", "Saved data is not available yet.")),
    room: () => Promise.reject(new CapFailure("unavailable", "Live rooms are not available yet.")),
    sample: () => Promise.reject(new CapFailure("unavailable", "Asking a model is not available yet.")),
  };

  const answer = async (request: CapRequest) => {
    const reply = (body: Record<string, unknown>) => { if (!destroyed) port?.postMessage({ v: 1, id: request.id, ...body }); };
    if (!load.caps.includes(request.cap)) return reply({ ok: false, error: { code: "forbidden", message: `This artifact cannot use ${request.cap} here.` } });
    const handler = options.handlers?.[request.cap] ?? builtIn[request.cap];
    try {
      const result = await handler(request, { load, frame });
      reply({ ok: true, ...(result === undefined ? {} : { result }) });
    } catch (error) {
      const code: CapError = error instanceof CapFailure ? error.code : "unavailable";
      const message = error instanceof CapFailure ? error.message : "That did not work. Try again.";
      if (!(error instanceof CapFailure)) console.error("artifact capability failed", request.cap, request.op, error);
      reply({ ok: false, error: { code, message } });
    }
  };

  const onPort = (event: MessageEvent) => {
    const note = kit.asShimNote(event.data);
    if (note) {
      if (note.t === "ready") {
        sendLoad();
        markReady();
      }
      options.onNote?.(note);
      return;
    }
    const request = kit.asCapRequest(event.data);
    if (request) void answer(request);
  };

  const onMessage = (event: MessageEvent) => {
    if (port || destroyed || event.source !== frame.contentWindow) return;
    // an opaque shim's messages come from origin "null"; the frame identity and the nonce carry the check then
    if (event.origin !== (mode === "site" ? ucOrigin : "null")) return;
    const data = event.data;
    if (!kit.isRecord(data) || data.t !== SHIM_HELLO || data.v !== 1 || data.n !== secret) return;
    const channel = new win.MessageChannel();
    port = channel.port1;
    port.onmessage = onPort;
    // an opaque document cannot be named as a targetOrigin; the window was checked above, in this same task
    frame.contentWindow!.postMessage({ t: SHIM_PORT, v: 1, n: secret }, mode === "site" ? ucOrigin : "*", [channel.port2]);
  };
  win.addEventListener("message", onMessage);
  options.container.append(frame);

  return {
    frame,
    ready,
    setTheme(theme) {
      load = { ...load, theme };
      port?.postMessage({ v: 1, ev: "theme", data: theme });
    },
    reload(next) {
      load = next;
      frame.setAttribute("title", next.title || "Artifact");
      sendLoad();
    },
    destroy() {
      destroyed = true;
      win.removeEventListener("message", onMessage);
      port?.close();
      port = null;
      frame.remove();
    },
  };
}
