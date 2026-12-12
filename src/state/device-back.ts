/** Calls `again` whenever the device comes back online or back in front; returns the way to stop. A phone's timers sleep
 * in the background, so work waiting on a timer would otherwise wait out the rest of its backoff after the person returns. */
export function onDeviceBack(again: () => void): () => void {
  const back = () => { if (globalThis.document?.visibilityState !== "hidden") again(); };
  globalThis.window?.addEventListener("online", back);
  globalThis.document?.addEventListener("visibilitychange", back);
  return () => {
    globalThis.window?.removeEventListener("online", back);
    globalThis.document?.removeEventListener("visibilitychange", back);
  };
}
