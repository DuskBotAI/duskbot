import { useEffect, useRef, type ReactNode } from "react";
import { motion, useMotionValue, type AnimationPlaybackControls } from "motion/react";
import { botAccentScope } from "@/lib/bot-accent";
import type { ContextAction } from "./ContextMenu";
import { useDrag } from "./gesture";
import { haptic } from "./haptics";
import { rubberband, settleTo } from "./motion";
import { BACK_EDGE } from "./swipe-reply";

/** The pull that arms an action, px. */
export const SWIPE_ARM = 72;
/** Pulled back this far from its furthest, the finger has changed its mind. */
const CHANGED_MIND = 12;

export interface RowSwipes { right?: ContextAction; left?: ContextAction }

/** What a swipe on a chat does: right marks it read or unread, left pins it. */
export function rowSwipes(actions: readonly ContextAction[]): RowSwipes {
  return { right: actions.find(({ key }) => key === "read" || key === "unread"), left: actions.find(({ key }) => key === "pin") };
}

/** 1:1 with the finger until the action arms, then resisting; a side with no action only gives a little. */
export function swipeRowOffset(dx: number, { right, left }: RowSwipes): number {
  const pull = Math.abs(dx);
  const toward = Math.sign(dx);
  if (!(dx > 0 ? right : left)) return toward * rubberband(pull, 24);
  return toward * (pull <= SWIPE_ARM ? pull : SWIPE_ARM + rubberband(pull - SWIPE_ARM, 100, 0.4));
}

/** What letting go does with the finger `dx` px along, `furthest` its longest pull that way. */
export function swipeRowAction(dx: number, furthest: number, swipes: RowSwipes): ContextAction | undefined {
  if (Math.abs(dx) < SWIPE_ARM || Math.abs(dx) < furthest - CHANGED_MIND) return undefined;
  return dx > 0 ? swipes.right : swipes.left;
}

export function HomeRowSwipe({ swipes, color, children }: { swipes: RowSwipes; color?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const run = useRef<AnimationPlaybackControls | null>(null);
  const pull = useRef<{ from: number; side: number; furthest: number; action?: ContextAction }>({ from: 0, side: 0, furthest: 0 });
  const settle = (velocity: number) => {
    run.current = settleTo(x, 0, velocity, () => { delete ref.current?.dataset.swipeSide; });
  };
  useEffect(() => () => run.current?.stop(), []);
  useDrag(ref, {
    axis: "x",
    enabled: Boolean(swipes.right || swipes.left),
    claim: (_, start) => start.x >= BACK_EDGE && start.x <= window.innerWidth - BACK_EDGE,
    onStart: () => { ref.current?.dispatchEvent(new Event("dusk-press-release", { bubbles: true })); run.current?.stop(); pull.current = { from: x.get(), side: 0, furthest: 0 }; },
    onMove: ({ dx }) => {
      const now = pull.current;
      const at = now.from + dx;
      const side = Math.sign(at);
      now.furthest = side === now.side ? Math.max(now.furthest, Math.abs(at)) : Math.abs(at);
      now.side = side;
      now.action = swipeRowAction(at, now.furthest, swipes);
      x.set(swipeRowOffset(at, swipes));
      const row = ref.current!;
      row.dataset.swipeSide = at > 0 ? "right" : "left";
      const armed = Boolean(now.action);
      if (armed === "swipeArmed" in row.dataset) return;
      if (armed) { row.dataset.swipeArmed = ""; haptic("swipeRow"); } else delete row.dataset.swipeArmed;
    },
    onEnd: ({ vx }) => {
      delete ref.current?.dataset.swipeArmed;
      settle(vx);
      pull.current.action?.onSelect();
    },
    onCancel: () => { delete ref.current?.dataset.swipeArmed; settle(0); },
  });
  return (
    <div ref={ref} {...botAccentScope(color)} data-home-swipe="" className="relative overflow-hidden">
      <span aria-hidden data-swipe-action="right">{swipes.right?.icon}</span>
      <span aria-hidden data-swipe-action="left">{swipes.left?.icon}</span>
      <motion.div style={{ x }} className="relative">{children}</motion.div>
    </div>
  );
}
