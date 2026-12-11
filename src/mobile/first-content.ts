/** Whether the page shows what a person came for, or a wait that has become visible: no mascot loader in it, or one
 * that has already faded in (a short wait never shows its mascot; a long one shows it as before). */
export function contentShown(root: ParentNode): boolean {
  const loaders = [...root.querySelectorAll<HTMLElement>("[data-mascot-loader]")];
  return loaders.length === 0 || loaders.some((loader) => loader.style.opacity !== "0");
}

let coming = false;
const waiting = new Set<() => void>();

/** The next frame draws content (the saved list or chat is in hand): the launch screen can start leaving now, so its
 * fade runs while that frame is drawn instead of after it. */
export function contentComing(): void {
  coming = true;
  for (const ready of waiting) ready();
}

/** Calls `done` once, after the first painted frame where {@link contentShown} holds, or as soon as
 * {@link contentComing} says that frame is next: the launch screen stays over the blank frames of the account and
 * connection checks instead of handing over to them. */
export function whenContentShown(done: () => void, root: ParentNode = document, frame: (callback: () => void) => number = requestAnimationFrame): () => void {
  let stopped = false;
  const finish = () => {
    if (stopped) return;
    stopped = true;
    waiting.delete(finish);
    frame(done);
  };
  const tick = () => {
    if (stopped) return;
    if (coming || contentShown(root)) finish();
    else frame(tick);
  };
  waiting.add(finish);
  frame(tick);
  return () => { stopped = true; waiting.delete(finish); };
}
