// An artifact docked beside the chat in the app's own window: the artifacts app in a view laid over the space the
// page leaves for it, in the artifacts window's partition and with its WebRTC policy and navigation guards. The page
// says where that space is; the artifacts app asks to close, pop out or send errors back by navigating to /__panel/*,
// which never loads.
import { DRAWN_CHECK, DRAWN_MAX_MS, PAGE_FADE_OUT_MS, REVEAL_CSS } from "./artifacts-panel-reveal.mjs";
import { ARTIFACTS_PARTITION, ARTIFACTS_WEBRTC_POLICY, artifactsPartition, clearArtifactsSession, artifactsFrameNavigationAllowed, artifactsNavigationAllowed, artifactsOrigins } from "./artifacts-window.mjs";

export const PANEL_UA_TOKEN = "DuskArtifactsPanel/1";
const PANEL_PATH = "/__panel/";
const ARTIFACT_PATH = /^\/a\/(a[a-z0-9]{21})\/?$/;
const FIX_TEXT_MAX = 6_000;
const GRANTED = new Set(["fullscreen", "clipboard-sanitized-write"]);
/** The corner of the room the page leaves for the panel. */
const PANEL_RADIUS = 14;
/** Chromium's net::ERR_ABORTED: a load replaced by another, not a page that failed. */
const ABORTED = -3;
export { DRAWN_CHECK, PAGE_FADE_IN_MS, PAGE_FADE_OUT_MS, REVEAL_CSS } from "./artifacts-panel-reveal.mjs";
/** A page off the artifacts app (the account's sign-in) waits this long, so a redirect never shows. */
const SIGN_IN_SETTLE_MS = 600;
const PROBE_MS = 80;
const SHOW_PAGE = 'requestAnimationFrame(() => requestAnimationFrame(() => { const r = document.documentElement; delete r.dataset.duskLeaving; r.dataset.duskShown = "1"; }))';
const HIDE_PAGE = 'void (() => { const r = document.documentElement; r.dataset.duskLeaving = "1"; delete r.dataset.duskShown; })()';

/** The artifact's own frame: under the shim, which is under the page. A frame the artifact made sits one level deeper. */
export function isArtifactFrame(frame, mainFrame) {
  try { return Boolean(frame?.parent && frame.parent !== mainFrame && frame.parent.parent === mainFrame); } catch { return false; }
}

/**
 * A refused load of the artifact's own frame leaves its preview empty: the artifacts app is told, and offers a reload.
 * Main refuses some of these itself (will-frame-navigate); the shim's `frame-src 'none'` stops the rest in the page,
 * which main only sees as that frame's failed load (Electron 43.8.7, ERR_BLOCKED_BY_CSP).
 */
export function tellFrameLeft(page, frame) {
  if (isArtifactFrame(frame, page.mainFrame)) void Promise.resolve(page.executeJavaScript?.('dispatchEvent(new Event("dusk-frame-left"))', false)).catch(() => {});
}

/** What the artifacts app asked for, when `url` is one of its /__panel/ addresses on its own origin. */
export function panelAsk(url, artifactsOrigin) {
  let parsed;
  try { parsed = new URL(url); } catch { return null; }
  if (parsed.origin !== artifactsOrigin || !parsed.pathname.startsWith(PANEL_PATH)) return null;
  const verb = parsed.pathname.slice(PANEL_PATH.length);
  if (verb === "close" || verb === "window" || verb === "browser") return { verb };
  if (verb !== "fix") return null;
  const v = Number(parsed.searchParams.get("v"));
  const text = (parsed.searchParams.get("text") ?? "").slice(0, FIX_TEXT_MAX).trim();
  return text ? { verb, text, ...(Number.isInteger(v) && v > 0 ? { v } : {}) } : null;
}

/** The artifact a page of the artifacts app shows, or null. */
export function artifactOf(url, artifactsOrigin) {
  try {
    const parsed = new URL(url);
    return parsed.origin === artifactsOrigin ? ARTIFACT_PATH.exec(parsed.pathname)?.[1] ?? null : null;
  } catch {
    return null;
  }
}

/** `#v=3&theme=dark`, the part of the address the artifacts app reads to pick a version and a theme. */
export function panelHash({ version, theme } = {}) {
  const parts = [];
  if (Number.isInteger(version) && version > 0) parts.push(`v=${version}`);
  if (theme === "light" || theme === "dark") parts.push(`theme=${theme}`);
  return parts.length ? `#${parts.join("&")}` : "";
}

const ROUND = (value) => Math.max(0, Math.round(Number(value) || 0));

/**
 * @param {{
 *   createView: (options: object) => any,
 *   session: { fromPartition(name: string): any },
 *   shell: { openExternal(url: string): unknown },
 *   send: (event: object) => void,
 *   frameFromId?: (processId: number, routingId: number) => any,
 *   log?: (line: string) => void,
 * }} deps `send`: tells the window's page what happened (closed, pop out, fix).
 */
export function createArtifactsPanel({ createView, session, shell, send, frameFromId = () => null, log = () => {} }) {
  let account = null, legacyCleared = false;
  let view = null, win = null, origins = null, base = null, bounds = null, placed = false, shown = null, pending = null, signedIn = false, failed = false;
  // drawn: the loaded page has drawn the artifact; revealed: it is marked shown; leaving: it is fading out before it goes
  let drawn = false, revealed = false, leaving = null, probe = null, loads = 0;
  const alive = () => Boolean(win && !win.isDestroyed());
  const contents = () => (view && !view.webContents.isDestroyed() ? view.webContents : null);

  const run = (script) => { void Promise.resolve(contents()?.executeJavaScript?.(script, true)).catch(() => {}); };
  const detach = () => {
    if (leaving) { clearTimeout(leaving); leaving = null; }
    if (placed && alive() && view) win.contentView.removeChildView(view);
    placed = false;
    revealed = false;
  };
  const reveal = () => {
    if (revealed || !shown) return;
    revealed = true;
    run(SHOW_PAGE);
    send({ type: "shown", id: shown });
  };
  const layout = () => {
    if (!view || !alive()) return;
    const on = Boolean(shown && drawn && bounds && bounds.width > 0 && bounds.height > 0);
    // a page fading out stays where it is until it has gone
    if (!on) { if (!leaving) detach(); return; }
    if (leaving) { clearTimeout(leaving); leaving = null; }
    if (!placed) { win.contentView.addChildView(view); placed = true; }
    view.setBounds(bounds);
    reveal();
  };
  const fadeOut = () => {
    if (!placed || !revealed || leaving) { if (!leaving) detach(); return; }
    revealed = false;
    run(HIDE_PAGE);
    leaving = setTimeout(() => { leaving = null; if (!shown || !drawn) detach(); else layout(); }, PAGE_FADE_OUT_MS + 20);
  };
  const stopProbe = () => { if (probe) { clearInterval(probe); probe = null; } };
  /** Waits for the page to draw the artifact, then lays it over the app's placeholder. */
  const watchDrawn = () => {
    stopProbe();
    const load = loads, started = Date.now();
    let asking = false;
    probe = setInterval(() => {
      const page = contents();
      if (!page || load !== loads) { stopProbe(); return; }
      if (asking) return;
      const waited = Date.now() - started;
      const onApp = Boolean(base && artifactOf(page.getURL(), base));
      asking = true;
      const check = onApp ? Promise.resolve(page.executeJavaScript(DRAWN_CHECK, true)) : Promise.resolve(waited >= SIGN_IN_SETTLE_MS);
      void check.then((done) => {
        asking = false;
        if (load !== loads || (!done && waited < DRAWN_MAX_MS)) return;
        stopProbe();
        drawn = true;
        layout();
      }).catch(() => { asking = false; });
    }, PROBE_MS);
  };
  /** Another document is coming: the page goes at once, and shows again once that one has drawn. */
  const newDocument = () => {
    loads += 1;
    drawn = false;
    stopProbe();
    detach();
  };

  const ensureView = () => {
    if (view) return view;
    const partition = session.fromPartition(artifactsPartition(account));
    partition.setPermissionRequestHandler((_contents, permission, callback) => callback(GRANTED.has(permission)));
    partition.setPermissionCheckHandler((_contents, permission) => GRANTED.has(permission));
    view = createView({ webPreferences: { session: partition, contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInSubFrames: false, webSecurity: true, webviewTag: false, navigateOnDragDrop: false, spellcheck: false } });
    view.setBackgroundColor?.("#00000000");
    view.setBorderRadius?.(PANEL_RADIUS);
    const page = view.webContents;
    page.setWebRTCIPHandlingPolicy(ARTIFACTS_WEBRTC_POLICY);
    page.setUserAgent(`${page.getUserAgent()} ${PANEL_UA_TOKEN}`);
    page.setWindowOpenHandler(({ url }) => {
      try { if (new URL(url).protocol === "https:") void Promise.resolve(shell.openExternal(url)).catch(() => {}); } catch {}
      return { action: "deny" };
    });
    const askOf = (url) => (origins && base ? panelAsk(url, base) : null);
    const refusedTop = (url) => Boolean(askOf(url)) || !origins || !artifactsNavigationAllowed(url, origins);
    const guardTop = (event, url) => {
      const ask = askOf(url);
      if (ask) { event.preventDefault(); answer(ask); return; }
      if (refusedTop(url)) event.preventDefault();
    };
    page.on("will-navigate", guardTop);
    page.on("will-redirect", (event, url, _inPlace, isMainFrame) => { if (isMainFrame !== false) guardTop(event, url); else event.preventDefault(); });
    page.on("will-frame-navigate", (details) => {
      if (origins && artifactsFrameNavigationAllowed(details, origins, page.mainFrame)) return;
      details.preventDefault();
      let frame = null;
      try { frame = details.frame; } catch {}
      tellFrameLeft(page, frame);
    });
    page.on("will-attach-webview", (event) => event.preventDefault());
    page.on("did-start-navigation", (details, ...rest) => {
      // electron passes (details) or (event, url, isInPlace, isMainFrame); Electron 43 sends this before will-navigate,
      // so a navigation the guard is about to refuse starts here too and must not take the drawn page away
      const mainFrame = typeof details?.isMainFrame === "boolean" ? details.isMainFrame : rest[2];
      const inPlace = typeof details?.isSameDocument === "boolean" ? details.isSameDocument : rest[1];
      const url = typeof details?.url === "string" ? details.url : rest[0];
      if (mainFrame && !inPlace && !refusedTop(String(url ?? ""))) newDocument();
    });
    // a navigation stopped before it landed (a refused redirect) ends with no new load: the page that stayed shows again
    page.on("did-stop-loading", () => { if (shown && !drawn && !failed && !probe) watchDrawn(); });
    page.on("dom-ready", () => { void Promise.resolve(page.insertCSS?.(REVEAL_CSS)).catch(() => {}); });
    page.on("did-fail-load", (_event, code, _description, _url, mainFrame, frameProcessId, frameRoutingId) => {
      if (!mainFrame) {
        if (code !== ABORTED) { let frame = null; try { frame = frameFromId(frameProcessId, frameRoutingId); } catch {} tellFrameLeft(page, frame); }
        return;
      }
      if (code === ABORTED || !shown) return;
      failed = true;
      send({ type: "failed", id: shown });
    });
    page.on("did-finish-load", () => {
      if (!failed) watchDrawn();
      // a failed load ends on the browser's error page, which is no artifacts app at all
      if (failed || !shown || !base || !artifactOf(page.getURL(), base)) return;
      // an artifacts app from before the panel draws no close button of its own: the page then draws one
      void Promise.resolve(page.executeJavaScript?.("document.documentElement.dataset.duskPanel === '1'", true))
        .then((drawn) => { if (drawn === false && shown) send({ type: "legacy", id: shown }); }).catch(() => {});
    });
    page.on("did-navigate", (_event, url) => {
      const id = base ? artifactOf(url, base) : null;
      if (!id) return;
      signedIn = true;
      // the sign-in handoff carries its own fragment, so the version and theme follow once the artifact is up; asked for
      // another artifact while it ran, the latest ask wins
      if (!pending) return;
      const want = pending;
      pending = null;
      if (want.id !== id || want.hash) void page.loadURL(`${base}/a/${want.id}${want.hash}`).catch(() => {});
    });
    // the artifacts app keeps the version on screen in its address: the chat's cards follow it
    page.on("did-navigate-in-page", (_event, url, isMainFrame) => {
      if (isMainFrame === false || !base || !shown) return;
      const id = artifactOf(url, base);
      const v = Number(new URLSearchParams(url.split("#")[1] ?? "").get("v"));
      if (id && id === shown && Number.isInteger(v) && v > 0) send({ type: "version", id, v });
    });
    page.on("render-process-gone", () => { log("artifacts panel: its page went away"); stopProbe(); detach(); view = null; drawn = false; signedIn = false; if (shown) send({ type: "closed", id: shown }); shown = null; });
    return view;
  };

  function answer(ask) {
    const id = shown;
    if (ask.verb === "close") { panel.hide(); send({ type: "closed", id }); return; }
    if (ask.verb === "window") { panel.hide(); send({ type: "window", id }); return; }
    if (ask.verb === "browser") { if (id) send({ type: "browser", id }); return; }
    send({ type: "fix", id, text: ask.text, ...(ask.v ? { v: ask.v } : {}) });
  }

  const panel = {
    /** The app's window; the panel lives and dies with it. */
    attach(next) {
      win = next;
      placed = false;
      // another place's page, or this one reloaded: it says again what it shows
      win.webContents.on("did-navigate", () => { if (shown) { panel.hide(); } });
      win.once("closed", () => {
        stopProbe();
        if (leaving) { clearTimeout(leaving); leaving = null; }
        if (view && !view.webContents.isDestroyed()) view.webContents.close?.({ waitForBeforeUnload: false });
        view = null; win = null; placed = false; shown = null; pending = null; drawn = false; revealed = false;
      });
    },
    /** Whether a plain load of an artifact's page is signed in, so no handoff is needed for this service. */
    signedInTo: (artifactsUrl) => signedIn && base === artifactsUrl,
    /**
     * Shows one artifact. `url` is the handoff link or the artifact's own page; `hash` picks the version and theme.
     * `force`: load it again even when the address is the same (Try again after a failed load).
     * @param {{ id: string, url: string, hash?: string, force?: boolean, artifactsUrl: string, usercontentOrigin: string, accountUrl?: string }} input
     */
    show(input) {
      if (!alive()) throw new Error("artifacts panel: no window");
      const nextOrigins = artifactsOrigins(input);
      const nextBase = new URL(input.artifactsUrl).origin;
      if (base && base !== nextBase) signedIn = false;
      origins = nextOrigins; base = nextBase;
      const target = input.url.startsWith(`${base}/a/`) ? `${base}/a/${input.id}${input.hash ?? ""}` : input.url;
      if (!artifactsNavigationAllowed(target, origins)) throw new Error("artifacts panel: that address is not on the artifacts host");
      const handoff = !target.startsWith(`${base}/a/`);
      const page = ensureView().webContents;
      // a second open while the first sign-in is still under way: its link differs only after the "#", which would not
      // load anything; the sign-in already going on carries this artifact instead
      if (handoff && pending && !input.force && !failed) {
        pending = { id: input.id, hash: input.hash ?? "" };
        shown = input.id;
        layout();
        page.focus();
        return;
      }
      pending = handoff ? { id: input.id, hash: input.hash ?? "" } : null;
      shown = input.id;
      const current = page.getURL();
      if (current !== target || input.force || failed) {
        // only the version or theme after the "#" changed: the drawn page stays and follows it
        if (current.split("#")[0] !== target.split("#")[0] || input.force || failed) newDocument();
        failed = false;
        void page.loadURL(target).catch((error) => log(`artifacts panel: ${error?.message ?? error}`));
      }
      layout();
      page.focus();
    },
    /** Where the page leaves room for the panel, in the window's content coordinates; null while it leaves none. */
    place(rect) {
      // the page measures in its own CSS pixels; the window places views in DIPs, which differ once the page is zoomed
      const zoom = alive() && !win.webContents.isDestroyed() ? Number(win.webContents.getZoomFactor?.()) || 1 : 1;
      bounds = rect && typeof rect === "object" ? { x: ROUND(rect.x * zoom), y: ROUND(rect.y * zoom), width: ROUND(rect.width * zoom), height: ROUND(rect.height * zoom) } : null;
      layout();
    },
    hide() {
      shown = null; pending = null;
      fadeOut();
      if (alive() && !win.webContents.isDestroyed()) win.webContents.focus();
    },
    focus() { if (shown) contents()?.focus(); },
    /**
     * The dusk account changed or signed out: the page and its session go, and the account before it is forgotten, so
     * the next open signs in as the account now on this computer.
     */
    async accountChanged(accountId) {
      const next = accountId ?? null;
      if (!legacyCleared) { legacyCleared = true; void clearArtifactsSession(session.fromPartition(ARTIFACTS_PARTITION)); }
      if (next === account) return false;
      const before = account;
      account = next;
      const id = shown;
      detach();
      if (view && !view.webContents.isDestroyed()) view.webContents.close?.({ waitForBeforeUnload: false });
      stopProbe();
      view = null; shown = null; pending = null; signedIn = false; base = null; origins = null; drawn = false;
      if (id) send({ type: "closed", id, reason: "account" });
      if (before) await clearArtifactsSession(session.fromPartition(artifactsPartition(before)));
      return true;
    },
    partition: () => artifactsPartition(account),
    shown: () => shown,
  };
  return panel;
}
