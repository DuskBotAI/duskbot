import { SEND_FLIGHT_MS, SEND_MOTION, glideOffset } from "@/hooks/use-arrival-flow";
import { sendFlyer, type FlightTarget } from "@/lib/composer-words";

type Rect = FlightTarget["bubble"];

const GAP_KEY = "dusk.sendRestGapBelow";
const OWN_BUBBLE = "[role=log] [data-own-row] > [data-chat-bubble].chat-bubble-user";

/** The list ends at a different height over the composer with the keyboard up, so each keeps its own gap. */
const gapKey = (): string =>
  globalThis.document?.querySelector<HTMLElement>("[data-keyboard]")?.dataset.keyboard === "open" ? `${GAP_KEY}.keyboard` : GAP_KEY;

const restGaps = new Map<string, number>();

function storedGap(): number | null {
  const key = gapKey();
  const known = restGaps.get(key);
  if (known !== undefined) return known;
  try {
    const stored = Number(globalThis.localStorage?.getItem(key));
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
  const key = gapKey();
  if (!(gap > 0) || gap > 600 || gap === restGaps.get(key)) return;
  restGaps.set(key, gap);
  try { globalThis.localStorage?.setItem(key, String(Math.round(gap * 10) / 10)); } catch { /* private mode */ }
}

/** How far the list holding `log` still has to scroll to show its end. Its own scroller, never the wrapper that clips the
 * column while it glides: that one counts the glide's offset as overflow, and a long send read as a list scrolled up.
 * A list too short to scroll is at its end: what lies around it (the chat's own frame) is never its overflow. */
export function distanceToEnd(log: HTMLElement): number {
  const scroller = log.closest<HTMLElement>(".glass-scroller") ?? scrollContainer(log);
  return scroller ? Math.max(0, scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight) : 0;
}

/** The nearest box that scrolls its content, overflowing now or not. */
function scrollContainer(el: HTMLElement): HTMLElement | null {
  for (let node: HTMLElement | null = el; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if (overflow === "auto" || overflow === "scroll") return node;
  }
  return null;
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
    duration, spring: SEND_MOTION.rise, across: SEND_MOTION.across, reduced,
  };
  if (box.width > 0 && box.height > 0) noteShape(probe, probeStyle);
  host.replaceChildren();
  return box.width > 0 && box.height > 0 ? target : null;
}

/** What the last plan learned about the bubble's type, so the words' shape can be guessed with no layout: the font, its
 * letter spacing, and how wide a line runs before it wraps. */
type Shape = { font: string; spacing: number; maxText: number };
let shape: Shape | null = null;
let ruler: CanvasRenderingContext2D | null | undefined;
/** A one-line bubble is planned again once its words have grown or shrunk this much (px): a smaller miss is put right
 * by the page's own target as the words fly. */
const WIDTH_STEP = 24;
/** Words still changing within the same shape are planned once typing pauses this long (ms). */
const SETTLE_MS = 120;

/** Learned once per plan from the probe, in the plan's own layout: its font, and the widest line, found by letting the
 * probe take all the room its row allows. */
function noteShape(probe: HTMLElement, style: CSSStyleDeclaration): void {
  const pads = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
  let maxText = shape?.maxText ?? 0;
  if (!(maxText > 0)) {
    probe.style.width = "100%";
    maxText = probe.getBoundingClientRect().width - pads;
    probe.style.width = "";
  }
  shape = { font: style.font, spacing: parseFloat(style.letterSpacing) || 0, maxText };
}

/** The words' shape as the bubble would draw them, from text measures alone: how many lines, and for one line how wide
 * in WIDTH_STEP steps. Null before any plan has taught it the type. */
export function wordsShape(text: string): string | null {
  if (!shape || shape.maxText <= 0) return null;
  if (ruler === undefined) ruler = globalThis.document?.createElement("canvas").getContext("2d") ?? null;
  if (!ruler) return null;
  ruler.font = shape.font;
  const widths = text.split("\n").map((part) => ruler!.measureText(part).width + part.length * shape!.spacing);
  const lines = widths.reduce((sum, width) => sum + Math.max(1, Math.ceil(width / shape!.maxText)), 0);
  return lines > 1 ? `${lines}` : `1:${Math.round(widths[0]! / WIDTH_STEP)}`;
}

let latest = "";
let planned: { text: string; shape: string | null } | null = null;
let waiting: { at: ReturnType<typeof setTimeout>; soon: boolean } | null = null;

/** Runs `plan` after the frame now being drawn, so a keystroke's own frame never waits on a layout. */
function afterFrame(plan: () => void, delay: number): ReturnType<typeof setTimeout> {
  return setTimeout(() => requestAnimationFrame(() => setTimeout(plan, 0)), delay);
}

function planLatest(): void {
  waiting = null;
  const flyer = sendFlyer();
  if (!flyer || planned?.text === latest) return;
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  flyer.plan(reduced ? null : planFlight(latest, SEND_FLIGHT_MS, false));
  planned = { text: latest, shape: wordsShape(latest) };
}

/** The native side spends its plan on a press: the next words, the same as the last or not, are planned afresh. */
export function forgetFlightPlan(): void {
  planned = null;
}

/** Hands the native composer a plan for its words without measuring on the keystroke's path: a change of shape (a new
 * line, or a one-line bubble a step wider) is planned as soon as the frame is drawn, and words that change within the
 * same shape are planned once typing pauses. */
export function planSendFlight(text: string): void {
  if (!sendFlyer() || typeof requestAnimationFrame !== "function") return;
  latest = text;
  const soon = planned === null || wordsShape(text) !== planned.shape;
  if (waiting?.soon) return;
  if (waiting) clearTimeout(waiting.at);
  waiting = { at: afterFrame(planLatest, soon ? 0 : SETTLE_MS), soon };
}
