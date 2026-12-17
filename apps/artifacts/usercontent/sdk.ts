// `window.dusk` inside an artifact: the first script of its srcdoc, right after the WebRTC guard (rtc-guard.ts).
// `sdkMain` is self-contained; the shim page carries its source text and runs it with `(sdkMain)(init, window)`, so it
// may use nothing from outside its own body.
import type { CapName, ShimLoad } from "../../../shared/artifacts-bridge.ts";

export interface SdkInit {
  v: 1;
  caps: CapName[];
  user: ShimLoad["user"];
  theme: "light" | "dark";
  downloadBytes: number;
}

type Win = Window & typeof globalThis;
type Any = any;

export function sdkMain(init: SdkInit, win: Win): void {
  const define = (target: object, name: string, descriptor: PropertyDescriptor) => {
    try { Object.defineProperty(target, name, descriptor); } catch { /* a property the browser locked */ }
  };

  // --- storage: an opaque origin has none, so pages get an in-memory one that lasts as long as the frame
  const memoryStorage = (limitChars: number) => {
    const map = new Map<string, string>();
    let used = 0;
    const api = {
      get length() { return map.size; },
      key(index: number) { return [...map.keys()][index] ?? null; },
      getItem(key: unknown) { const name = String(key); return map.has(name) ? map.get(name)! : null; },
      setItem(key: unknown, value: unknown) {
        const name = String(key);
        const text = String(value);
        const next = used - (map.has(name) ? name.length + map.get(name)!.length : 0) + name.length + text.length;
        if (next > limitChars) throw new win.DOMException("The quota has been exceeded.", "QuotaExceededError");
        map.set(name, text);
        used = next;
      },
      removeItem(key: unknown) { const name = String(key); if (map.has(name)) { used -= name.length + map.get(name)!.length; map.delete(name); } },
      clear() { map.clear(); used = 0; },
    };
    return new Proxy(api, {
      get(target, prop) { return typeof prop === "string" && !(prop in target) ? (map.has(prop) ? map.get(prop) : undefined) : Reflect.get(target, prop); },
      set(target, prop, value) { if (typeof prop !== "string" || prop in target) return false; target.setItem(prop, value); return true; },
      deleteProperty(target, prop) { if (typeof prop === "string") target.removeItem(prop); return true; },
      has(target, prop) { return prop in target || (typeof prop === "string" && map.has(prop)); },
      ownKeys() { return [...map.keys()]; },
      getOwnPropertyDescriptor(_target, prop) { return typeof prop === "string" && map.has(prop) ? { value: map.get(prop), enumerable: true, configurable: true, writable: true } : undefined; },
    });
  };
  for (const name of ["localStorage", "sessionStorage"]) define(win, name, { value: memoryStorage(5_000_000), configurable: true, enumerable: true, writable: false });

  // --- the bridge to the shim
  const shim = win.parent;
  const pending = new Map<string, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  let seq = 0;
  const failure = (code: string, message: string) => Object.assign(new Error(message), { code });
  const post = (message: unknown, transfer: Transferable[] = []) => {
    try { shim.postMessage(message, "*", transfer); } catch { /* the shim went away */ }
  };
  const note = (body: Record<string, unknown>) => post({ v: 1, note: body });
  const request = (cap: CapName, op: string, args?: Record<string, unknown>, transfer?: Transferable[]) => new Promise<unknown>((resolve, reject) => {
    const id = `r${++seq}`;
    pending.set(id, { resolve, reject });
    post({ v: 1, id, cap, op, ...(args ? { args } : {}) }, transfer);
  });

  let user = init.user;
  let theme = init.theme;
  const themeListeners = new Set<(theme: "light" | "dark") => void>();
  const applyTheme = (next: "light" | "dark") => {
    theme = next;
    const html = win.document.documentElement;
    if (html) {
      html.setAttribute("data-theme", next);
      html.style.colorScheme = next;
    }
  };
  applyTheme(theme);

  win.addEventListener("message", (event) => {
    if (event.source !== shim) return;
    const data = event.data as Any;
    if (!data || typeof data !== "object" || data.v !== 1) return;
    if (typeof data.id === "string" && typeof data.ok === "boolean") {
      const waiter = pending.get(data.id);
      if (!waiter) return;
      pending.delete(data.id);
      if (data.ok) waiter.resolve(data.result);
      else waiter.reject(failure(String(data.error?.code ?? "invalid"), String(data.error?.message ?? "The request failed.")));
      return;
    }
    if (data.ev === "theme" && (data.data === "light" || data.data === "dark")) {
      applyTheme(data.data);
      reportBg();
      for (const listener of themeListeners) { try { listener(data.data); } catch { /* the page's own listener */ } }
    }
  });

  const CAPS = ["db", "room", "sample", "downloads", "user", "links"];
  const toPayload = async (data: unknown): Promise<string | ArrayBuffer> => {
    if (typeof data === "string") return data;
    if (data instanceof win.ArrayBuffer) return data.slice(0);
    if (win.ArrayBuffer.isView(data)) {
      const view = data as ArrayBufferView;
      return new win.Uint8Array(view.buffer, view.byteOffset, view.byteLength).slice().buffer;
    }
    if (data instanceof win.Blob) return data.arrayBuffer();
    throw failure("invalid", "save() takes a string, an ArrayBuffer, a typed array or a Blob.");
  };
  const openLink = (url: unknown) => request("links", "open", { url: String(url) }).then(() => undefined);
  const surface = (name: CapName) => {
    switch (name) {
      case "downloads":
        return Object.freeze({
          async save(file: { name?: unknown; mime?: unknown; data?: unknown }) {
            if (!file || typeof file !== "object") throw failure("invalid", "save() takes { name, mime, data }.");
            const data = await toPayload(file.data);
            const bytes = typeof data === "string" ? new win.TextEncoder().encode(data).length : data.byteLength;
            if (bytes > init.downloadBytes) throw failure("too_large", "A download can be at most 20 MB.");
            await request("downloads", "save", { name: String(file.name ?? ""), mime: String(file.mime ?? ""), data }, typeof data === "string" ? [] : [data]);
          },
        });
      case "links":
        return Object.freeze({ open: openLink });
      case "user":
        return Object.freeze({ get me() { return user; }, async get() { user = (await request("user", "get")) as typeof user; return user; } });
      default:
        return Object.freeze({ call: (op: string, args?: Record<string, unknown>) => request(name, op, args) });
    }
  };
  const use = (name: unknown) => {
    if (typeof name !== "string" || !CAPS.includes(name)) return Promise.reject(failure("invalid", `There is no capability named ${String(name)}.`));
    return request(name as CapName, "use").then(() => surface(name as CapName));
  };

  const dusk = Object.freeze({
    version: 1,
    get user() { return user; },
    get theme() { return theme; },
    onTheme(listener: (theme: "light" | "dark") => void) {
      if (typeof listener !== "function") return () => {};
      themeListeners.add(listener);
      return () => { themeListeners.delete(listener); };
    },
    use,
    openLink,
    open: openLink,
    send: () => Promise.reject(failure("unavailable", "An artifact cannot send chat messages.")),
    setContext: () => Promise.resolve(),
  });
  define(win, "dusk", { value: dusk, configurable: true, writable: true, enumerable: false });

  // modals are not allowed in the sandbox; the parent shows what the page wanted to say
  const notice = (kind: string, text: unknown) => { request("user", "notice", { kind, text: String(text ?? "").slice(0, 500) }).catch(() => {}); };
  define(win, "alert", { configurable: true, writable: true, value: (text?: unknown) => { notice("alert", text); } });
  define(win, "confirm", { configurable: true, writable: true, value: (text?: unknown) => { notice("confirm", text); return false; } });
  define(win, "prompt", { configurable: true, writable: true, value: (text?: unknown) => { notice("prompt", text); return null; } });

  // --- what the parent shows about the page: errors, size, background, render time
  const describe = (value: unknown) => {
    if (value instanceof Error) return `${value.name}: ${value.message}`;
    if (typeof value === "string") return value;
    try { return JSON.stringify(value) ?? String(value); } catch { return String(value); }
  };
  const report = (message: string, line?: number) => note({ t: "error", message: message.slice(0, 2_000), ...(typeof line === "number" && line > 0 ? { line } : {}) });
  win.addEventListener("error", (event) => {
    if (event instanceof win.ErrorEvent) report(event.message || describe(event.error), event.lineno);
  }, true);
  win.addEventListener("unhandledrejection", (event) => report(`Unhandled rejection: ${describe(event.reason)}`));
  win.addEventListener("securitypolicyviolation", (event) => report(`Blocked by the artifact's security policy: ${event.effectiveDirective} ${event.blockedURI}`, event.lineNumber));
  // Forms: form-action 'none' and the sandbox keep form data in the frame. Two cases still move it, so the SDK stops
  // them before the page sees the event: a submission the policy refuses makes Chromium (159) commit an error page
  // over the app, and one to the artifact's own about:srcdoc (a GET form with no action) is not refused at all and
  // reloads the artifact, losing its state. Capture phase on the window, and on every shadow root since submit does
  // not cross one, so a page's stopPropagation() cannot skip it; the page's own handlers still run. A dialog form
  // only closes its dialog.
  const cancelSubmit = (event: Event) => {
    const form = event.target as HTMLFormElement | null;
    const method = ((event as SubmitEvent).submitter?.getAttribute("formmethod") ?? form?.getAttribute?.("method") ?? "").trim().toLowerCase();
    if (method !== "dialog") event.preventDefault();
  };
  win.addEventListener("submit", cancelSubmit, true);
  const attachShadow = win.Element?.prototype.attachShadow;
  if (attachShadow) {
    define(win.Element.prototype, "attachShadow", {
      configurable: true, writable: true,
      value(this: Element, init: ShadowRootInit) {
        const root = attachShadow.call(this, init);
        root.addEventListener("submit", cancelSubmit, true);
        return root;
      },
    });
  }
  // form.submit() fires no event; aimed at an about: URL it would only reload the artifact
  const formSubmit = win.HTMLFormElement?.prototype.submit;
  if (formSubmit) {
    define(win.HTMLFormElement.prototype, "submit", {
      configurable: true, writable: true,
      value(this: HTMLFormElement) {
        if (/^about:/i.test(this.action)) return;
        formSubmit.call(this);
      },
    });
  }
  const consoleError = win.console.error;
  win.console.error = function (...args: unknown[]) {
    report(args.map(describe).join(" "));
    return consoleError.apply(this, args);
  };

  let lastBg = "";
  const reportBg = () => {
    const doc = win.document;
    const pick = (element: Element | null) => (element ? win.getComputedStyle(element).backgroundColor : "");
    const clear = (color: string) => !color || color === "transparent" || /^rgba\(.*,\s*0\)$/.test(color);
    let color = pick(doc.body);
    if (clear(color)) color = pick(doc.documentElement);
    if (clear(color) || color === lastBg) return;
    lastBg = color;
    note({ t: "bg", color });
  };
  const reportSize = () => {
    const doc = win.document;
    note({ t: "size", height: Math.max(doc.documentElement?.scrollHeight ?? 0, doc.body?.scrollHeight ?? 0) });
  };
  if (typeof win.ResizeObserver === "function" && win.document.documentElement) new win.ResizeObserver(reportSize).observe(win.document.documentElement);
  win.addEventListener("DOMContentLoaded", () => { reportBg(); reportSize(); });
  win.addEventListener("load", () => {
    reportBg();
    reportSize();
    note({ t: "rendered", ms: win.performance.now() });
  });
}
