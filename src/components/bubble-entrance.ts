import { SEND_FLOW, springTiming } from "@/hooks/use-arrival-flow";
import { pacedSpring } from "@/lib/motion-speed";
import { phoneApp } from "@/lib/store-app";
import { holdUpdatesFor } from "@/state/send-hold";

/** How the person's own bubble arrives, all on the column's send glide (SEND_FLOW), so bubble and list land together:
 * "grow" scales it up out of its bottom end corner (the picked look); "travel" carries it from where the words sat in
 * the composer's field to its place; "rise" gives it no entrance of its own, so the column carries it up. */
export type SendEntrance = "grow" | "travel" | "rise";
export const SEND_ENTRANCE: SendEntrance = "grow";

/** The person's bubble comes out of the composer: it fades in, grows from 0.9 and rises 16px from its bottom end corner,
 * on the same 200ms ease-out as the column's follow, so the two land together. */
export const SEND_ENTER = SEND_FLOW;
export const SEND_ENTER_FROM = 0.9;
export const SEND_ENTER_RISE_PX = 16;
/** A reply grows out of its top corner, by the mascot, its words with it. */
const REPLY_SPRING = pacedSpring({ stiffness: 420, damping: 32 });
export const REPLY_GROW = springTiming(REPLY_SPRING.stiffness, REPLY_SPRING.damping);
export const REPLY_GROW_FROM = 0.94;

const STALE_MS = 2_000;
/** Updates arriving while a phone send moves wait this much past its glide: one frame for the commit that starts it. */
const HOLD_PAST_MS = 32;
type Words = { start: number; end: number; bottom: number };
let launch: { sendId: string; at: number; words: Words | null } | null = null;

/** Where the typed words sat: the composer field's text box, read before the send clears it. */
function composerWords(): Words | null {
  const active = globalThis.document?.activeElement;
  const field = active instanceof HTMLTextAreaElement ? active : globalThis.document?.querySelector<HTMLTextAreaElement>("[data-tour=composer] textarea");
  if (!field) return null;
  const box = field.getBoundingClientRect();
  const style = getComputedStyle(field);
  return { start: box.left + parseFloat(style.paddingLeft || "0"), end: box.right - parseFloat(style.paddingRight || "0"), bottom: box.bottom - parseFloat(style.paddingBottom || "0") };
}

/** A send from this window's composer, noted as it goes, so only its own bubble plays the entrance. */
export function noteSendLaunch(sendId: string, entrance: SendEntrance = SEND_ENTRANCE): void {
  launch = { sendId, at: Date.now(), words: entrance === "travel" ? composerWords() : null };
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (phoneApp() && !reduced) holdUpdatesFor(SEND_ENTER.duration + HOLD_PAST_MS);
}

/** Whether the person's bubble plays an entrance of its own, rather than riding the column up. */
export const sendPlaysOwnEntrance = (entrance: SendEntrance = SEND_ENTRANCE): boolean => entrance !== "rise";

export function hasSendLaunch(sendId: string | undefined): boolean {
  return Boolean(sendId && launch?.sendId === sendId && Date.now() - launch.at < STALE_MS);
}

const canAnimate = (el: Element) => typeof (el as HTMLElement).animate === "function";

/** Right to left by the element's own `dir`, read without computing its style: a computed style here restyled the whole
 * transcript for every bubble that arrived. */
function rightToLeft(el: Element): boolean {
  try { return el.matches(":dir(rtl)"); } catch { return el.closest("[dir]")?.getAttribute("dir") === "rtl"; }
}

/** The person's bubble comes out of the composer as SEND_ENTRANCE says; under reduced motion it only fades. Transform
 * and opacity alone, so it runs on the compositor and the layer it needs lives only as long. */
export function enterFromComposer(bubble: HTMLElement, sendId: string | undefined, reduced: boolean, entrance: SendEntrance = SEND_ENTRANCE): void {
  if (!hasSendLaunch(sendId) || !canAnimate(bubble)) return;
  const words = launch?.words ?? null;
  launch = null;
  if (reduced) { bubble.animate([{ opacity: 0 }, { opacity: 1 }], SEND_ENTER); return; }
  if (entrance === "travel" && words) { travelFromWords(bubble, words); return; }
  const rtl = rightToLeft(bubble);
  bubble.style.transformOrigin = rtl ? "0% 100%" : "100% 100%";
  bubble.animate([{ opacity: 0, transform: `translateY(${SEND_ENTER_RISE_PX}px) scale(${SEND_ENTER_FROM})` }, { opacity: 1, transform: "translateY(0px) scale(1)" }], SEND_ENTER);
}

/** The bubble starts with its words where they sat in the field and travels to its place. Measured once the commit's
 * layout effects are done, so the column's glide has begun: both run on SEND_ENTER from the same frame, so the column's
 * share of the move cancels out and the bubble's own offset is all that is left to undo. */
function travelFromWords(bubble: HTMLElement, words: Words): void {
  queueMicrotask(() => {
    if (!bubble.isConnected) return;
    const box = bubble.getBoundingClientRect();
    const style = getComputedStyle(bubble);
    const dx = rightToLeft(bubble)
      ? words.end - (box.right - parseFloat(style.paddingRight || "0"))
      : words.start - (box.left + parseFloat(style.paddingLeft || "0"));
    const dy = words.bottom - (box.bottom - parseFloat(style.paddingBottom || "0"));
    bubble.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0px, 0px)" }], SEND_ENTER);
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
