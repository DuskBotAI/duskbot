import { SEND_FLOW, springTiming } from "@/hooks/use-arrival-flow";
import { pacedSpring } from "@/lib/motion-speed";
import { phoneApp } from "@/lib/store-app";
import { holdUpdatesFor } from "@/state/send-hold";

/** The person's bubble rises from below, out of the composer, into its place: its own move and the column's follow run on
 * one timing (SEND_FLOW) from the same frame, so bubble and list travel as one. */
export const SEND_ENTER = SEND_FLOW;
/** A reply grows out of its top corner, by the mascot, its words with it. */
const REPLY_SPRING = pacedSpring({ stiffness: 420, damping: 32 });
export const REPLY_GROW = springTiming(REPLY_SPRING.stiffness, REPLY_SPRING.damping);
export const REPLY_GROW_FROM = 0.94;

const STALE_MS = 2_000;
/** Updates arriving while a phone send moves wait this much past its glide: one frame for the commit that starts it. */
const HOLD_PAST_MS = 32;
let launch: { sendId: string; at: number; composerBottom: number | null } | null = null;

/** The composer's bottom edge on screen, read as the send goes, before anything in the page has changed. */
function composerBottom(): number | null {
  const composer = globalThis.document?.querySelector<HTMLElement>("[data-tour=composer]");
  const box = composer?.getBoundingClientRect();
  return box && box.height > 0 ? box.bottom : null;
}

/** A send from this window's composer, noted as it goes, so only its own bubble plays the entrance. */
export function noteSendLaunch(sendId: string): void {
  launch = { sendId, at: Date.now(), composerBottom: composerBottom() };
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (phoneApp() && !reduced) holdUpdatesFor(SEND_ENTER.duration + HOLD_PAST_MS);
}

export function hasSendLaunch(sendId: string | undefined): boolean {
  return Boolean(sendId && launch?.sendId === sendId && Date.now() - launch.at < STALE_MS);
}

const canAnimate = (el: Element) => typeof (el as HTMLElement).animate === "function";

/** Right to left by the element's own `dir`, read without computing its style: a computed style here restyled the whole
 * transcript for every bubble that arrived. */
function rightToLeft(el: Element): boolean {
  try { return el.matches(":dir(rtl)"); } catch { return el.closest("[dir]")?.getAttribute("dir") === "rtl"; }
}

/** The person's bubble rises out of the composer into its place; under reduced motion it is simply there. Transform alone,
 * so it runs on the compositor: its text is never faded, so nothing blinks between the field and the bubble. */
export function enterFromComposer(bubble: HTMLElement, sendId: string | undefined, reduced: boolean): void {
  if (!hasSendLaunch(sendId) || !canAnimate(bubble)) return;
  const start = launch?.composerBottom ?? null;
  launch = null;
  if (reduced || start === null) return;
  riseFromBelow(bubble, start);
}

/** It starts wholly under the composer, so the words leave the field before the bubble shows (the phone's native field
 * empties a few frames after the page sends). Measured once the commit's layout effects are done, so the column's glide
 * has begun: both run on SEND_ENTER from the same frame, so the column's share of the move cancels out and only what is
 * still missing for the bubble to start there is its own. */
function riseFromBelow(bubble: HTMLElement, start: number): void {
  queueMicrotask(() => {
    if (!bubble.isConnected) return;
    const below = start - bubble.getBoundingClientRect().top;
    if (below < 0.5) return;
    bubble.animate([{ transform: `translateY(${below}px)` }, { transform: "translateY(0px)" }], SEND_ENTER);
  });
}

/** The reply grows out of its top start corner, the mascot's side, so its top edge moves only with the conversation;
 * its words come with it, so no frame shows an empty bubble where the working line just was. Under reduced motion it
 * only fades. */
export function growFromMascot(bubble: HTMLElement, reduced: boolean): void {
  if (!canAnimate(bubble)) return;
  const rtl = rightToLeft(bubble);
  bubble.style.transformOrigin = rtl ? "100% 0%" : "0% 0%";
  bubble.animate(reduced
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ opacity: 0, transform: `scale(${REPLY_GROW_FROM})` }, { opacity: 1, transform: "scale(1)" }], REPLY_GROW);
}
