import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";

import { artifactsPartition } from "./artifacts-window.mjs";
import { PAGE_FADE_OUT_MS, PANEL_UA_TOKEN, REVEAL_CSS, artifactOf, createArtifactsPanel, panelAsk, panelHash } from "./artifacts-panel.mjs";

const BASE = "https://artifacts.dusk.bot", ID = `a${"b".repeat(21)}`, HOSTS = { artifactsUrl: BASE, usercontentOrigin: "https://usercontent.dusk.bot", accountUrl: "https://dusk.bot" };

function fixture({ zoom = 1 } = {}) {
  const sent = [], children = [], partitions = [];
  const page = Object.assign(new EventEmitter(), { mainFrame: { id: "page" }, focused: 0, zoom, destroyed: false,
    focus() { this.focused++; }, isDestroyed() { return this.destroyed; }, getZoomFactor() { return this.zoom; } });
  const win = Object.assign(new EventEmitter(), { webContents: page, destroyed: false, isDestroyed() { return this.destroyed; },
    contentView: { addChildView: (view) => children.push(view), removeChildView: (view) => children.splice(children.indexOf(view), 1) } });
  const views = [];
  const createView = (options) => {
    const contents = Object.assign(new EventEmitter(), { url: "", loaded: [], ua: "Chrome/1", policy: null, opener: null, focused: 0, closed: false, ran: [], drawn: true, mainFrame: { url: "" },
      css: [], executeJavaScript(code) { this.ran.push(code); return Promise.resolve(code.includes("duskPanel") || code.includes("data-preview-state") ? this.drawn : undefined); },
      insertCSS(css) { this.css.push(css); return Promise.resolve("key"); },
      loadURL(url) { this.loaded.push(url); this.url = url; return Promise.resolve(); }, getURL() { return this.url; },
      getUserAgent() { return this.ua; }, setUserAgent(ua) { this.ua = ua; }, setWebRTCIPHandlingPolicy(policy) { this.policy = policy; },
      setWindowOpenHandler(handler) { this.opener = handler; }, focus() { this.focused++; }, isDestroyed() { return this.closed; }, close() { this.closed = true; } });
    const view = { options, webContents: contents, bounds: null, radius: 0, setBounds(bounds) { this.bounds = bounds; }, setBackgroundColor() {}, setBorderRadius(r) { this.radius = r; } };
    views.push(view);
    return view;
  };
  const cleared = [];
  const session = { fromPartition: (name) => { partitions.push(name); return { setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, clearStorageData: async () => { cleared.push(name); }, clearCache: async () => {}, clearAuthCache: async () => {} }; } };
  const frames = new Map();
  const panel = createArtifactsPanel({ createView, session, shell: { openExternal() {} }, send: (event) => sent.push(event), frameFromId: (pid, rid) => frames.get(`${pid}:${rid}`) ?? null });
  panel.attach(win);
  return { panel, win, page, views, children, sent, partitions, cleared, frames };
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** The page loads and the artifacts app draws the artifact. */
async function drawn(contents) {
  contents.emit("dom-ready");
  contents.emit("did-finish-load");
  await sleep(200);
}
const navigate = (contents, url) => { let stopped = false; contents.emit("will-navigate", { preventDefault: () => { stopped = true; } }, url); return stopped; };

test("reads the artifacts app's asks only on its own origin", () => {
  assert.deepEqual(panelAsk(`${BASE}/__panel/close`, BASE), { verb: "close" });
  assert.deepEqual(panelAsk(`${BASE}/__panel/window`, BASE), { verb: "window" });
  assert.deepEqual(panelAsk(`${BASE}/__panel/browser`, BASE), { verb: "browser" });
  assert.deepEqual(panelAsk(`${BASE}/__panel/fix?v=3&text=${encodeURIComponent("TypeError: x")}`, BASE), { verb: "fix", text: "TypeError: x", v: 3 });
  assert.equal(panelAsk(`${BASE}/__panel/fix?v=3&text=`, BASE), null);
  assert.equal(panelAsk(`https://evil.example/__panel/close`, BASE), null);
  assert.equal(panelAsk(`${BASE}/__panel/delete`, BASE), null);
  assert.equal(panelAsk(`${BASE}/__panel/fix?text=${"x".repeat(9000)}`, BASE).text.length, 6000);
  assert.equal(artifactOf(`${BASE}/a/${ID}#v=2`, BASE), ID);
  assert.equal(artifactOf(`https://other.example/a/${ID}`, BASE), null);
  assert.equal(panelHash({ version: 3, theme: "dark" }), "#v=3&theme=dark");
  assert.equal(panelHash({ version: 0, theme: "pink" }), "");
});

test("shows the artifact in the artifacts partition, says it is the panel, and lays it where the page measured", async () => {
  const f = fixture({ zoom: 1.25 });
  f.panel.place({ x: 800, y: 8, width: 600, height: 880 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, hash: "#v=2&theme=light", ...HOSTS });
  const [view] = f.views;
  await drawn(view.webContents);
  assert.deepEqual(f.partitions, [artifactsPartition(null)]);
  assert.equal(view.webContents.policy, "disable_non_proxied_udp");
  assert.ok(view.webContents.ua.endsWith(` ${PANEL_UA_TOKEN}`));
  assert.deepEqual(view.webContents.loaded, [`${BASE}/a/${ID}#v=2&theme=light`]);
  assert.deepEqual(view.bounds, { x: 1000, y: 10, width: 750, height: 1100 });
  assert.deepEqual(f.children, [view]);
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, hash: "#v=2&theme=light", ...HOSTS });
  assert.equal(view.webContents.loaded.length, 1, "the same address is not loaded again");
  f.panel.place(null);
  assert.deepEqual(f.children, [], "no room, no view");
});

test("the page goes over the app only once it has drawn the artifact, and fades out before it goes", async () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 600, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, hash: "#v=1&theme=light", ...HOSTS });
  const contents = f.views[0].webContents;
  contents.drawn = false;
  contents.emit("dom-ready");
  assert.deepEqual(contents.css, [REVEAL_CSS], "every page starts see-through");
  contents.emit("did-finish-load");
  await sleep(200);
  assert.deepEqual(f.children, [], "still loading its own placeholder: the app's stays");
  assert.ok(!f.sent.some((event) => event.type === "shown"));
  contents.drawn = true;
  await sleep(200);
  assert.deepEqual(f.children, [f.views[0]]);
  assert.deepEqual(f.sent.filter((event) => event.type === "shown"), [{ type: "shown", id: ID }]);
  assert.ok(contents.ran.some((code) => code.includes("duskShown = \"1\"")), "marked shown, which fades it in");

  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, hash: "#v=2&theme=light", ...HOSTS });
  contents.emit("did-start-navigation", { isMainFrame: true, isSameDocument: true });
  assert.deepEqual(f.children, [f.views[0]], "another version of the same artifact stays drawn");

  f.panel.hide();
  f.panel.place(null);
  assert.deepEqual(f.children, [f.views[0]], "fading out where it was");
  assert.ok(contents.ran.some((code) => code.includes("duskLeaving = \"1\"")));
  await sleep(PAGE_FADE_OUT_MS + 60);
  assert.deepEqual(f.children, [], "gone once faded");
});

test("another artifact's page never shows the last one's while it loads", async () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 600, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  const contents = f.views[0].webContents;
  await drawn(contents);
  assert.equal(f.children.length, 1);
  const other = `a${"c".repeat(21)}`;
  f.panel.show({ id: other, url: `${BASE}/a/${other}`, ...HOSTS });
  assert.deepEqual(f.children, [], "taken away at once");
  contents.drawn = false;
  contents.emit("did-finish-load");
  await sleep(200);
  assert.deepEqual(f.children, []);
  contents.drawn = true;
  await sleep(200);
  assert.equal(f.children.length, 1);
});

test("after a sign-in handoff, the version and theme follow once the artifact's page is up", () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: "https://dusk.bot/handoff#t=secret", hash: "#v=4&theme=dark", ...HOSTS });
  const contents = f.views[0].webContents;
  assert.deepEqual(contents.loaded, ["https://dusk.bot/handoff#t=secret"]);
  assert.equal(f.panel.signedInTo(BASE), false);
  contents.emit("did-navigate", {}, `${BASE}/a/${ID}`);
  assert.deepEqual(contents.loaded.at(-1), `${BASE}/a/${ID}#v=4&theme=dark`);
  assert.equal(f.panel.signedInTo(BASE), true);
});

test("close, pop out and fix come back to the page; other places stay closed to the panel", () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  const contents = f.views[0].webContents;
  assert.equal(navigate(contents, `${BASE}/__panel/fix?v=2&text=boom`), true);
  assert.deepEqual(f.sent.at(-1), { type: "fix", id: ID, text: "boom", v: 2 });
  assert.equal(navigate(contents, "https://evil.example/"), true);
  assert.equal(navigate(contents, `${BASE}/a/${ID}`), false);
  assert.equal(navigate(contents, `${BASE}/__panel/close`), true);
  assert.deepEqual(f.sent.at(-1), { type: "closed", id: ID });
  assert.deepEqual(f.children, []);
  assert.equal(f.panel.shown(), null);
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  navigate(contents, `${BASE}/__panel/window`);
  assert.deepEqual(f.sent.at(-1), { type: "window", id: ID });
});

test("an address off the artifacts host is refused, and the window's own navigation puts the panel away", () => {
  const f = fixture();
  assert.throws(() => f.panel.show({ id: ID, url: "https://evil.example/a", ...HOSTS }), /not on the artifacts host/);
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  f.page.emit("did-navigate");
  assert.equal(f.panel.shown(), null);
  assert.deepEqual(f.children, []);
});

test("another account on this computer never sees the last one's artifacts: the page closes, its session is cleared", async () => {
  const f = fixture();
  assert.equal(await f.panel.accountChanged("acct_a"), true);
  assert.deepEqual(f.cleared, ["persist:artifacts"], "the old shared session is cleared once");
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  f.views[0].webContents.emit("did-navigate", {}, `${BASE}/a/${ID}`);
  assert.equal(f.panel.signedInTo(BASE), true);
  assert.equal(f.partitions.at(-1), artifactsPartition("acct_a"));
  assert.equal(await f.panel.accountChanged("acct_a"), false, "the same account changes nothing");
  assert.equal(await f.panel.accountChanged(null), true);
  assert.equal(f.views[0].webContents.closed, true);
  assert.deepEqual(f.sent.at(-1), { type: "closed", id: ID, reason: "account" });
  assert.ok(f.cleared.includes(artifactsPartition("acct_a")));
  assert.equal(f.panel.signedInTo(BASE), false, "the next open signs in again");
  await f.panel.accountChanged("acct_b");
  f.panel.show({ id: ID, url: "https://dusk.bot/handoff#t=b", ...HOSTS });
  assert.equal(f.views.length, 2, "a new page in a new session");
  assert.equal(f.partitions.at(-1), artifactsPartition("acct_b"));
});

const tick = () => new Promise((resolve) => setImmediate(resolve));

test("a second open while the first sign-in runs rides on it, and the latest ask wins once it lands", () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: "https://dusk.bot/handoff#t=one", hash: "#v=1&theme=light", ...HOSTS });
  const other = `a${"c".repeat(21)}`;
  f.panel.show({ id: other, url: "https://dusk.bot/handoff#t=two", hash: "#v=2&theme=dark", ...HOSTS });
  const contents = f.views[0].webContents;
  assert.deepEqual(contents.loaded, ["https://dusk.bot/handoff#t=one"], "no second load that would change only the fragment");
  assert.equal(f.panel.shown(), other);
  // the first handoff lands on the first artifact; the panel goes on to the one asked for last, in its theme
  contents.emit("did-navigate", {}, `${BASE}/a/${ID}`);
  assert.equal(contents.loaded.at(-1), `${BASE}/a/${other}#v=2&theme=dark`);
  contents.emit("did-navigate", {}, `${BASE}/a/${other}`);
  assert.equal(contents.loaded.length, 2, "and stops there");
  assert.equal(f.views[0].radius, 14, "rounded like the room it sits in");
});

test("a failed load says so, and Try again loads the same address again", () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, hash: "#v=1", ...HOSTS });
  const contents = f.views[0].webContents;
  contents.emit("did-fail-load", {}, -3, "aborted", contents.url, true);
  assert.equal(f.sent.length, 0, "a replaced load is no failure");
  contents.emit("did-fail-load", {}, -106, "offline", contents.url, true);
  assert.deepEqual(f.sent.at(-1), { type: "failed", id: ID });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, hash: "#v=1", force: true, ...HOSTS });
  assert.equal(contents.loaded.length, 2);
});

test("an artifacts app from before the panel gets told apart, and a refused load inside an app is reported to the page", async () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  const contents = f.views[0].webContents;
  contents.drawn = false;
  contents.emit("did-finish-load");
  await tick();
  assert.deepEqual(f.sent.at(-1), { type: "legacy", id: ID });
  const shim = { url: "https://usercontent.dusk.bot/shim/v1", parent: contents.mainFrame };
  const details = { isMainFrame: false, url: "https://evil.example/", frame: { origin: "null", url: "about:srcdoc", parent: shim }, stopped: false, preventDefault() { this.stopped = true; } };
  contents.emit("will-frame-navigate", details);
  assert.equal(details.stopped, true);
  assert.ok(contents.ran.some((code) => code.includes("dusk-frame-left")));
  contents.ran.length = 0;
  const appFrame = details.frame;
  const nested = { isMainFrame: false, url: "https://evil.example/", frame: { origin: "null", url: "", parent: appFrame }, preventDefault() {} };
  contents.emit("will-frame-navigate", nested);
  assert.equal(contents.ran.length, 0, "an app embedding a page it may not load keeps running");
});

test("an app stopped by the shim's own policy is reported from its failed load; a frame the app made is not", () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  const contents = f.views[0].webContents;
  const shim = { url: "https://usercontent.dusk.bot/shim/v1", parent: contents.mainFrame };
  const app = { url: "about:srcdoc", parent: shim };
  f.frames.set("7:1", app);
  f.frames.set("7:2", { url: "", parent: app });
  contents.emit("did-fail-load", {}, -30, "ERR_BLOCKED_BY_CSP", "https://evil.example/", false, 7, 2);
  assert.equal(contents.ran.length, 0);
  contents.emit("did-fail-load", {}, -30, "ERR_BLOCKED_BY_CSP", "https://evil.example/", false, 7, 1);
  assert.ok(contents.ran.some((code) => code.includes("dusk-frame-left")));
  assert.equal(f.sent.length, 0, "a frame's failure is not the panel's");
});

test("the error page of a failed load is not taken for an older artifacts app", async () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  const contents = f.views[0].webContents;
  contents.drawn = false;
  contents.emit("did-fail-load", {}, -106, "offline", contents.url, true);
  contents.emit("did-finish-load");
  await tick();
  assert.deepEqual(f.sent, [{ type: "failed", id: ID }]);
});

test("a version picked inside the panel reaches the chat's cards", () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, hash: "#v=3&theme=dark", ...HOSTS });
  const contents = f.views[0].webContents;
  contents.emit("did-navigate-in-page", {}, `${BASE}/a/${ID}#v=2&theme=dark`, true);
  assert.deepEqual(f.sent.at(-1), { type: "version", id: ID, v: 2 });
  contents.emit("did-navigate-in-page", {}, `${BASE}/a/${ID}#theme=dark`, true);
  contents.emit("did-navigate-in-page", {}, "https://usercontent.dusk.bot/shim/v1#n=x", false);
  assert.equal(f.sent.length, 1);
});

test("Open in browser goes to main and leaves the panel open", () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  assert.equal(navigate(f.views[0].webContents, `${BASE}/__panel/browser`), true);
  assert.deepEqual(f.sent.at(-1), { type: "browser", id: ID });
  assert.equal(f.panel.shown(), ID);
});

/** A top navigation the page starts, as Electron 43 reports it: did-start-navigation first, then will-navigate. */
const startTop = (contents, url) => { contents.emit("did-start-navigation", { url, isMainFrame: true, isSameDocument: false }); return navigate(contents, url); };

test("an ask the panel answers or an address it refuses leaves the drawn page in place, so its buttons keep working", async () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  const [view] = f.views;
  await drawn(view.webContents);
  assert.deepEqual(f.children, [view]);
  assert.equal(startTop(view.webContents, `${BASE}/__panel/browser`), true);
  assert.equal(startTop(view.webContents, `${BASE}/__panel/browser`), true);
  assert.deepEqual(f.sent.filter((event) => event.type === "browser"), [{ type: "browser", id: ID }, { type: "browser", id: ID }]);
  assert.deepEqual(f.children, [view], "Open in browser, twice, keeps the page over the app");
  assert.equal(startTop(view.webContents, `${BASE}/__panel/fix?v=1&text=boom`), true);
  assert.equal(startTop(view.webContents, "https://evil.example/"), true);
  assert.deepEqual(f.children, [view], "fix and a refused address keep it too");

  startTop(view.webContents, `${BASE}/__panel/close`);
  await sleep(PAGE_FADE_OUT_MS + 60);
  assert.deepEqual(f.children, []);
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  assert.deepEqual(f.children, [view], "opened again after a close, the same page comes straight back");
});

test("a navigation that starts and is then stopped before it lands shows the page that stayed", async () => {
  const f = fixture();
  f.panel.place({ x: 0, y: 0, width: 500, height: 800 });
  f.panel.show({ id: ID, url: `${BASE}/a/${ID}`, ...HOSTS });
  const [view] = f.views;
  await drawn(view.webContents);
  view.webContents.emit("did-start-navigation", { url: `${BASE}/elsewhere`, isMainFrame: true, isSameDocument: false });
  assert.deepEqual(f.children, [], "another document is coming: the page goes at once");
  view.webContents.emit("will-redirect", { preventDefault() {} }, "https://evil.example/", false, true);
  view.webContents.emit("did-stop-loading");
  await sleep(200);
  assert.deepEqual(f.children, [view], "the redirect was refused, so the page that stayed comes back");
});
