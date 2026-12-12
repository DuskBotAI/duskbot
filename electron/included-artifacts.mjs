// Artifacts access on the desktop: while this computer is signed in, its sign-in's own short-lived artifacts token is
// fetched from the account service and handed to the local server over the private parent port
// (server/artifacts/access.ts), then fetched again before it ends. Kept in memory only; a sign-out clears it.

/** Artifacts are on unless DUSK_ARTIFACTS is "0"; the local server reads the same switch from the environment it inherits. */
export const artifactsEnabled = (env = process.env) => env.DUSK_ARTIFACTS !== "0";

const signedInDevice = (state) => state?.status === "connected" && typeof state.deviceId === "string" ? state.deviceId : null;
// REFUSED_RECHECK_MS: while the account service has artifacts off, how often it is asked again, so turning them on
// reaches a running app. FORCE_GAP_MS: the server's own asks (a missing token, Try again) reach the account service at
// most this often.
const RENEW_BEFORE_MS = 10 * 60_000, RETRY_MS = 60_000, MIN_WAIT_MS = 30_000, REFUSED_RECHECK_MS = 5 * 60_000, FORCE_GAP_MS = 10_000;

/**
 * @param {{ fetchAccess: () => Promise<{ url: string; token: string; expiresAt: number } | null>,
 *   send: (access: { url: string; token: string } | null, note?: { offered: false }) => void,
 *   failed?: () => void,
 *   now?: () => number, setTimer?: (fn: () => void, ms: number) => unknown, clearTimer?: (timer: unknown) => void }} options
 */
export function createIncludedArtifactsSync({ fetchAccess, send, failed = () => {}, now = Date.now, setTimer = (fn, ms) => setTimeout(fn, ms).unref?.(), clearTimer = (timer) => clearTimeout(/** @type {any} */ (timer)) }) {
  /** @type {{ deviceId: string; access: { url: string; token: string; expiresAt: number } } | null} */
  let held = null;
  let refusedFor = null, latest = null, timer = null, dueAt = null, inflight = null, askedAt = -Infinity;
  const stop = () => { if (timer) { clearTimer(timer); timer = null; } dueAt = null; };
  const schedule = (ms) => {
    stop();
    const wait = Math.max(MIN_WAIT_MS, ms);
    dueAt = now() + wait;
    timer = setTimer(() => { timer = null; dueAt = null; void refresh(); }, wait);
  };

  async function refresh() {
    const deviceId = signedInDevice(latest);
    if (!deviceId) return;
    if (inflight) return inflight;
    inflight = (async () => {
      askedAt = now();
      try {
        const access = await fetchAccess();
        // the sign-in changed while asking: this answer is for one that is gone
        if (signedInDevice(latest) !== deviceId) return "gone";
        if (!access) { held = null; refusedFor = deviceId; send(null, { offered: false }); schedule(REFUSED_RECHECK_MS); return "refused"; }
        held = { deviceId, access }; refusedFor = null;
        send({ url: access.url, token: access.token });
        schedule(access.expiresAt - RENEW_BEFORE_MS - now());
        return "sent";
      } catch {
        // offline or the account service is down: try again shortly, keeping a token that is still good
        if (held && held.deviceId !== deviceId) { held = null; send(null); }
        schedule(RETRY_MS);
        return "failed";
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  }

  // never null while signed in and not refused: that would read as signed out. What can't be fetched now is answered
  // as failed at once, so the server says "unavailable" instead of waiting out its timeout.
  async function requested() {
    const deviceId = signedInDevice(latest);
    if (!deviceId) { send(null); return; }
    let outcome = null;
    if (inflight) outcome = await inflight;
    else if (now() - askedAt >= FORCE_GAP_MS) { stop(); outcome = await refresh(); }
    if (outcome === "sent" || outcome === "refused") return;
    if (signedInDevice(latest) !== deviceId) { failed(); return; }
    // asked a moment ago, or the fetch failed: say again what this sign-in last heard
    if (held?.deviceId === deviceId && held.access.expiresAt > now()) send({ url: held.access.url, token: held.access.token });
    else if (refusedFor === deviceId) send(null, { offered: false });
    else failed();
  }

  return {
    async onState(state) {
      latest = state;
      const deviceId = signedInDevice(state);
      if (!deviceId) {
        stop();
        if (held || refusedFor) { held = null; refusedFor = null; send(null); }
        return;
      }
      if (held?.deviceId === deviceId || refusedFor === deviceId) return;
      await refresh();
    },
    /** The local server (re)started and holds nothing yet: it gets what this sign-in last heard, token or refusal. */
    serverStarted() {
      const deviceId = signedInDevice(latest);
      if (!deviceId) return;
      if (held?.deviceId === deviceId && held.access.expiresAt > now()) send({ url: held.access.url, token: held.access.token });
      else if (refusedFor === deviceId) send(null, { offered: false });
    },
    /** The local server asks for a token now (`duskbot:artifacts-refresh`): it has none, or one that ran out, or the
     * person pressed Try again. Always answered, so the server never waits out its timeout. True when it was one. */
    receive(message) {
      if (message?.type !== "duskbot:artifacts-refresh") return false;
      void requested();
      return true;
    },
    /** The computer woke: a renewal that came due while it slept runs now instead of whenever the timer gets to it. */
    resumed() {
      if (dueAt !== null && now() >= dueAt) { stop(); void refresh(); }
    },
    close: stop,
    /** The artifacts service the held token is for, or null. */
    url: () => held?.access.url ?? null,
  };
}

/**
 * @param {{ account: () => { artifactsAccess(): Promise<{ url: string; token: string; expiresAt: number } | null> } | null,
 *   server: () => { postMessage(message: unknown): void } | null, log: (line: string) => void, enabled?: boolean }} options
 */
export function createDesktopIncludedArtifacts({ account, server, log, enabled = artifactsEnabled() }) {
  if (!enabled) return { onState: async () => {}, serverStarted: () => {}, receive: () => false, resumed: () => {}, close: () => {}, url: () => null };
  return createIncludedArtifactsSync({
    fetchAccess: () => account()?.artifactsAccess() ?? Promise.resolve(null),
    send: (access, note) => {
      const proc = server();
      if (!proc) return;
      try { proc.postMessage({ type: "duskbot:included-artifacts", access, ...(note?.offered === false ? { offered: false } : {}) }); }
      catch (error) { log(`Artifacts access sync failed: ${error?.message ?? error}`); }
    },
    failed: () => {
      try { server()?.postMessage({ type: "duskbot:artifacts-refresh-failed" }); }
      catch (error) { log(`Artifacts access sync failed: ${error?.message ?? error}`); }
    },
  });
}
