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

/** The native launch screen's own fade once it is told to go (the splash plugin's default fadeOutDuration). */
export const LAUNCH_FADE_MS = 200;
let launchGone = false;
const afterLaunch = new Set<() => void>();

/** The launch screen has finished leaving: native chrome drawn over the page (the home bar's glass) may show now. */
export function noteLaunchScreenGone(): void {
  if (launchGone) return;
  launchGone = true;
  for (const run of Array.from(afterLaunch)) run();
  afterLaunch.clear();
}

export function launchScreenGone(): boolean {
  return launchGone;
}

/** Runs `run` once the launch screen has gone (at once if it already has); returns the stop. */
export function whenLaunchScreenGone(run: () => void): () => void {
  if (launchGone) { run(); return () => {}; }
  afterLaunch.add(run);
  return () => { afterLaunch.delete(run); };
}

/** Tests only. */
export function resetLaunchScreen(): void {
  launchGone = false;
  afterLaunch.clear();
}
