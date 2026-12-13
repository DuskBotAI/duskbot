const FLUSH_TIMEOUT_MS = 1500;

/**
 * Once `needed()` says so at will-quit, ends the process without Node's environment teardown. node-datachannel 0.33
 * releases its thread-safe callbacks from finalizers that Node runs in FreeEnvironment, where they deadlock on a mutex or
 * crash (https://github.com/murat-dogan/node-datachannel/issues/366). Electron maps process.exit to app.exit, which still
 * frees the environment; process.reallyExit takes Node's own exit path instead (Electron 43). That path also skips
 * Chromium's shutdown, which would have written every session's cookies and DOM storage, so they are flushed first.
 */
export function exitWithoutNodeTeardown({ app, needed, proc = process, flushTimeoutMs = FLUSH_TIMEOUT_MS, log = () => {} }) {
  const sessions = new Set();
  app.on("session-created", (one) => sessions.add(one));
  let exiting = false;
  app.on("will-quit", (event) => {
    // a second quit while the flush runs must not fall through to electron's shutdown, which frees the environment
    if (exiting) { event.preventDefault(); return; }
    if (!needed()) return;
    exiting = true;
    event.preventDefault();
    const flushed = Promise.allSettled([...sessions].map(async (one) => {
      one.flushStorageData();
      await one.cookies.flushStore();
    }));
    const timeout = new Promise((resolve) => setTimeout(resolve, flushTimeoutMs).unref?.());
    void Promise.race([flushed, timeout]).then((results) => {
      if (!results) log("quit: session storage did not flush in time");
      else for (const result of results) if (result.status === "rejected") log(`quit: session storage flush failed (${result.reason?.message ?? result.reason})`);
      const code = Number.isInteger(proc.exitCode) ? proc.exitCode : 0;
      try { proc.emit("exit", code); } finally { proc.reallyExit(code); }
    });
  });
}
