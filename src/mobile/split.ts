import { useEffect, useSyncExternalStore } from "react";

/** The narrowest screen that shows the chat list beside the open chat: iPhone Duo's inner screen and wider. */
export const SPLIT_MIN_WIDTH = 700;

const query = () => window.matchMedia?.(`(min-width: ${SPLIT_MIN_WIDTH}px)`);

function read(): boolean {
  if (typeof window === "undefined") return false;
  return document.documentElement.dataset.foldable !== undefined && query()?.matches === true;
}

function subscribe(change: () => void): () => void {
  const media = query();
  media?.addEventListener("change", change);
  // the app marks a phone that folds once its hinge reports, which can land after the first frame
  const marks = new MutationObserver(change);
  marks.observe(document.documentElement, { attributes: true, attributeFilter: ["data-foldable"] });
  return () => { media?.removeEventListener("change", change); marks.disconnect(); };
}

/** True while the list and the open chat show side by side. Phones and iPads never split. */
export function useSplitView(): boolean {
  const split = useSyncExternalStore(subscribe, read, () => false);
  useEffect(() => {
    const html = document.documentElement;
    if (split) html.dataset.split = "";
    else delete html.dataset.split;
    return () => { delete html.dataset.split; };
  }, [split]);
  return split;
}
