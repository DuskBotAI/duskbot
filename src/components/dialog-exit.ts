import { useLayoutEffect, useRef } from "react";
import { cssCurve, desktopMotion } from "@/lib/desktop-motion";
import { motionReduced, playGhostExit } from "@/lib/ghost-exit";
import { pacedMs } from "@/lib/motion-speed";

/** How long after a handoff is marked a dialog's unmount counts as part of it: the click and its commit run in one task. */
const HANDOFF_MS = 500;
let handoffAt = 0;

/** The dialog closing now hands its dim over to the one opening in the same commit, so it leaves with no copy. */
export function markDialogHandoff(): void {
  handoffAt = Date.now();
}

/** A dialog that unmounts at once leaves as the desktop pick's dialogs do, on a copy: spread the ref on its scrim, `box`
 * selects the dialog inside it. */
export function useDialogExit<T extends HTMLElement>(box: string) {
  const scrim = useRef<T>(null);
  useLayoutEffect(() => {
    const el = scrim.current;
    return () => {
      const motion = desktopMotion();
      if (motion.pick === "a" || !el || motionReduced()) return;
      // handing over in place (Connect apps to Templates and back): the next dialog keeps the dim up, and a copy fading
      // over it would stack a second dim and a second window
      if (Date.now() - handoffAt < HANDOFF_MS) return;
      const { leave } = motion.dialog;
      playGhostExit(el, document.body, (ghost) => {
        const timing = { duration: pacedMs(leave.ms), easing: cssCurve(null), fill: "forwards" as const };
        const dialog = ghost.querySelector(box);
        return [
          ghost.animate([{ opacity: 1 }, { opacity: 0 }], timing),
          dialog?.animate([{ transform: "none" }, { transform: `translateY(${leave.y}px) scale(${leave.scale})` }], timing),
        ].filter((run): run is Animation => Boolean(run));
      });
    };
  }, [box]);
  return scrim;
}
