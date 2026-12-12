import { cssBezier, curveTiming, springTiming, type SpringTiming } from "./motion-speed";

type Bezier = readonly [number, number, number, number];

/** How the phone's chat sends, waits, streams and scrolls: one set of values, measured frame by frame (60 fps, points)
 * on the reference recording the owner chose. Durations in ms, springs at mass 1. */
export const PHONE_CHAT_MOTION = {
  /** the list rides up by what a send added: spring k 429.6 c 41.19, 0.16pt rms over 160pt */
  rows: { stiffness: 429.6, damping: 41.19 },
  /** the sent bubble arrives at speed and comes to rest on an exponential, tau 91ms (0.18pt rms over its last 80pt),
   * its fill fading in on an exponential too (tau 30ms, whole by 170ms); it rises from under the composer, at most
   * `rise` points */
  landing: { rise: 80, tauMs: 91, fadeTauMs: 30, fadeMs: 170 },
  /** the working line's mark grows in from nothing with its fade: cubic-bezier fit 0.004 rms */
  waiting: { inMs: 326, curve: [0.35, 0.27, 0.58, 1] as Bezier },
  /** each streamed word fades on its own, opacity only: cubic-bezier fit 0.003 opacity rms; a reply that lands whole
   * fades in on it */
  words: { ms: 415, curve: [0.33, 0.98, 0.76, 0.97] as Bezier },
  /** the jump to the latest: grows in from 0.7 and 4pt below, and goes back that way, on the curve its pill already had */
  jump: { inMs: 120, outMs: 220, scale: 0.7, drop: 4, curve: [0.2, 0, 0, 1] as Bezier },
} as const;

/** The list's glide with a send. */
export const PHONE_ROWS_FLOW: SpringTiming = springTiming(PHONE_CHAT_MOTION.rows.stiffness, PHONE_CHAT_MOTION.rows.damping);

/** The sent bubble's rise, as a duration and an easing: the exponential sampled until 0.1% of the rise is left. */
export function landingTiming(): SpringTiming {
  const tau = PHONE_CHAT_MOTION.landing.tauMs / 1000;
  return curveTiming((s) => 1 - Math.exp(-s / tau), tau * Math.log(1000));
}

/** The sent bubble's fill fading in. */
export function landingFade(): SpringTiming {
  const tau = PHONE_CHAT_MOTION.landing.fadeTauMs / 1000;
  return curveTiming((s) => 1 - Math.exp(-s / tau), PHONE_CHAT_MOTION.landing.fadeMs / 1000);
}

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
