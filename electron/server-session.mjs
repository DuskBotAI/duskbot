// How this app's Electron sessions and listeners meet the local dusk bot server. The server treats the app window
// as its owner only by a header the default session adds; no other session (desktop viewers, VM panes) may reach the
// server at all; and the server learns every port this app listens on, so its bots' browsers never reach them.
import { subscribe } from "node:diagnostics_channel";
import { isIP } from "node:net";

import authModule from "./desktop-server-auth.cjs";

const { DESKTOP_MUTATION_HEADER } = authModule;

function loopbackHost(hostname) {
  const bare = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (bare === "localhost" || bare.endsWith(".localhost") || bare === "0.0.0.0" || bare === "::") return true;
  if (isIP(bare) === 4) return bare.startsWith("127.");
  return isIP(bare) === 6 && (bare === "::1" || /^::ffff:7f[0-9a-f]{2}:/.test(bare));
}

/** Whether `url` names this machine's server port, in any spelling that reaches it. */
export function targetsServer(url, serverPort) {
  try {
    const target = new URL(url);
    if (!["http:", "https:", "ws:", "wss:"].includes(target.protocol) || !loopbackHost(target.hostname)) return false;
    const port = Number(target.port || (target.protocol === "https:" || target.protocol === "wss:" ? 443 : 80));
    return port === serverPort;
  } catch {
    return false;
  }
}

/**
 * `ownerToken()` is the desktop capability, or null while there is none to send. Chromium adds the header below
 * JavaScript, on http: and ws: alike, so a shell using curl cannot impersonate the person at the desktop.
 * `uiPort()` is the dev UI's port in development (Vite proxies /api to the server), else null.
 * A request to the server while there is no capability yet (the server is up but not yet confirmed as this app's own,
 * as on a first launch or a restart) waits up to `tokenWaitMs` for it: sent without it, the server takes the window for
 * an unpaired browser and the page stays on its pairing form.
 */
export function installServerSessions({ app, defaultSession, serverPort, ownerToken, uiPort = () => null, tokenWaitMs = 60_000, pollMs = 100 }) {
  defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    let local = false;
    try {
      const target = new URL(details.url);
      local = (target.protocol === "http:" || target.protocol === "ws:") &&
        target.hostname === "127.0.0.1" && [serverPort(), uiPort()].includes(Number(target.port || 80));
    } catch {}
    const send = (token) => callback({ requestHeaders: local && token !== null ? { ...details.requestHeaders, [DESKTOP_MUTATION_HEADER]: token } : details.requestHeaders });
    const token = ownerToken();
    if (!local || token !== null || tokenWaitMs <= 0) return send(token);
    const deadline = Date.now() + tokenWaitMs;
    const wait = () => {
      const now = ownerToken();
      if (now !== null || Date.now() >= deadline) return send(now);
      setTimeout(wait, pollMs);
    };
    setTimeout(wait, pollMs);
  });
  app.on("session-created", (created) => {
    if (created === defaultSession) return;
    created.webRequest.onBeforeRequest((details, callback) => callback({ cancel: targetsServer(details.url, serverPort()) }));
  });
}

/** The window's own server refused it: hand that server this launch's key again, so a key lost on the way stops
 * locking the person out of their own computer. Answers null when the window's page is not this computer's server. */
export function installOwnerResync({ ipcMain, localOnly, requireMainWindowSender, remote, ready, resync, log }) {
  ipcMain.handle("desktop:owner-resync", localOnly("desktop:owner-resync", (event) => {
    requireMainWindowSender(event);
    if (remote()) return null;
    const proc = ready();
    if (!proc) return false;
    resync(proc);
    log("desktop window was refused by its own server; sent the desktop key again");
    return true;
  }));
}

const ownPorts = new Set();
let reportTo = null;

function report() {
  try {
    reportTo?.postMessage({ type: "duskbot:own-listeners", ports: [...ownPorts] });
  } catch {}
}

subscribe("tracing:net.server.listen:asyncEnd", ({ server }) => {
  const address = server?.address();
  if (!address || typeof address !== "object" || ownPorts.has(address.port)) return;
  ownPorts.add(address.port);
  report();
});

/** Tells a server that has just become ready which ports this app listens on, and tells it again as more open. */
export function reportOwnListeners(proc, ports = []) {
  for (const port of ports) ownPorts.add(port);
  reportTo = proc;
  report();
}
