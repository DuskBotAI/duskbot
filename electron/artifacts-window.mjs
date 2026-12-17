// The desktop window an artifact opens in: its own persistent session partition, so artifacts.dusk.bot's cookies stay
// out of the app's renderer, and navigation pinned to the artifacts and account origins.
//
// Security: Chromium in Electron 43 ignores the CSP `webrtc` directive, so this window also turns off non-proxied UDP
// for WebRTC. The policy is per WebContents and covers every frame in it, nested about:blank frames included, which no
// in-page measure can promise.

import { createHash } from "node:crypto";

import { tellFrameLeft } from "./artifacts-panel.mjs";

const ABORTED = -3;

/** The partition every artifacts window used before sessions were kept apart per account; cleared, never used again. */
export const ARTIFACTS_PARTITION = "persist:artifacts";

/**
 * One session per dusk account, so a second account on this computer never sees the first one's artifacts cookie; with
 * nobody signed in, a session that is not kept on disk.
 * @param {string | null | undefined} accountId
 */
/** Marks the artifacts window (not the docked panel) as opened by the app. */
export const WINDOW_UA_TOKEN = "DuskArtifactsWindow/1";

export function artifactsPartition(accountId) {
  return accountId ? `persist:artifacts-${createHash("sha256").update(String(accountId)).digest("hex").slice(0, 24)}` : "artifacts-signed-out";
}

/** Forgets everything an artifacts session holds: cookies, storage, cache and HTTP auth. */
export async function clearArtifactsSession(session) {
  await Promise.allSettled([session?.clearStorageData?.(), session?.clearCache?.(), session?.clearAuthCache?.()]);
}
export const ARTIFACTS_WEBRTC_POLICY = "disable_non_proxied_udp";
const GRANTED = new Set(["fullscreen", "clipboard-sanitized-write"]);

/** @param {unknown} value */
function originOf(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * @param {{ artifactsUrl: string, usercontentOrigin: string, accountUrl?: string }} input
 * @returns {{ top: Set<string>, usercontent: string }}
 */
export function artifactsOrigins(input) {
  const artifacts = originOf(input.artifactsUrl);
  const usercontent = originOf(input.usercontentOrigin);
  if (!artifacts || !usercontent || artifacts === usercontent) throw new Error("artifacts window: the artifacts and user-content origins must be two different web origins");
  const top = new Set([artifacts]);
  const account = originOf(input.accountUrl);
  if (account) top.add(account);
  return { top, usercontent };
}

/** The window itself may only show the artifacts app and the account service's sign-in. */
export function artifactsNavigationAllowed(url, origins) {
  const origin = originOf(url);
  return Boolean(origin && origins.top.has(origin));
}

export const SHIM_PATH = "/shim/v1";

/** The shim's own address: the user-content origin and exactly its path. */
function isShim(url, origins) {
  try {
    const parsed = new URL(url);
    return parsed.origin === origins.usercontent && parsed.pathname === SHIM_PATH && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

/**
 * A frame inside the window. Two loads are allowed and nothing else: the shim, in a frame whose parent is the window's
 * own page, and an artifact's `about:srcdoc`, in a frame whose parent is that shim. The decision reads the address and
 * the parent frame, never the frame's reported origin: Electron 43.8.7 reports a new subframe's origin as "null" before
 * its first load, which once cancelled every shim.
 * @param {{ isMainFrame?: boolean, url?: string, frame?: { parent?: any, top?: any } | null } | null | undefined} details
 * @param {{ top: Set<string>, usercontent: string }} origins
 * @param {unknown} mainFrame the window's own page (`webContents.mainFrame`)
 */
export function artifactsFrameNavigationAllowed(details, origins, mainFrame) {
  if (!details || details.isMainFrame) return true;
  const url = typeof details.url === "string" ? details.url : "";
  let parent, grandparent, parentUrl;
  try {
    parent = details.frame?.parent ?? null;
    grandparent = parent?.parent ?? null;
    parentUrl = typeof parent?.url === "string" ? parent.url : "";
  } catch {
    // Electron throws reading a frame whose render frame is gone; a frame nobody can read is not let through.
    return false;
  }
  if (!parent || !mainFrame) return false;
  if (parent === mainFrame) return isShim(url, origins);
  return grandparent === mainFrame && isShim(parentUrl, origins) && url === "about:srcdoc";
}

/**
 * @param {{
 *   electron: { BrowserWindow: any, session: { fromPartition(name: string): any }, shell: { openExternal(url: string): unknown }, webFrameMain?: { fromId(processId: number, routingId: number): any } },
 *   url: string, artifactsUrl: string, usercontentOrigin: string, accountUrl?: string, window?: Record<string, unknown>, partition?: string,
 * }} input
 */
export function createArtifactsWindow(input) {
  const origins = artifactsOrigins(input);
  if (!artifactsNavigationAllowed(input.url, origins)) throw new Error("artifacts window: that address is not on the artifacts host");
  const session = input.electron.session.fromPartition(input.partition ?? artifactsPartition(null));
  session.setPermissionRequestHandler((_contents, permission, callback) => callback(GRANTED.has(permission)));
  session.setPermissionCheckHandler((_contents, permission) => GRANTED.has(permission));

  const win = new input.electron.BrowserWindow({
    width: 1200,
    height: 820,
    ...input.window,
    webPreferences: {
      session,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: false,
      webSecurity: true,
      webviewTag: false,
      navigateOnDragDrop: false,
      spellcheck: false,
    },
  });
  const contents = win.webContents;
  contents.setWebRTCIPHandlingPolicy(ARTIFACTS_WEBRTC_POLICY);
  // the account site's handoff page reads this to skip "continue as" for the account the app just made the link for
  contents.setUserAgent?.(`${contents.getUserAgent?.() ?? ""} ${WINDOW_UA_TOKEN}`.trim());
  // the artifacts app asks before it opens a link, so a link it opens goes to the browser
  contents.setWindowOpenHandler(({ url }) => {
    if (originOf(url) && new URL(url).protocol === "https:") void Promise.resolve(input.electron.shell.openExternal(url)).catch(() => {});
    return { action: "deny" };
  });
  const guardTop = (event, url) => { if (!artifactsNavigationAllowed(url, origins)) event.preventDefault(); };
  contents.on("will-navigate", guardTop);
  // the shim answers directly: a frame redirected anywhere is refused
  contents.on("will-redirect", (event, url, _inPlace, isMainFrame) => { if (isMainFrame !== false) guardTop(event, url); else event.preventDefault(); });
  contents.on("will-frame-navigate", (details) => {
    if (artifactsFrameNavigationAllowed(details, origins, contents.mainFrame)) return;
    details.preventDefault();
    let frame = null;
    try { frame = details.frame; } catch {}
    tellFrameLeft(contents, frame);
  });
  contents.on("did-fail-load", (_event, code, _description, _url, isMainFrame, frameProcessId, frameRoutingId) => {
    if (isMainFrame || code === ABORTED) return;
    let frame = null;
    try { frame = input.electron.webFrameMain?.fromId(frameProcessId, frameRoutingId) ?? null; } catch {}
    tellFrameLeft(contents, frame);
  });
  contents.on("will-attach-webview", (event) => event.preventDefault());
  void win.loadURL(input.url);
  return win;
}
