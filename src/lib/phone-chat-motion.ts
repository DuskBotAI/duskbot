import { cssBezier } from "./motion-speed";

type Bezier = readonly [number, number, number, number];

/** How the phone's chat waits, receives and jumps to the latest: one set of values, measured frame by frame (60 fps,
 * points) on the reference recording the owner chose. Durations in ms. */
export const PHONE_CHAT_MOTION = {
  /** the working line's mark grows in from nothing with its fade: cubic-bezier fit 0.004 rms */
  waiting: { inMs: 326, curve: [0.35, 0.27, 0.58, 1] as Bezier },
  /** each word of a reply fades in where it rests, opacity only: cubic-bezier fit 0.003 opacity rms */
  words: { ms: 415, curve: [0.33, 0.98, 0.76, 0.97] as Bezier },
  /** the jump to the latest: grows in from 0.7 and 4pt below, and goes back that way, on the curve its pill already had */
  jump: { inMs: 120, outMs: 220, scale: 0.7, drop: 4, curve: [0.2, 0, 0, 1] as Bezier },
} as const;

/** The stylesheet's share of these values, as custom properties on the phone's root. */
export function phoneChatMotionVars(): Record<string, string> {
  const { waiting, jump } = PHONE_CHAT_MOTION;
  return {
    "--phone-waiting-in": `${waiting.inMs}ms`,
    "--phone-waiting-ease": cssBezier(waiting.curve),
    "--phone-jump-in": `${jump.inMs}ms`,
    "--phone-jump-out": `${jump.outMs}ms`,
    "--phone-jump-scale": String(jump.scale),
    "--phone-jump-drop": `${jump.drop}px`,
    "--phone-jump-ease": cssBezier(jump.curve),
  };
}

export function applyPhoneChatMotion(root: HTMLElement): void {
  for (const [name, value] of Object.entries(phoneChatMotionVars())) root.style.setProperty(name, value);
}
