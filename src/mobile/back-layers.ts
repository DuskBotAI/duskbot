import type { BackGestureEvent } from "./platform";

type BackGesture = (event: BackGestureEvent) => boolean;
type Layer = { close: () => void; depth: number; gesture?: BackGesture };

const LAYERS: Layer[] = [];
const watchers = new Set<() => void>();
function changed() { for (const watcher of watchers) watcher(); }

/** An open sheet, or a full screen layer that is not one (the picture viewer), closes on Android's back. Of two pushed
 * pages that open together the one pushed deeper is asked first. `gesture` draws the back gesture on the layer; it
 * returns true for a commit it plays itself. */
export function closesOnBack(close: () => void, { depth = 0, gesture }: { depth?: number; gesture?: BackGesture } = {}): () => void {
  const layer: Layer = { close, depth, gesture };
  let at = LAYERS.length;
  if (depth) while (at > 0 && LAYERS[at - 1].depth > depth) at -= 1;
  LAYERS.splice(at, 0, layer);
  changed();
  return () => { const index = LAYERS.indexOf(layer); if (index >= 0) { LAYERS.splice(index, 1); changed(); } };
}

/** For useSyncExternalStore: how many sheets and layers that close on back are open. */
export function subscribeBackLayers(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => { watchers.delete(watcher); };
}
export function backLayerCount(): number {
  return LAYERS.length;
}

/** Closes the top sheet, for Android's back and Escape. False when none is open. */
export function closeTopSheet(): boolean {
  const layer = LAYERS.at(-1);
  if (!layer) return false;
  layer.close();
  return true;
}

let held: BackGesture | null = null;
/** Android's back gesture over the open layers: the top one when it starts keeps it to its end. */
export function layerBackGesture(event: BackGestureEvent): boolean {
  if (event.phase === "start") {
    const top = LAYERS.at(-1)?.gesture;
    held = top?.(event) ? top : null;
    return held !== null;
  }
  const taken = held?.(event) ?? false;
  if (event.phase === "cancel" || event.phase === "commit") held = null;
  return taken;
}
