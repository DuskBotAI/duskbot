// Opening an artifact from its chat card on the desktop: signed in through the account's web handoff, inside the
// artifacts window (its own partition, WebRTC held to proxied UDP). Without a signed-in artifacts service to name the
// hosts, or when the window can't open, the handoff goes to the system browser as before.
import { panelHash } from "./artifacts-panel.mjs";
import { createArtifactsWindow } from "./artifacts-window.mjs";
import { artifactsEnabled } from "./included-artifacts.mjs";

const ARTIFACT_ID = /^a[a-z0-9]{21}$/;
const SHELL_TIMEOUT_MS = 8_000;

/** The user-content origin the artifacts shell names in `<meta name="dusk-usercontent" content="<mode> <origin>">`. */
export function usercontentFromShell(html) {
  const tag = /<meta\s+name="dusk-usercontent"\s+content="([^"]*)"/i.exec(String(html ?? ""))?.[1]?.trim().split(/\s+/) ?? [];
  const value = tag.length === 2 && (tag[0] === "opaque" || tag[0] === "site") ? tag[1] : null;
  try {
    const url = value ? new URL(value) : null;
    return url && (url.protocol === "https:" || url.protocol === "http:") ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * @param {{ electron: { BrowserWindow: any, session: any, shell: { openExternal(url: string): unknown } },
 *   account: () => { webHandoff(input: object): Promise<any>, accountOrigin(): string },
 *   artifactsUrl: () => string | null, fetch?: typeof fetch, log?: (line: string) => void, createWindow?: typeof createArtifactsWindow,
 *   enabled?: boolean, panel?: { show(input: object): void, signedInTo(base: string): boolean, partition?(): string } | null }} options
 * `panel`: the artifact docked beside the chat, asked for with `{ panel: { version?, theme? } }`.
 */
export function createArtifactsOpener({ electron, account, artifactsUrl, fetch: http = fetch, log = () => {}, createWindow = createArtifactsWindow, enabled = artifactsEnabled(), panel = null }) {
  /** @type {Map<string, string>} */
  const usercontent = new Map();
  /** Windows opened for the account now signed in, by artifact; they close when it changes. */
  const windows = new Map();
  const hostsOf = async (base) => {
    if (usercontent.has(base)) return usercontent.get(base);
    const response = await http(`${base}/`, { redirect: "error", signal: AbortSignal.timeout(SHELL_TIMEOUT_MS), headers: { accept: "text/html" } });
    const origin = response.ok ? usercontentFromShell(await response.text()) : null;
    if (origin) usercontent.set(base, origin);
    return origin;
  };
  async function openArtifact(artifactId, options = {}) {
    if (!enabled) throw new Error("Unknown account page.");
    if (!ARTIFACT_ID.test(artifactId)) throw new Error("Invalid artifact.");
    const client = account();
    const base = artifactsUrl();
    let hosts = null;
    if (base) {
      try { hosts = await hostsOf(base); } catch (error) { log(`Artifacts window: reading the artifacts hosts failed: ${error?.message ?? error}`); }
    }
    if (!base || !hosts) return client.webHandoff({ page: "artifacts", artifactId });
    const already = options.panel ? null : windows.get(artifactId);
    if (already && !already.isDestroyed?.()) { if (already.isMinimized?.()) already.restore?.(); already.focus?.(); return { opened: true }; }
    if (options.panel && panel) {
      const hash = panelHash(options.panel);
      const shell = { id: artifactId, hash, ...(options.panel.force ? { force: true } : {}), artifactsUrl: base, usercontentOrigin: hosts, accountUrl: client.accountOrigin() };
      try {
        if (panel.signedInTo(base)) { panel.show({ ...shell, url: `${base}/a/${artifactId}` }); return { opened: true, panel: true }; }
        let handoff = null;
        await client.webHandoff({ page: "artifacts", artifactId, open: (url) => { handoff = url; } });
        panel.show({ ...shell, url: handoff ?? `${base}/a/${artifactId}` });
        return { opened: true, panel: true };
      } catch (error) {
        log(`Artifacts panel: ${error?.message ?? error}`);
      }
    }
    // the window shares the panel's partition: once that is signed in to this service, no handoff (and no question) is needed
    const signedIn = Boolean(panel?.partition && panel.signedInTo(base));
    let link = null;
    const result = signedIn ? { opened: true } : await client.webHandoff({ page: "artifacts", artifactId, open: (url) => { link = url; } });
    const url = link ?? `${base}/a/${artifactId}`;
    try {
      const win = createWindow({ electron, url, artifactsUrl: base, usercontentOrigin: hosts, accountUrl: client.accountOrigin(), ...(panel?.partition ? { partition: panel.partition() } : {}) });
      if (win) { windows.set(artifactId, win); win.once?.("closed", () => { if (windows.get(artifactId) === win) windows.delete(artifactId); }); }
    } catch (error) {
      log(`Artifacts window: ${error?.message ?? error}`);
      await electron.shell.openExternal(url);
    }
    return result?.signedOut ? { opened: true } : { ...result, opened: true };
  };
  /** The artifact's full page in the person's own browser, signed in through the account's handoff. */
  openArtifact.inBrowser = async (artifactId) => {
    if (!enabled || !ARTIFACT_ID.test(String(artifactId))) return { opened: false };
    try { return await account().webHandoff({ page: "artifacts", artifactId: String(artifactId) }); } catch (error) { log(`Artifacts: opening in the browser: ${error?.message ?? error}`); return { opened: false }; }
  };
  /** The account changed: its windows close, so none keeps showing what the last account could see. */
  openArtifact.closeWindows = () => {
    for (const win of windows.values()) { try { if (!win.isDestroyed?.()) win.close?.(); } catch {} }
    windows.clear();
  };
  return openArtifact;
}
