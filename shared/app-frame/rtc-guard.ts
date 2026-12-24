// Security: Chromium (159) and Electron (43) ignore the CSP `webrtc` directive ("Unrecognized Content-Security-Policy
// directive 'webrtc'"), so a frame that may not fetch can still reach a STUN server, which hands back the viewer's
// public IP; and a nested about:blank or srcdoc frame has its own RTCPeerConnection (the claude.ai STUN leak,
// github.com/atuinsh/claude-com-stun-leak). The guard runs first in every untrusted page (bot pages, MCP apps,
// artifacts): every realm the page can reach loses its RTC interfaces, every frame it makes is torn down at once, and
// declarative shadow roots, which would hide a frame from the observer, are never parsed. A best effort, not a
// boundary: the desktop artifacts window adds a UDP policy, but chat frames share the main window with live calls.
//
// `rtcGuardMain` is self-contained: pages carry its source text and run it as `(rtcGuardMain)(window, label)`, so it
// may use nothing from outside its own body.

// typed loosely: shared/ also compiles for the server, which has no DOM lib
type Any = any;
type Win = Any;

/** `label`: what the page is called in the console warning, "an artifact" or "an app". */
export function rtcGuardMain(win: Win, label: string): void {
  const hardened = new WeakSet<object>();
  const roots = new Set<Any>();
  const FRAMES = "iframe,frame,object,embed,fencedframe,portal";
  const FRAME_TAGS = new Set(["IFRAME", "FRAME", "OBJECT", "EMBED", "FENCEDFRAME", "PORTAL"]);
  const stripDsd = (html: unknown) => String(html).replace(/shadowrootmode/gi, "data-blocked-shadowrootmode");
  let warned = false;

  const define = (target: object, name: string, descriptor: PropertyDescriptor) => {
    try { Object.defineProperty(target, name, descriptor); } catch { /* a property the browser locked */ }
  };

  const contentWindowOf = new Map<object, (frame: Any) => Win | null>();

  const teardown = (frame: Any, w: Win) => {
    const read = contentWindowOf.get(w);
    try {
      const child = read ? read(frame) : null;
      if (child) harden(child);
    } catch { /* cross-origin or gone */ }
    frame.remove();
    if (!warned) {
      warned = true;
      w.console.warn(`dusk: frames inside ${label} are not available.`);
    }
  };

  const sweep = (node: unknown, w: Win) => {
    if (!node || typeof node !== "object") return;
    const element = node as Any;
    if (element.nodeType === 1 && FRAME_TAGS.has(element.tagName.toUpperCase())) teardown(element, w);
    if (typeof element.querySelectorAll === "function") for (const frame of Array.from(element.querySelectorAll(FRAMES))) teardown(frame, w);
    for (const root of roots) {
      try {
        if (root.host && (node === root || (node as Any).contains?.(root.host))) for (const frame of Array.from(root.querySelectorAll(FRAMES))) teardown(frame, w);
      } catch { /* a root whose host went away */ }
    }
  };

  const sweepAll = (w: Win) => {
    sweep(w.document, w);
    for (const root of roots) sweep(root, w);
  };

  function harden(target: Win): void {
    if (!target || hardened.has(target)) return;
    let names: string[];
    try { names = Object.getOwnPropertyNames(target); } catch { return; }
    hardened.add(target);
    for (const name of names) {
      if (/^(webkit)?RTC/.test(name)) define(target, name, { value: undefined, writable: false, enumerable: false, configurable: false });
    }
    try { patchRealm(target); } catch { /* a realm torn down mid-patch */ }
  }

  function patchRealm(w: Win): void {
    const proto = (name: string): Any => (w as Any)[name]?.prototype;
    const observer = new w.MutationObserver((records: Any[]) => {
      for (const record of records) {
        if (record.type === "attributes") sweep(record.target, w);
        else for (const added of Array.from(record.addedNodes)) sweep(added, w);
      }
    });
    const watch = (target: Any) => observer.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "srcdoc", "data"] });
    watch(w.document);

    for (const name of ["HTMLIFrameElement", "HTMLFrameElement", "HTMLObjectElement", "HTMLEmbedElement"]) {
      const target = proto(name);
      if (!target) continue;
      const windowGetter = Object.getOwnPropertyDescriptor(target, "contentWindow")?.get;
      if (windowGetter && name === "HTMLIFrameElement") contentWindowOf.set(w, (frame: Any) => windowGetter.call(frame));
      if (windowGetter) define(target, "contentWindow", { configurable: true, enumerable: true, get() { const child = windowGetter.call(this); if (child) harden(child); return child; } });
      const docGetter = Object.getOwnPropertyDescriptor(target, "contentDocument")?.get;
      if (docGetter) define(target, "contentDocument", { configurable: true, enumerable: true, get() { const doc = docGetter.call(this); if (doc?.defaultView) harden(doc.defaultView); return doc; } });
      const svg = target.getSVGDocument;
      if (typeof svg === "function") define(target, "getSVGDocument", { configurable: true, writable: true, value(this: Any) { const doc = svg.call(this); if (doc?.defaultView) harden(doc.defaultView); return doc; } });
    }

    const after = (target: Any, names: string[], before?: (args: unknown[]) => unknown[]) => {
      if (!target) return;
      for (const name of names) {
        if (!Object.prototype.hasOwnProperty.call(target, name) || typeof target[name] !== "function") continue;
        const original = target[name];
        define(target, name, {
          configurable: true, writable: true, enumerable: true,
          value(this: unknown, ...args: unknown[]) {
            const result = original.apply(this, before ? before(args) : args);
            sweepAll(w);
            return result;
          },
        });
      }
    };
    const INSERT = ["appendChild", "insertBefore", "replaceChild", "append", "prepend", "before", "after", "replaceWith", "replaceChildren", "moveBefore", "insertAdjacentElement", "insertAdjacentHTML"];
    for (const name of ["Node", "Element", "Document", "DocumentFragment", "CharacterData", "DocumentType", "ShadowRoot"]) after(proto(name), INSERT);
    after(proto("Range"), ["insertNode", "surroundContents"]);
    after(proto("Document"), ["execCommand"]);
    after(proto("Document"), ["write", "writeln"], (args) => args.map(stripDsd));
    after(proto("Element"), ["setHTMLUnsafe"], (args) => [stripDsd(args[0]), ...args.slice(1)]);
    after(proto("ShadowRoot"), ["setHTMLUnsafe"], (args) => [stripDsd(args[0]), ...args.slice(1)]);
    const parse = (w.Document as Any)?.parseHTMLUnsafe;
    if (typeof parse === "function") define(w.Document, "parseHTMLUnsafe", { configurable: true, writable: true, value(html: unknown, ...rest: unknown[]) { return parse.call(this, stripDsd(html), ...rest); } });

    for (const name of ["Element", "ShadowRoot"]) {
      const target = proto(name);
      for (const prop of ["innerHTML", "outerHTML"]) {
        const descriptor = target && Object.getOwnPropertyDescriptor(target, prop);
        if (!descriptor?.set) continue;
        define(target, prop, { configurable: true, enumerable: true, get: descriptor.get, set(value: unknown) { descriptor.set!.call(this, value); sweepAll(w); } });
      }
    }

    const attach = proto("Element")?.attachShadow;
    if (typeof attach === "function") {
      define(proto("Element"), "attachShadow", {
        configurable: true, writable: true, enumerable: true,
        value(this: Any, ...args: unknown[]) {
          const root = attach.apply(this, args);
          roots.add(root);
          watch(root);
          return root;
        },
      });
    }

    // custom element reactions run inside an insertion, before any wrapper above sees it return
    const registry = proto("CustomElementRegistry");
    const defineElement = registry?.define;
    if (typeof defineElement === "function") {
      define(registry, "define", {
        configurable: true, writable: true, enumerable: true,
        value(this: Any, name: string, ctor: Any, options?: Any) {
          if (typeof ctor !== "function" || !ctor.prototype) return defineElement.call(this, name, ctor, options);
          for (const reaction of ["connectedCallback", "disconnectedCallback", "adoptedCallback", "attributeChangedCallback", "connectedMoveCallback"]) {
            const original = ctor.prototype[reaction];
            if (typeof original === "function") ctor.prototype[reaction] = function (this: unknown, ...args: unknown[]) { sweepAll(w); return original.apply(this, args); };
          }
          const swept = class extends ctor { constructor(...args: unknown[]) { sweepAll(w); super(...args); } };
          return defineElement.call(this, name, swept, options);
        },
      });
    }
  }

  harden(win);
}

/** The guard as one inline script, for a page's head right after its CSP meta. */
export function rtcGuardScript(label: string): string {
  return `<script>(${rtcGuardMain.toString()})(window, ${JSON.stringify(label).replace(/</g, "\\u003c")});</script>`;
}
