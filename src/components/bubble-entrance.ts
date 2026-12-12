import { glideOffset, sendFlow, springTiming } from "@/hooks/use-arrival-flow";
import { PHONE_CHAT_MOTION, landingFade, landingTiming } from "@/lib/phone-chat-motion";
import { cssBezier, pacedSpring } from "@/lib/motion-speed";
import { phoneApp } from "@/lib/store-app";
import { keyboardRideLeft } from "@/lib/keyboard-ride";

/** On a computer the bubble fades in, grows from 0.9 and rises 16px from its bottom end corner, on the column's follow. */
export const SEND_ENTER_FROM = 0.9;
export const SEND_ENTER_RISE_PX = 16;
/** A reply grows out of its top corner, by the mascot, its words with it. */
const REPLY_SPRING = pacedSpring({ stiffness: 420, damping: 32 });
export const REPLY_GROW = springTiming(REPLY_SPRING.stiffness, REPLY_SPRING.damping);
export const REPLY_GROW_FROM = 0.94;

const STALE_MS = 2_000;
let launch: { sendId: string; at: number } | null = null;

/** A send from this window's composer, noted as it goes, so only its own bubble plays the entrance. */
export function noteSendLaunch(sendId: string): void {
  launch = { sendId, at: Date.now() };
}

export function hasSendLaunch(sendId: string | undefined): boolean {
  return Boolean(sendId && launch?.sendId === sendId && Date.now() - launch.at < STALE_MS);
}

/** This send draws no bubble of its own entrance (it carries attachments). Always null, the entrance it has instead. */
export function dropSendLaunch(sendId: string | undefined): null {
  if (hasSendLaunch(sendId)) launch = null;
  return null;
}

const canAnimate = (el: Element) => typeof (el as HTMLElement).animate === "function";

/** Right to left by the element's own `dir`, read without computing its style: a computed style here restyled the whole
 * transcript for every bubble that arrived. */
function rightToLeft(el: Element): boolean {
  try { return el.matches(":dir(rtl)"); } catch { return el.closest("[dir]")?.getAttribute("dir") === "rtl"; }
}

/** The person's own bubble arrives where it rests; under reduced motion it only fades in. */
export function enterFromComposer(bubble: HTMLElement, sendId: string | undefined, reduced: boolean): void {
  if (!hasSendLaunch(sendId) || !canAnimate(bubble)) return;
  launch = null;
  if (phoneApp()) landInPlace(bubble, reduced);
  else riseFromComposer(bubble, reduced);
}

function riseFromComposer(bubble: HTMLElement, reduced: boolean): void {
  bubble.style.transformOrigin = rightToLeft(bubble) ? "0% 100%" : "100% 100%";
  bubble.animate(reduced
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ opacity: 0, transform: `translateY(${SEND_ENTER_RISE_PX}px) scale(${SEND_ENTER_FROM})` }, { opacity: 1, transform: "translateY(0px) scale(1)" }], sendFlow());
}

/** How far below its place the bubble starts: from under the composer's top edge, so it rises out from behind the glass,
 * never further than the landing's own rise. The list gliding up by `carried` already brings it that far. */
export function landingRise(restTop: number, composerTop: number | undefined, carried = 0): number {
  if (composerTop === undefined) return 0;
  return Math.max(0, Math.min(PHONE_CHAT_MOTION.landing.rise, composerTop - restTop) - Math.max(0, carried));
}

/** The phone's send: the bubble is drawn in its place and comes to rest there from under the composer, its fill fading
 * in as it rises. Nothing of the field moves. Measured once the commit's layout effects are done, so the list's own
 * glide with the send has begun and the bubble rises only by what that glide does not carry. */
function landInPlace(bubble: HTMLElement, reduced: boolean): void {
  const fade = landingFade();
  if (reduced) { bubble.animate([{ opacity: 0 }, { opacity: 1 }], fade); return; }
  bubble.animate([{ opacity: 0 }, { opacity: 1 }], fade);
  queueMicrotask(() => {
    if (!bubble.isConnected) return;
    const column = bubble.closest<HTMLElement>("[role=log]");
    const carried = column ? glideOffset(column) : 0;
    const composer = bubble.ownerDocument.querySelector<HTMLElement>("[data-tour=composer]")?.getBoundingClientRect();
    const rise = landingRise(bubble.getBoundingClientRect().top - carried, composer && composer.height > 0 ? composer.top : undefined, carried);
    const wait = keyboardRideLeft();
    if (rise >= 0.5) bubble.animate([{ transform: `translateY(${rise}px)` }, { transform: "translateY(0px)" }], { ...landingTiming(), ...(wait > 0 ? { delay: wait, fill: "backwards" as const } : {}) });
  });
}

/** The reply grows out of its top start corner, the mascot's side, so its top edge moves only with the conversation;
 * its words come with it, so no frame shows an empty bubble where the working line just was. Under reduced motion it
 * only fades. On the phone a reply that lands whole fades in where it rests, as each streamed word does. */
export function growFromMascot(bubble: HTMLElement, reduced: boolean): void {
  if (!canAnimate(bubble)) return;
  if (phoneApp()) {
    const { ms, curve } = PHONE_CHAT_MOTION.words;
    bubble.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: cssBezier(curve) });
    return;
  }
  bubble.style.transformOrigin = rightToLeft(bubble) ? "100% 0%" : "0% 0%";
  bubble.animate(reduced
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ opacity: 0, transform: `scale(${REPLY_GROW_FROM})` }, { opacity: 1, transform: "scale(1)" }], REPLY_GROW);
}
