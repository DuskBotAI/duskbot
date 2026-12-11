import { SEND_FLOW, glideOffset } from "@/hooks/use-arrival-flow";
import { sendFlyer, type FlightTarget } from "@/lib/composer-words";

type Rect = FlightTarget["bubble"];

const GAP_KEY = "dusk.sendRestGapBelow";
const OWN_BUBBLE = "[role=log] [data-own-row] > [data-chat-bubble].chat-bubble-user";

let restGap: number | null = null;

function storedGap(): number | null {
  if (restGap !== null) return restGap;
  try {
    const stored = Number(globalThis.localStorage?.getItem(GAP_KEY));
    return Number.isFinite(stored) && stored > 0 ? stored : null;
  } catch {
    return null;
  }
}

/** The composer's bottom edge: it grows upward as the field takes lines and gives them back on a send, so its top is no
 * measure of where the list will end. */
const composerBottom = (): number | null => {
  const box = globalThis.document?.querySelector<HTMLElement>("[data-tour=composer]")?.getBoundingClientRect();
  return box && box.height > 0 ? box.bottom : null;
};

/** How far above the composer's bottom a sent bubble came to rest, so the next one can be planned before the page draws
 * it. */
export function noteRestingBubble(bubble: Rect): void {
  const bottom = composerBottom();
  if (bottom === null) return;
  const gap = bottom - (bubble.y + bubble.h);
  if (!(gap > 0) || gap > 600 || gap === restGap) return;
  restGap = gap;
  try { globalThis.localStorage?.setItem(GAP_KEY, String(Math.round(gap * 10) / 10)); } catch { /* private mode */ }
}

/** How far the list holding `log` still has to scroll to show its end. */
export function distanceToEnd(log: HTMLElement): number {
  let scroller: HTMLElement | null = log;
  while (scroller && scroller.scrollHeight <= scroller.clientHeight + 1) scroller = scroller.parentElement;
  return scroller ? Math.max(0, scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight) : 0;
}

/** The gap the list leaves above the composer's bottom when it rests at its end: the last row's bottom, once the list is
 * scrolled all the way down. */
function gapFromList(bubble: HTMLElement, bottom: number): number | null {
  const log = bubble.closest<HTMLElement>("[role=log]");
  if (!log || distanceToEnd(log) > 2) return null;
  const last = log.lastElementChild?.getBoundingClientRect();
  const gap = last ? bottom - (last.bottom - glideOffset(log)) : NaN;
  return gap > 0 && gap < 600 ? gap : null;
}

/** A hidden box inside the chat, where the phone's own bubble styles apply, kept for the chat's life so measuring never
 * adds or removes anything the chat's observers watch. */
function probeHost(bubble: HTMLElement): HTMLElement | null {
  const chat = bubble.closest<HTMLElement>("[data-mobile-chat]") ?? bubble.closest<HTMLElement>("[role=log]")?.parentElement;
  if (!chat) return null;
  let host = chat.querySelector<HTMLElement>(":scope > [data-flight-probe]");
  if (!host) {
    host = chat.ownerDocument.createElement("div");
    host.dataset.flightProbe = "";
    host.setAttribute("aria-hidden", "true");
    host.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;contain:layout style";
    chat.append(host);
  }
  return host;
}

/** Child indexes from `root` down to `el`. */
function pathTo(root: Element, el: Element): number[] {
  const path: number[] = [];
  for (let at: Element | null = el; at && at !== root; at = at.parentElement) {
    if (!at.parentElement) return [];
    path.unshift([...at.parentElement.children].indexOf(at));
  }
  return path;
}

/** Where the person's bubble for `text` would rest if it were sent now, and how it would look: measured on a copy of
 * their last bubble, laid out away from the page. Null when the chat has none to copy. */
export function planFlight(text: string, duration: number, reduced: boolean): FlightTarget | null {
  const doc = globalThis.document;
  const bubbles = doc?.querySelectorAll<HTMLElement>(OWN_BUBBLE);
  const last = bubbles?.[bubbles.length - 1];
  const row = last?.parentElement;
  const bottom = composerBottom();
  if (!doc || !last || !row || bottom === null || !text.trim()) return null;
  const gap = storedGap() ?? gapFromList(last, bottom);
  if (gap === null) return null;
  const host = probeHost(last);
  if (!host) return null;
  // the whole message row, its other parts included: the phone lays the bubble out against them
  const frame = last.closest<HTMLElement>("[data-message-row]") ?? row;
  host.style.width = `${frame.getBoundingClientRect().width}px`;
  const probeRow = frame.cloneNode(true) as HTMLElement;
  const probe = pathTo(frame, last).reduce<Element | undefined>((at, index) => at?.children[index], probeRow) as HTMLElement | undefined;
  if (!probe) return null;
  probe.removeAttribute("data-sending");
  probe.style.opacity = "";
  probe.style.transform = "";
  const words = probe.querySelector<HTMLElement>(".chat-text");
  if (words) {
    for (const extra of Array.from(probe.children)) if (!extra.contains(words)) extra.remove();
    words.textContent = text;
  } else probe.textContent = text;
  host.replaceChildren(probeRow);
  const box = probe.getBoundingClientRect();
  const probeStyle = getComputedStyle(probe);
  const n = (name: string) => parseFloat(probeStyle.getPropertyValue(name)) || 0;
  const right = last.getBoundingClientRect().right;
  const bubble = { x: right - box.width, y: bottom - gap - box.height, w: box.width, h: box.height };
  const target: FlightTarget = {
    bubble,
    text: { x: bubble.x + n("padding-left"), y: bubble.y + n("padding-top"), w: box.width - n("padding-left") - n("padding-right"), h: box.height - n("padding-top") - n("padding-bottom") },
    radii: ["border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius"].map(n),
    ground: probeStyle.backgroundColor, ink: probeStyle.color,
    fontSize: parseFloat(probeStyle.fontSize) || 17, lineHeight: parseFloat(probeStyle.lineHeight) || 24,
    duration, reduced,
  };
  host.replaceChildren();
  return box.width > 0 && box.height > 0 ? target : null;
}

let planFrame = 0;

/** Hands the native composer a fresh plan for its words, once a frame at most while they change. */
export function planSendFlight(text: string): void {
  const flyer = sendFlyer();
  if (!flyer || typeof requestAnimationFrame !== "function") return;
  cancelAnimationFrame(planFrame);
  planFrame = requestAnimationFrame(() => {
    const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    flyer.plan(reduced ? null : planFlight(text, SEND_FLOW.duration, false));
  });
}
