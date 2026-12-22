const STALE_KEY = "dusk-stale-chunk-reload";
// chrome "Failed to fetch dynamically imported module", firefox "error loading dynamically imported module", safari
// "Importing a module script failed.", vite's preload "Unable to preload CSS for …"
const STALE_CHUNK = /dynamically imported module|Importing a module script failed|Unable to preload CSS/i;

/** a tab opened before a deploy asks for chunks the new build no longer has: load the new build once, at most every
 * 30 s so a chunk that is really missing still shows its error instead of reloading forever. every later failure in
 * the page that asked for the reload waits for it too. */
export function reloadForStaleChunk(error: unknown, storage: Pick<Storage, "getItem" | "setItem"> = sessionStorage, reload = () => location.reload(), now = Date.now(),
  pageLoad = performance.timeOrigin) {
  const message = String((error as Error | null)?.message ?? "");
  if (!STALE_CHUNK.test(message)) return false;
  try {
    const [at, by] = (storage.getItem(STALE_KEY) ?? "").split(" ");
    if (by === String(pageLoad)) return true;
    if (now - Number(at || 0) < 30_000) return false;
    storage.setItem(STALE_KEY, `${now} ${pageLoad}`);
  } catch { return false; }
  reload();
  return true;
}

/** a chunk no page waits on (the motion features, a prefetch) fails as an unhandled rejection: it reloads the same
 * way, and the reload is not reported as a page error. registered before the reporter so it can stop it. */
export function watchStaleChunks(target: Pick<Window, "addEventListener"> = window, recover: (error: unknown) => boolean = reloadForStaleChunk) {
  target.addEventListener("unhandledrejection", (event) => {
    if (!recover((event as PromiseRejectionEvent).reason)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  });
}
