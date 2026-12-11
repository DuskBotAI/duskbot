import { SEND_FLOW, glideOffset } from "@/hooks/use-arrival-flow";
import { sendFlyer, type FlightTarget } from "@/lib/composer-words";

type Rect = FlightTarget["bubble"];

const GAP_KEY = "dusk.sendRestGap";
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

const composerTop = (): number | null => {
  const box = globalThis.document?.querySelector<HTMLElement>("[data-tour=composer]")?.getBoundingClientRect();
  return box && box.height > 0 ? box.top : null;
};

/** How far above the composer a sent bubble came to rest, so the next one can be planned before the page draws it. */
export function noteRestingBubble(bubble: Rect): void {
  const top = composerTop();
  if (top === null) return;
  const gap = top - (bubble.y + bubble.h);
  if (!(gap > 0) || gap > 400 || gap === restGap) return;
  restGap = gap;
  try { globalThis.localStorage?.setItem(GAP_KEY, String(Math.round(gap * 10) / 10)); } catch { /* private mode */ }
}

/** The gap the list leaves above the composer when it rests at its end: the last row's bottom, once the list is
 * scrolled all the way down. */
function gapFromList(bubble: HTMLElement, top: number): number | null {
  const log = bubble.closest<HTMLElement>("[role=log]");
  let scroller: HTMLElement | null = log;
  while (scroller && scroller.scrollHeight <= scroller.clientHeight + 1) scroller = scroller.parentElement;
  if (!log || !scroller || scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight > 2) return null;
  const last = log.lastElementChild?.getBoundingClientRect();
  const gap = last ? top - (last.bottom - glideOffset(log)) : NaN;
  return gap > 0 && gap < 400 ? gap : null;
}

/** Where the person's bubble for `text` would rest if it were sent now, and how it would look: measured on a copy of
 * their last bubble, laid out away from the page. Null when the chat has none to copy. */
export function planFlight(text: string, duration: number, reduced: boolean): FlightTarget | null {
  const doc = globalThis.document;
  const bubbles = doc?.querySelectorAll<HTMLElement>(OWN_BUBBLE);
  const last = bubbles?.[bubbles.length - 1];
  const row = last?.parentElement;
  const top = composerTop();
  if (!doc || !last || !row || top === null || !text.trim()) return null;
  const gap = storedGap() ?? gapFromList(last, top);
  if (gap === null) return null;
  const style = getComputedStyle(last);
  const host = doc.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;contain:layout style;width:${row.getBoundingClientRect().width}px`;
  for (const name of ["--chat-bubble-max", "--chat-bubble-pct"]) host.style.setProperty(name, style.getPropertyValue(name));
  const probeRow = row.cloneNode(false) as HTMLElement;
  const probe = last.cloneNode(false) as HTMLElement;
  probe.removeAttribute("data-sending");
  probe.style.opacity = "";
  probe.style.transform = "";
  probe.style.fontFamily = style.fontFamily;
  probe.style.fontSize = style.fontSize;
  probe.style.lineHeight = style.lineHeight;
  probe.textContent = text;
  probeRow.append(probe);
  host.append(probeRow);
  doc.body.append(host);
  const box = probe.getBoundingClientRect();
  const probeStyle = getComputedStyle(probe);
  const n = (name: string) => parseFloat(probeStyle.getPropertyValue(name)) || 0;
  const right = last.getBoundingClientRect().right;
  const bubble = { x: right - box.width, y: top - gap - box.height, w: box.width, h: box.height };
  const target: FlightTarget = {
    bubble,
    text: { x: bubble.x + n("padding-left"), y: bubble.y + n("padding-top"), w: box.width - n("padding-left") - n("padding-right"), h: box.height - n("padding-top") - n("padding-bottom") },
    radii: ["border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius"].map(n),
    ground: probeStyle.backgroundColor, ink: probeStyle.color,
    fontSize: parseFloat(probeStyle.fontSize) || 17, lineHeight: parseFloat(probeStyle.lineHeight) || 24,
    duration, reduced,
  };
  host.remove();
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
