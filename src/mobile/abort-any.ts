/** `AbortSignal.any` shipped in Chromium 116; older and vendor-locked Android web views (HuaweiWebView) lack it. */
export function anySignal(signals: Iterable<AbortSignal>): AbortSignal {
  const list = [...signals];
  const controller = new AbortController();
  const aborted = list.find((signal) => signal.aborted);
  if (aborted) { controller.abort(aborted.reason); return controller.signal; }
  const listeners = list.map((signal) => {
    const listener = () => {
      listeners.forEach((remove) => remove());
      controller.abort(signal.reason);
    };
    signal.addEventListener("abort", listener, { once: true });
    return () => signal.removeEventListener("abort", listener);
  });
  return controller.signal;
}

export function installAbortSignalAny(target: typeof AbortSignal | undefined = globalThis.AbortSignal): void {
  if (target && typeof target.any !== "function") Object.defineProperty(target, "any", { value: anySignal, writable: true, configurable: true });
}

installAbortSignalAny();
