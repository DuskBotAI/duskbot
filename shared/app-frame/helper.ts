// Injected into a bot's page after the CSP meta: theme variables with light and dark defaults, and
// `window.dusk`, a minimal MCP Apps View on the same bridge as @modelcontextprotocol/ext-apps `App`:
//
//   window.dusk = {
//     send(text): Promise<void>,        // ui/message
//     open(url): Promise<void>,         // ui/open-link
//     setContext(text): Promise<void>,  // ui/update-model-context
//     theme: "light" | "dark",
//   }
//
// A page pasted from an SDK build runs its own App beside this one: the helper's request ids are strings
// ("dusk:1"), never the SDK's numeric ones, and it answers no host request but teardown, so it never
// races the SDK's answer.
import { LEGACY } from "../../electron/legacy-names.mjs";
import { APP_PROTOCOL_VERSION } from "../app.ts";

/** frame → host, params { kind: PagePointer }. A frame in a process of its own can keep the pointer from its parent, and
 * WebKit tells the parent nothing of a tap inside a frame. "over": a mouse moved on the page. "tap": a touch beside the
 * page's controls. The page can post these too, so they only ever show and hide the page's own bar. */
export const PAGE_POINTER_METHOD = "dusk/pointer";
export type PagePointer = "over" | "leave" | "tap";

export const APP_THEME_STYLE = [
  ":root{color-scheme:light dark;",
  "--color-text-primary:light-dark(#1d1d1f,#ececee);",
  "--color-text-secondary:light-dark(#5f5f66,#a9a9b2);",
  "--color-background-primary:light-dark(#ffffff,#1c1c1f);",
  "--color-background-secondary:light-dark(#f4f4f6,#26262a);",
  "--color-border-primary:light-dark(#d8d8de,#3a3a40);",
  "--font-sans:system-ui,-apple-system,\"Segoe UI\",Roboto,\"Helvetica Neue\",Arial,sans-serif;",
  "--font-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}",
].join("");

/** Plain ES2017 with no imports: it runs as written in every browser engine the apps ship in. */
export const APP_HELPER_SOURCE = `(function () {
  "use strict";
  var parent = window.parent;
  if (!parent || parent === window) return;
  var root = document.documentElement;
  var seq = 0;
  var pending = {};
  var post = function (message) { parent.postMessage(message, "*"); };
  var request = function (method, params) {
    return new Promise(function (resolve, reject) {
      var id = "dusk:" + (++seq);
      pending[id] = { resolve: resolve, reject: reject };
      post({ jsonrpc: "2.0", id: id, method: method, params: params });
    });
  };
  var notify = function (method, params) { post({ jsonrpc: "2.0", method: method, params: params || {} }); };
  var api = { theme: "light" };
  var apply = function (context) {
    if (!context || typeof context !== "object") return;
    if (context.theme === "light" || context.theme === "dark") {
      api.theme = context.theme;
      root.style.colorScheme = context.theme;
      root.setAttribute("data-theme", context.theme);
    }
    var vars = context.styles && context.styles.variables;
    if (vars && typeof vars === "object") {
      Object.keys(vars).forEach(function (key) {
        if (key.indexOf("--") === 0 && typeof vars[key] === "string") root.style.setProperty(key, vars[key]);
      });
    }
  };
  window.addEventListener("message", function (event) {
    if (event.source !== parent) return;
    var message = event.data;
    if (!message || message.jsonrpc !== "2.0") return;
    if (message.method === undefined) {
      var waiting = typeof message.id === "string" ? pending[message.id] : undefined;
      if (!waiting) return;
      delete pending[message.id];
      if (message.error) waiting.reject(new Error(String(message.error.message || "The host refused this.")));
      else waiting.resolve(message.result);
      return;
    }
    if (message.method === "ui/notifications/host-context-changed") apply(message.params);
    else if (message.method === "ui/resource-teardown" && message.id !== undefined) post({ jsonrpc: "2.0", id: message.id, result: {} });
  });
  // The page's own height, not the frame's: many pages pin html or body to
  // the viewport (height: 100vh, min-height: 100vh) and centre their content
  // in it, which in a frame that sizes to its content only ever reports the
  // frame's current height while the content spills out above and below.
  // Both are freed for the measurement and put back before the next paint.
  var measure = function () {
    var body = document.body;
    var boxes = body ? [root, body] : [root];
    var saved = boxes.map(function (box) { return [box.style.height, box.style.minHeight, box.style.maxHeight]; });
    boxes.forEach(function (box) {
      box.style.setProperty("height", "max-content", "important");
      box.style.setProperty("min-height", "0", "important");
      box.style.setProperty("max-height", "none", "important");
    });
    var height = Math.ceil(root.getBoundingClientRect().height);
    boxes.forEach(function (box, index) {
      box.style.removeProperty("height");
      box.style.removeProperty("min-height");
      box.style.removeProperty("max-height");
      if (saved[index][0]) box.style.height = saved[index][0];
      if (saved[index][1]) box.style.minHeight = saved[index][1];
      if (saved[index][2]) box.style.maxHeight = saved[index][2];
    });
    return height;
  };
  var watchSize = function () {
    var last = -1;
    var queued = false;
    var later = typeof requestAnimationFrame === "function" ? requestAnimationFrame : function (fn) { return setTimeout(fn, 16); };
    var report = function () {
      if (queued) return;
      queued = true;
      later(function () {
        queued = false;
        var height = measure();
        if (height !== last) { last = height; notify("ui/notifications/size-changed", { height: height }); }
      });
    };
    if (typeof ResizeObserver === "function") {
      var observer = new ResizeObserver(report);
      observer.observe(root);
      if (document.body) observer.observe(document.body);
      else document.addEventListener("DOMContentLoaded", function () { if (document.body) observer.observe(document.body); });
    }
    window.addEventListener("load", report);
    report();
  };
  var ready = request("ui/initialize", {
    appInfo: { name: "dusk-page", version: "1.0.0" },
    appCapabilities: {},
    protocolVersion: "${APP_PROTOCOL_VERSION}"
  }).then(function (result) {
    apply(result && result.hostContext);
    notify("ui/notifications/initialized");
    watchSize();
  });
  var checked = function (result) {
    if (result && result.isError) throw new Error("The host could not do that.");
  };
  api.send = function (text) {
    return ready.then(function () {
      return request("ui/message", { role: "user", content: [{ type: "text", text: String(text) }] });
    }).then(checked);
  };
  api.open = function (url) {
    return ready.then(function () { return request("ui/open-link", { url: String(url) }); }).then(checked);
  };
  api.setContext = function (text) {
    return ready.then(function () {
      return request("ui/update-model-context", { content: [{ type: "text", text: String(text) }] });
    }).then(function () {});
  };
  var controls = "a,button,input,select,textarea,label,summary,video,audio,[onclick],[contenteditable],[tabindex]," +
    "button,link,slider,tab,switch,checkbox,radio,option,menuitem".split(",").map(function (role) { return "[role=" + role + "]"; }).join(",");
  var touch = null;
  window.addEventListener("pointerdown", function (event) {
    touch = event.pointerType === "touch" && event.isPrimary ? { x: event.clientX, y: event.clientY, at: event.timeStamp } : null;
  }, true);
  window.addEventListener("pointerup", function (event) {
    var from = touch;
    touch = null;
    if (!from || event.timeStamp - from.at > 500 || Math.abs(event.clientX - from.x) + Math.abs(event.clientY - from.y) > 10) return;
    var target = event.target;
    if (target && target.closest && target.closest(controls)) return;
    notify("${PAGE_POINTER_METHOD}", { kind: "tap" });
  }, true);
  var over = 0;
  root.addEventListener("pointermove", function (event) {
    if (event.pointerType !== "mouse" || (over && event.timeStamp - over < 50)) return;
    over = event.timeStamp;
    notify("${PAGE_POINTER_METHOD}", { kind: "over" });
  }, { capture: true, passive: true });
  root.addEventListener("pointerleave", function (event) {
    over = 0;
    if (event.pointerType === "mouse") notify("${PAGE_POINTER_METHOD}", { kind: "leave" });
  });
  Object.defineProperty(window, "dusk", { value: api, enumerable: true });
  // pages written before the rename call the same api by its old name
  Object.defineProperty(window, ${JSON.stringify(LEGACY.short)}, { value: api });
})();`;
