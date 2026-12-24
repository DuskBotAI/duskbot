const listeners = new Set<() => void>();

/** Requests to the place now take another route: the phone installed a new transport. */
export function noteRouteChanged(): void {
  for (const listener of listeners) listener();
}

export function onRouteChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Runs `read`; when the route changes before it settles, that read is stopped and sent again at once on the new route,
 * instead of waiting out its timeout on a route nobody uses any more. */
export async function readOnCurrentRoute<T>(read: (signal: AbortSignal) => Promise<T>, signal: AbortSignal): Promise<T> {
  for (;;) {
    const moved = new AbortController();
    const stop = onRouteChanged(() => moved.abort());
    try {
      const result = await read(AbortSignal.any([signal, moved.signal]));
      if (!moved.signal.aborted || signal.aborted) return result;
    } finally { stop(); }
  }
}
