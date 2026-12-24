// Security invariant: until the server is marked ready the own origin is null (another install may answer on the port).
// The preload picks a page's bridge once, at load, so a page at the own address that loads in that gap waits for the
// answer rather than being taken for another server's page until it reloads.
import localOriginModule from "./local-origin.cjs";

const { senderOrigin } = localOriginModule;

/** How long a page at this app's own address waits for the server to be marked ready; after it, the answer is null. */
export const OWN_ORIGIN_WAIT_MS = 10_000;

/**
 * `confirmed()`: this app's own origin once its server is ready, else null. `expected()`: the origin the own page lives at
 * (any port: the dev UI's, or the packaged app's picked one), known before the server is ready.
 */
export function createLocalOriginAnswer({ confirmed, expected, waitMs = OWN_ORIGIN_WAIT_MS, setTimer = setTimeout, clearTimer = clearTimeout }) {
  const waiting = new Set();
  const reply = (entry, value) => {
    if (!waiting.delete(entry)) return;
    clearTimer(entry.timer);
    try { entry.event.returnValue = value; } catch {}
  };
  return {
    /** The sync IPC handler: answers now, or holds a page at the own address until `settled()` or the wait ends. */
    answer(event) {
      const now = confirmed();
      if (now) { event.returnValue = now; return; }
      const origin = senderOrigin(event);
      if (!origin || origin !== expected()) { event.returnValue = null; return; }
      const entry = { event, timer: null };
      waiting.add(entry);
      entry.timer = setTimer(() => reply(entry, null), waitMs);
    },
    /** The server's readiness changed: held pages get the own origin once there is one (it may be at a new port). */
    settled() {
      const now = confirmed();
      if (!now) return;
      for (const entry of waiting) reply(entry, now);
    },
    waiting: () => waiting.size,
  };
}
