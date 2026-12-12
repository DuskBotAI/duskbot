import assert from "node:assert/strict";
import test from "node:test";

import {
  ARTIFACTS_PARTITION,
  ARTIFACTS_WEBRTC_POLICY,
  artifactsFrameNavigationAllowed,
  artifactsNavigationAllowed,
  artifactsOrigins,
  artifactsPartition,
  createArtifactsWindow,
} from "./artifacts-window.mjs";

const ORIGINS = { artifactsUrl: "https://artifacts.dusk.bot", usercontentOrigin: "https://usercontent.dusk.bot", accountUrl: "https://dusk.bot" };

function fakeElectron() {
  const made = { partitions: [], windows: [], opened: [] };
  const session = {
    request: null,
    check: null,
    setPermissionRequestHandler(handler) { this.request = handler; },
    setPermissionCheckHandler(handler) { this.check = handler; },
  };
  class BrowserWindow {
    constructor(options) {
      this.options = options;
      this.loaded = [];
      this.handlers = {};
      this.webContents = {
        policy: null,
        openHandler: null,
        setWebRTCIPHandlingPolicy: (policy) => { this.webContents.policy = policy; },
        setWindowOpenHandler: (handler) => { this.webContents.openHandler = handler; },
        on: (name, handler) => { this.handlers[name] = handler; },
        ran: [],
        executeJavaScript: (code) => { this.webContents.ran.push(code); return Promise.resolve(); },
      };
      made.windows.push(this);
    }
    loadURL(url) { this.loaded.push(url); return Promise.resolve(); }
  }
  return {
    made,
    session,
    electron: {
      BrowserWindow,
      session: { fromPartition: (name) => { made.partitions.push(name); return session; } },
      shell: { openExternal: (url) => { made.opened.push(url); return Promise.resolve(); } },
    },
  };
}

const prevented = () => {
  const event = { stopped: false, preventDefault() { this.stopped = true; } };
  return event;
};

test("the window runs in its own persistent partition, with WebRTC kept off non-proxied UDP", () => {
  const { electron, made } = fakeElectron();
  const win = createArtifactsWindow({ electron, url: "https://artifacts.dusk.bot/a/a0123456789abcdefghijk", ...ORIGINS, partition: artifactsPartition("acct_a") });
  assert.deepEqual(made.partitions, [artifactsPartition("acct_a")]);
  assert.match(artifactsPartition("acct_a"), /^persist:artifacts-[0-9a-f]{24}$/);
  assert.notEqual(artifactsPartition("acct_a"), artifactsPartition("acct_b"));
  assert.notEqual(artifactsPartition("acct_a"), ARTIFACTS_PARTITION);
  assert.equal(artifactsPartition(null), "artifacts-signed-out", "nobody signed in: nothing kept on disk");
  assert.equal(win.webContents.policy, "disable_non_proxied_udp");
  assert.equal(ARTIFACTS_WEBRTC_POLICY, "disable_non_proxied_udp");
  const prefs = win.options.webPreferences;
  assert.equal(prefs.contextIsolation, true);
  assert.equal(prefs.sandbox, true);
  assert.equal(prefs.nodeIntegration, false);
  assert.equal(prefs.nodeIntegrationInSubFrames, false);
  assert.equal(prefs.webviewTag, false);
  assert.equal(prefs.preload, undefined);
  assert.deepEqual(win.loaded, ["https://artifacts.dusk.bot/a/a0123456789abcdefghijk"]);
});

test("only fullscreen and sanitized clipboard writes are granted", () => {
  const { electron, session } = fakeElectron();
  createArtifactsWindow({ electron, url: "https://artifacts.dusk.bot/", ...ORIGINS });
  for (const permission of ["media", "geolocation", "notifications", "midi", "pointerLock", "openExternal", "clipboard-read", "hid", "serial", "usb"]) {
    let granted = null;
    session.request(null, permission, (answer) => { granted = answer; });
    assert.equal(granted, false, permission);
    assert.equal(session.check(null, permission), false, permission);
  }
  for (const permission of ["fullscreen", "clipboard-sanitized-write"]) {
    let granted = null;
    session.request(null, permission, (answer) => { granted = answer; });
    assert.equal(granted, true, permission);
  }
});

test("the window navigates only to the artifacts app and the account sign-in", () => {
  const { electron } = fakeElectron();
  const win = createArtifactsWindow({ electron, url: "https://artifacts.dusk.bot/", ...ORIGINS });
  for (const [url, allowed] of [
    ["https://artifacts.dusk.bot/a/x", true],
    ["https://dusk.bot/v1/artifacts/handoff?state=s", true],
    ["https://usercontent.dusk.bot/shim/v1", false],
    ["https://evil.example/", false],
    ["http://artifacts.dusk.bot/", false],
    ["javascript:alert(1)", false],
    ["file:///etc/passwd", false],
  ]) {
    const event = prevented();
    win.handlers["will-navigate"](event, url);
    assert.equal(!event.stopped, allowed, url);
  }
  const redirect = prevented();
  win.handlers["will-redirect"](redirect, "https://evil.example/", false, true);
  assert.equal(redirect.stopped, true);
});

test("frames load the shim under the window's page and an artifact's srcdoc under the shim, decided by address and parent", () => {
  const origins = artifactsOrigins(ORIGINS);
  const main = { url: "https://artifacts.dusk.bot/a/x" };
  // Electron 43 reports every new subframe's origin as "null" before its first load
  const frameUnder = (parent) => ({ origin: "null", url: "", parent });
  const shimFrame = { origin: "null", url: "https://usercontent.dusk.bot/shim/v1?parent=x", parent: main };
  const appFrame = { origin: "null", url: "about:srcdoc", parent: shimFrame };
  const nav = (url, frame) => ({ isMainFrame: false, url, frame });
  const allowed = (url, frame) => artifactsFrameNavigationAllowed(nav(url, frame), origins, main);
  assert.equal(allowed("https://usercontent.dusk.bot/shim/v1?parent=x#n=y", frameUnder(main)), true);
  assert.equal(allowed("about:srcdoc", frameUnder(shimFrame)), true);
  for (const url of ["https://evil.example/", "https://dusk.bot/dashboard", "https://usercontent.dusk.bot/shim/v2", "https://usercontent.dusk.bot/shim/v1/",
    "https://usercontent.dusk.bot/", "https://user:pw@usercontent.dusk.bot/shim/v1", "https://evil.example/shim/v1", "about:blank", "about:srcdoc",
    "data:text/html,x", "blob:https://artifacts.dusk.bot/1", "javascript:alert(1)"]) assert.equal(allowed(url, frameUnder(main)), false, `under the page: ${url}`);
  for (const url of ["https://usercontent.dusk.bot/shim/v1", "about:blank", "data:text/html,x", "https://evil.example/", "javascript:alert(1)"]) {
    assert.equal(allowed(url, frameUnder(shimFrame)), false, `under the shim: ${url}`);
  }
  for (const url of ["about:blank", "https://usercontent.dusk.bot/shim/v1", "https://evil.example/", "data:text/html,x"]) assert.equal(allowed(url, appFrame), false, `the app itself: ${url}`);
  for (const url of ["about:srcdoc", "about:blank", "https://usercontent.dusk.bot/shim/v1", "https://evil.example/"]) assert.equal(allowed(url, frameUnder(appFrame)), false, `a frame inside the app: ${url}`);
  const fakeShim = { origin: "null", url: "https://evil.example/shim/v1", parent: main };
  assert.equal(allowed("about:srcdoc", frameUnder(fakeShim)), false);
  assert.equal(artifactsFrameNavigationAllowed(nav("about:srcdoc", { get parent() { throw new Error("Render frame was disposed"); } }), origins, main), false);
  assert.equal(artifactsFrameNavigationAllowed(nav("https://usercontent.dusk.bot/shim/v1", frameUnder(main)), origins, undefined), false);
  const { electron } = fakeElectron();
  const win = createArtifactsWindow({ electron, url: "https://artifacts.dusk.bot/", ...ORIGINS });
  const details = { ...nav("https://evil.example/", frameUnder(main)), stopped: false, preventDefault() { this.stopped = true; } };
  win.handlers["will-frame-navigate"](details);
  assert.equal(details.stopped, true);
  const redirected = prevented();
  win.handlers["will-redirect"](redirected, "https://usercontent.dusk.bot/shim/v1", false, false);
  assert.equal(redirected.stopped, true, "a frame is never redirected, even to the shim");
  const webview = prevented();
  win.handlers["will-attach-webview"](webview);
  assert.equal(webview.stopped, true);
});

test("new windows are refused; an https link goes to the browser", async () => {
  const { electron, made } = fakeElectron();
  const win = createArtifactsWindow({ electron, url: "https://artifacts.dusk.bot/", ...ORIGINS });
  assert.deepEqual(win.webContents.openHandler({ url: "https://example.com/x" }), { action: "deny" });
  assert.deepEqual(win.webContents.openHandler({ url: "http://example.com/x" }), { action: "deny" });
  assert.deepEqual(win.webContents.openHandler({ url: "file:///etc/passwd" }), { action: "deny" });
  await Promise.resolve();
  assert.deepEqual(made.opened, ["https://example.com/x"]);
});

test("refuses an address off the artifacts host and origins that are the same", () => {
  const { electron } = fakeElectron();
  assert.throws(() => createArtifactsWindow({ electron, url: "https://evil.example/", ...ORIGINS }));
  assert.throws(() => artifactsOrigins({ artifactsUrl: "https://artifacts.dusk.bot", usercontentOrigin: "https://artifacts.dusk.bot" }));
  assert.equal(artifactsNavigationAllowed("https://dusk.bot/x", artifactsOrigins({ artifactsUrl: "https://artifacts.dusk.bot", usercontentOrigin: "https://usercontent.dusk.bot" })), false);
});

test("an artifact stopped by the shim's own policy gets its Reload card in the window too", () => {
  const { electron } = fakeElectron();
  const main = { url: "https://artifacts.dusk.bot/a/x" };
  const shim = { url: "https://usercontent.dusk.bot/shim/v1", parent: main };
  const frames = new Map([["3:1", { url: "about:srcdoc", parent: shim }], ["3:2", { url: "", parent: { url: "about:srcdoc", parent: shim } }]]);
  const win = createArtifactsWindow({ electron: { ...electron, webFrameMain: { fromId: (p, r) => frames.get(`${p}:${r}`) } }, url: "https://artifacts.dusk.bot/", ...ORIGINS });
  win.webContents.mainFrame = main;
  win.handlers["did-fail-load"]({}, -30, "ERR_BLOCKED_BY_CSP", "https://evil.example/", false, 3, 2);
  assert.equal(win.webContents.ran.length, 0);
  win.handlers["did-fail-load"]({}, -30, "ERR_BLOCKED_BY_CSP", "https://evil.example/", false, 3, 1);
  assert.ok(win.webContents.ran.some((code) => code.includes("dusk-frame-left")));
});
