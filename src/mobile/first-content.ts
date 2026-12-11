/** Whether the page shows what a person came for, or a wait that has become visible: no mascot loader in it, or one
 * that has already faded in (a short wait never shows its mascot; a long one shows it as before). */
export function contentShown(root: ParentNode): boolean {
  const loaders = [...root.querySelectorAll<HTMLElement>("[data-mascot-loader]")];
  return loaders.length === 0 || loaders.some((loader) => loader.style.opacity !== "0");
}

/** Calls `done` once, after the first painted frame where {@link contentShown} holds: the launch screen stays over the
 * blank frames of the account and connection checks instead of handing over to them. */
export function whenContentShown(done: () => void, root: ParentNode = document, frame: (callback: () => void) => number = requestAnimationFrame): () => void {
  let stopped = false;
  const tick = () => {
    if (stopped) return;
    if (!contentShown(root)) { frame(tick); return; }
    stopped = true;
    frame(done);
  };
  frame(tick);
  return () => { stopped = true; };
}
