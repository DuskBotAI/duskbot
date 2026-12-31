import type { MotionValue } from "motion/react";
import { androidBack, androidPage, prefersReducedMotion } from "./motion";

const SCRUB_MS = 1000;
const still = (element: HTMLElement) => element.animate([{ transform: "none" }, { transform: "none" }], { duration: SCRUB_MS, fill: "both" });

function scrub(element: HTMLElement, frames: Keyframe[]): { animation: Animation; move: (progress: number) => void } {
  const animation = element.animate(frames, { duration: SCRUB_MS, easing: androidBack.css, fill: "both" });
  animation.pause();
  const move = (progress: number) => { animation.currentTime = Math.max(0, Math.min(1, progress)) * SCRUB_MS; };
  move(0);
  return { animation, move };
}

export interface BackPreview {
  move: (progress: number) => void;
  /** The gesture let go short of going back: the page returns to full size. */
  cancel: (onDone: () => void) => void;
  /** The page leaves from where the finger left it. */
  commit: (onDone: () => void) => void;
  /** Interrupted: hands where the page is drawn to `x` and `opacity`. */
  stop: () => number;
}

/** Android's predictive back on a full page: it shrinks under the finger over the page it goes back to, which stands in
 * its place behind. */
export function previewBack({ page, base, dim }: { page: HTMLElement; base: HTMLElement | null; dim: HTMLElement | null }, x: MotionValue<number>, opacity: MotionValue<number>, edge: "left" | "right" = "left"): BackPreview {
  const shift = Math.max(0, page.clientWidth / 20 - androidBack.gap) * (edge === "right" ? -1 : 1);
  const clipPath = `inset(0 round ${androidBack.corner}px)`;
  const small = `translateX(${shift}px) scale(${androidBack.scale})`;
  const held = scrub(page, [{ transform: "translateX(0px) scale(1)", clipPath }, { transform: small, clipPath }]);
  const runs = [held.animation];
  if (base) runs.push(still(base));
  let over = false;
  const release = () => { for (const run of runs) run.cancel(); };
  const settle = (transform: string, ms: number, onDone: () => void) => {
    const run = page.animate([{ transform: getComputedStyle(page).transform, clipPath }, { transform, clipPath }], { duration: ms, easing: androidPage.css, fill: "both" });
    runs.push(run);
    run.onfinish = () => { if (!over) { over = true; onDone(); } };
  };
  return {
    move: held.move,
    cancel: (onDone) => settle("translateX(0px) scale(1)", androidBack.returnMs, () => { release(); onDone(); }),
    commit: (onDone) => {
      const { ms, fade } = androidPage.close;
      runs.push(page.animate([{ opacity: 1 }, { opacity: 0 }], { ...fade, easing: "linear", fill: "both" }));
      if (dim) runs.push(dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: "linear", fill: "both" }));
      settle(prefersReducedMotion() ? getComputedStyle(page).transform : `translateX(${androidPage.shift}px) scale(${androidBack.scale})`, ms, () => {
        onDone();
        // the page's own values reach the DOM on the next frame: until then these keep it drawn as it ended
        requestAnimationFrame(() => requestAnimationFrame(release));
      });
    },
    stop: () => {
      if (over) return 0;
      over = true;
      const drawn = getComputedStyle(page);
      const at = Math.max(0, new DOMMatrixReadOnly(drawn.transform).m41);
      const shown = Number(drawn.opacity);
      page.style.transform = `translateX(${at}px)`;
      page.style.opacity = String(shown);
      release();
      x.set(at);
      opacity.set(shown);
      return 0;
    },
  };
}

/** The same on a bottom sheet, which shrinks toward the foot of the screen; whether it then closes is its owner's. */
export function previewSheetBack(sheet: HTMLElement): { move: (progress: number) => void; settle: () => void } {
  sheet.style.transformOrigin = "50% 100%";
  const held = scrub(sheet, [{ scale: "1" }, { scale: String(1 - androidBack.sheetInset / Math.max(1, sheet.clientWidth)) }]);
  return {
    move: held.move,
    settle: () => {
      const run = sheet.animate([{ scale: getComputedStyle(sheet).scale }, { scale: "1" }], { duration: androidBack.returnMs, easing: androidPage.css });
      held.animation.cancel();
      run.onfinish = () => { sheet.style.transformOrigin = ""; };
    },
  };
}
