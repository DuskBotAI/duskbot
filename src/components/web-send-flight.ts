import { PHONE_SEND_FLOW, SEND_FLIGHT_MS, glideOffset, sendEase, sendEaseAcross } from "@/hooks/use-arrival-flow";
import type { Box } from "./send-morph";

/** A sent message's words on their way out of a page-drawn composer field into their bubble, drawn above the composer
 * (which the transcript sits under): the words show where they sat from the press on, the bubble's ground grows around
 * them, and they travel and take the bubble's ink and size. The bubble waits unseen until its flight lands, shows, and
 * a frame later the flight goes, so the hand-off never flashes. Several can be in flight at once; a bubble takes the
 * oldest flight still waiting. */

type Point = { x: number; y: number };

export interface FlightInput {
  /** the ground's first shape on screen: a pill around the words where they sat */
  from: Box;
  /** the bubble's box on screen once it rests */
  to: Box;
  /** where the bubble's words are laid inside its ground, and the point of them that travels (their first line's start) */
  bubbleText: { at: Point; anchor: Point };
  /** where the field's copy is laid inside the ground, the point of it that travels, and where that point sat on screen */
  fieldText: { at: Point; anchor: Point; from: Point };
  /** the bubble's text size over the field's */
  grow: number;
  radii: readonly [number, number, number, number];
  /** when the bubble's ink starts to draw in over the field's, and the share of the move it takes, both 0..1 */
  ink: { start: number; share: number };
  /** the rise; `easeAcross` the move across, the rise's own when absent */
  ease: (t: number) => number;
  easeAcross?: (t: number) => number;
  steps?: number;
}

export interface FlightFrames {
  ground: Keyframe[];
  bubbleInk: Keyframe[];
  fieldInk: Keyframe[];
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const px = (value: number) => `${Math.round(value * 1000) / 1000}px`;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Sampled frames for the ground and both inks, played linearly: a scale and its inverse are not linear in time. The
 * ground is solid from the first frame; the bubble's ink draws in as the field's draws out, added rather than blended
 * (the two inks are one isolated group), so where they overlap the words never thin or thicken. */
export function flightFrames({ from, to, bubbleText, fieldText, grow, radii, ink, ease, easeAcross = ease, steps = 30 }: FlightInput): FlightFrames {
  const ground: Keyframe[] = [], bubbleInk: Keyframe[] = [], fieldInk: Keyframe[] = [];
  const textTo = { x: to.x + bubbleText.at.x + bubbleText.anchor.x, y: to.y + bubbleText.at.y + bubbleText.anchor.y };
  // a child laid at `at` in the ground, scaled `scale` on screen, with its `anchor` on the travelling point
  const place = (point: Point, left: number, top: number, sx: number, sy: number, at: Point, anchor: Point, scale: number) => {
    const cx = scale / sx, cy = scale / sy;
    return `translate(${px((point.x - left) / sx - at.x - anchor.x * cx)}, ${px((point.y - top) / sy - at.y - anchor.y * cy)}) scale(${cx}, ${cy})`;
  };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const e = i === steps ? 1 : i === 0 ? 0 : ease(t);
    const ex = i === steps ? 1 : i === 0 ? 0 : easeAcross(t);
    // corners and type are drawn, so they stop at the bubble's own; only the rise runs past its place and back
    const settled = Math.min(1, e);
    const left = lerp(from.x, to.x, ex), right = lerp(from.x + from.w, to.x + to.w, ex);
    const top = lerp(from.y, to.y, e), bottom = lerp(from.y + from.h, to.y + to.h, e);
    const sx = Math.max(0.01, (right - left) / to.w), sy = Math.max(0.01, (bottom - top) / to.h);
    const pill = Math.min((bottom - top) / 2, Math.max(...radii));
    const corners = radii.map((r) => Math.min((bottom - top) / 2, lerp(pill, r, settled)));
    ground.push({
      offset: t,
      transform: `translate(${px(left - to.x)}, ${px(top - to.y)}) scale(${sx}, ${sy})`,
      borderRadius: `${corners.map((c) => px(c / sx)).join(" ")} / ${corners.map((c) => px(c / sy)).join(" ")}`,
    });
    const point = { x: lerp(fieldText.from.x, textTo.x, ex), y: lerp(fieldText.from.y, textTo.y, e) };
    const bubbleScale = lerp(1 / grow, 1, settled);
    const drawn = i === steps ? 1 : easeOut(Math.min(1, Math.max(0, (t - ink.start) / ink.share)));
    bubbleInk.push({ offset: t, opacity: drawn, transform: place(point, left, top, sx, sy, bubbleText.at, bubbleText.anchor, bubbleScale) });
    fieldInk.push({ offset: t, opacity: 1 - drawn, transform: place(point, left, top, sx, sy, fieldText.at, fieldText.anchor, bubbleScale * grow) });
  }
  return { ground, bubbleInk, fieldInk };
}

/** How far the flight's stage moves at `t` of the flight so its words fly to where the bubble is drawn now, `box`, rather
 * than to `to`, where it was planned: weighed by the flight's own progress, so from where the words sat, never a jump.
 * What the column's glide adds to the box comes off as the column is drawn this frame (`glide`), since the flight's path
 * already flies it; a list still on its way to its end (`still`) comes off too. */
export function followShift(box: { left: number; top: number }, to: { x: number; y: number }, t: number, glide: number, still: number): { left: number; top: number } {
  const e = sendEase(t), ex = sendEaseAcross(t);
  return { left: ex * (box.left - to.x), top: e * (box.top - glide - still - to.y) };
}

/** the native flight's own timings, 25ms in for 62.5ms: both copies wear the bubble's ink, so the swap only trades one
 * layout for the other */
export const INK = { start: 25 / SEND_FLIGHT_MS, share: 62.5 / SEND_FLIGHT_MS };
/** words that break into other lines in the bubble swap layouts while they still sit where they were */
const REFLOW_INK = { start: 0, share: 0.06 };
/** how long words wait for their bubble before the send counts as refused */
const REFUSE_MS = 600;
const FADE_MS = 150;
/** a flight whose bubble never says it landed goes on its own */
const SAFETY_MS = 700;

const TEXT_PROPS = [
  "font-family", "font-size", "font-weight", "font-style", "font-stretch", "font-feature-settings", "font-variation-settings",
  "line-height", "letter-spacing", "word-spacing", "text-align", "direction", "unicode-bidi", "white-space", "overflow-wrap",
  "word-break", "tab-size", "text-transform", "text-rendering", "-webkit-font-smoothing", "font-kerning",
] as const;
const BOX_PROPS = [
  "display", "color", "background-color", "background-image", "padding-top", "padding-right", "padding-bottom", "padding-left",
  "margin-top", "margin-right", "margin-bottom", "margin-left", "text-decoration-line", "text-decoration-color",
  "text-underline-offset", "border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius",
  "border-bottom-left-radius", "vertical-align", "max-width", "width",
] as const;

type Flight = {
  stage: HTMLDivElement;
  clip: HTMLDivElement;
  words: HTMLDivElement;
  /** the field's text size, its content width, the words' first line start on screen, and the visible words' extent */
  field: { size: number; width: number; anchor: Point; extent: Box; rtl: boolean };
  targeted: boolean;
};

const flights: Flight[] = [];
let stageZ = "2147483000";

function make(style: Record<string, string>): HTMLDivElement {
  const el = document.createElement("div");
  for (const [name, value] of Object.entries(style)) el.style.setProperty(name, value);
  return el;
}

function copy(from: CSSStyleDeclaration, to: HTMLElement, props: readonly string[]) {
  for (const name of props) {
    const value = from.getPropertyValue(name);
    if (value) to.style.setProperty(name, value);
  }
}

const clear = (color: string) => /rgba\([^)]*,\s*0(\.\d+)?\)$/.test(color) && parseFloat(/,\s*([\d.]+)\)$/.exec(color)![1]!) < 0.5;

/** The ink the field's words are seen in: a field whose own ink is clear has its words drawn by a layer over it in the
 * ink of the field's surroundings. */
function inkOf(field: HTMLElement): string {
  const fill = getComputedStyle(field).getPropertyValue("-webkit-text-fill-color");
  const own = fill && !clear(fill) ? fill : getComputedStyle(field).color;
  if (!clear(own)) return own;
  for (let el = field.parentElement; el; el = el.parentElement) {
    const color = getComputedStyle(el).color;
    if (!clear(color)) return color;
  }
  return getComputedStyle(document.body).color;
}

/** The words' extent on screen: the union of their line boxes, cut to what the field shows. */
function extentOf(words: HTMLElement, clip: Box): Box | null {
  const range = document.createRange();
  range.selectNodeContents(words);
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const rect of range.getClientRects()) {
    if (rect.width === 0 && rect.height === 0) continue;
    left = Math.min(left, rect.left); top = Math.min(top, rect.top);
    right = Math.max(right, rect.right); bottom = Math.max(bottom, rect.bottom);
  }
  range.detach();
  left = Math.max(left, clip.x); top = Math.max(top, clip.y);
  right = Math.min(right, clip.x + clip.w); bottom = Math.min(bottom, clip.y + clip.h);
  return right > left && bottom > top ? { x: left, y: top, w: right - left, h: bottom - top } : null;
}

/** The words leave the field as they are, the moment the send goes and before the field empties: a copy laid out
 * exactly as the field lays them out, clipped to what the field shows, drawn above the composer. */
export function launchWebFlight(field: HTMLTextAreaElement): void {
  const text = field.value;
  if (!text.trim() || !field.isConnected) return;
  const box = field.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return;
  const style = getComputedStyle(field);
  const n = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
  const clipBox = { x: box.left + n("border-left-width"), y: box.top + n("border-top-width"), w: field.clientWidth, h: field.clientHeight };
  const stage = make({ position: "fixed", inset: "0", "pointer-events": "none", "z-index": stageZ, contain: "layout paint style" });
  stage.setAttribute("aria-hidden", "true");
  stage.dataset.sendFlight = "";
  const clip = make({ position: "absolute", left: `${clipBox.x}px`, top: `${clipBox.y}px`, width: `${clipBox.w}px`, height: `${clipBox.h}px`, overflow: "hidden" });
  const words = make({
    position: "absolute", left: "0", top: `${-field.scrollTop}px`, width: `${clipBox.w}px`, margin: "0", "box-sizing": "border-box",
    "transform-origin": "0 0",
  });
  copy(style, words, TEXT_PROPS);
  for (const side of ["top", "right", "bottom", "left"]) words.style.setProperty(`padding-${side}`, style.getPropertyValue(`padding-${side}`));
  const ink = inkOf(field);
  words.style.color = ink;
  words.style.setProperty("-webkit-text-fill-color", ink);
  if (style.whiteSpace === "normal" || !style.whiteSpace) words.style.whiteSpace = "pre-wrap";
  // a trailing line break makes the field one line taller; the copy keeps that line
  words.textContent = text.endsWith("\n") ? `${text}​` : text;
  clip.append(words);
  stage.append(clip);
  document.body.append(stage);
  const rtl = style.direction === "rtl";
  const width = clipBox.w - n("padding-left") - n("padding-right");
  const box0 = words.getBoundingClientRect();
  const line = firstLine(words, rtl);
  const anchor = { x: box0.left + line.x, y: box0.top + line.y };
  const extent = extentOf(words, clipBox) ?? { x: clipBox.x + n("padding-left"), y: clipBox.y + n("padding-top"), w: width, h: parseFloat(style.lineHeight) || n("font-size") * 1.25 };
  const flight: Flight = { stage, clip, words, field: { size: n("font-size") || 16, width, anchor, extent, rtl }, targeted: false };
  flights.push(flight);
  setTimeout(() => {
    if (flight.targeted || !flights.includes(flight)) return;
    // the field holds the words again (the send was refused): the copy is the field's own image, so it goes at once
    const live = document.querySelector<HTMLTextAreaElement>("[data-tour=composer] textarea");
    if (live?.value.trim()) { remove(flight); return; }
    const fade = stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: "ease-out", fill: "forwards" });
    fade.addEventListener("finish", () => remove(flight));
  }, REFUSE_MS);
}

export function webFlightWaiting(): boolean {
  return flights.some((flight) => !flight.targeted);
}

function remove(flight: Flight) {
  flight.stage.remove();
  const index = flights.indexOf(flight);
  if (index >= 0) flights.splice(index, 1);
}

/** The bubble's box with its own look written onto it, so it draws the same outside the transcript's styles; its
 * content sits in one block laid where the bubble lays its words. */
function groundOf(bubble: HTMLElement, to: Box): { ground: HTMLDivElement; text: HTMLDivElement; at: Point; width: number } {
  const style = getComputedStyle(bubble);
  const n = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
  const ground = make({
    position: "absolute", left: `${to.x}px`, top: `${to.y}px`, width: `${to.w}px`, height: `${to.h}px`, margin: "0",
    "box-sizing": "border-box", overflow: "hidden", "transform-origin": "0 0", padding: "0", "will-change": "transform",
  });
  ground.style.backgroundColor = style.backgroundColor;
  if (style.backgroundImage && style.backgroundImage !== "none") ground.style.backgroundImage = style.backgroundImage;
  const at = { x: n("padding-left") + n("border-left-width"), y: n("padding-top") + n("border-top-width") };
  const width = to.w - at.x - n("padding-right") - n("border-right-width");
  const text = make({ position: "absolute", left: `${at.x}px`, top: `${at.y}px`, width: `${width}px`, margin: "0", "transform-origin": "0 0" });
  copy(style, text, TEXT_PROPS);
  text.style.color = style.color;
  for (const child of bubble.childNodes) text.append(styledClone(child));
  ground.append(text);
  return { ground, text, at, width };
}

function styledClone(node: Node): Node {
  if (!(node instanceof HTMLElement)) return node.cloneNode(true);
  const clone = node.cloneNode(false) as HTMLElement;
  clone.removeAttribute("id");
  const style = getComputedStyle(node);
  copy(style, clone, TEXT_PROPS);
  copy(style, clone, BOX_PROPS);
  for (const child of node.childNodes) clone.append(styledClone(child));
  return clone;
}

function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
}

/** The point of a laid block of words that travels: its first line's start corner. */
function firstLine(text: HTMLElement, rtl: boolean): Point {
  const range = document.createRange();
  range.selectNodeContents(text);
  const first = [...range.getClientRects()].find((rect) => rect.width > 0 || rect.height > 0);
  range.detach();
  const box = text.getBoundingClientRect();
  if (!first) return { x: rtl ? box.width : 0, y: 0 };
  return { x: (rtl ? first.right : first.left) - box.left, y: first.top - box.top };
}

/** Flies the oldest waiting words into this bubble, which stays unseen until they land. False when no words wait. */
export function flyWebFlight(bubble: HTMLElement, reduced: boolean): boolean {
  const flight = flights.find((item) => !item.targeted);
  if (!flight) return false;
  flight.targeted = true;
  if (reduced) {
    bubble.animate([{ opacity: 0 }, { opacity: 1 }], PHONE_SEND_FLOW);
    const fade = flight.stage.animate([{ opacity: 1 }, { opacity: 0 }], { ...PHONE_SEND_FLOW, fill: "forwards" });
    fade.addEventListener("finish", () => remove(flight));
    return true;
  }
  bubble.style.opacity = "0";
  let shown = false;
  const show = () => { if (!shown) { shown = true; bubble.style.opacity = ""; } };
  const safety = setTimeout(() => { show(); remove(flight); }, SEND_FLIGHT_MS + SAFETY_MS);
  // measured once the commit's layout effects are done, so the column's glide has begun and can be taken out
  queueMicrotask(() => {
    if (!bubble.isConnected) { clearTimeout(safety); show(); remove(flight); return; }
    const column = bubble.closest<HTMLElement>("[role=log]");
    const start = bubble.getBoundingClientRect();
    const glide = column ? glideOffset(column) : 0;
    const scroller = scrollerOf(bubble);
    const ahead = () => scroller ? Math.max(0, scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop) : 0;
    // only a list scrolled up as the send went is still on its way to the end; one resting there that grows later (the
    // bot's working line) carries the bubble with it, so the words follow where it is drawn
    const scrolledUp = ahead() > 2;
    const remaining = () => scrolledUp ? ahead() : 0;
    // the bubble's place once the column has glided home and a list scrolled up has reached its end
    const to = { x: start.left, y: start.top - glide - remaining(), w: start.width, h: start.height };
    if (to.w < 1 || to.h < 1) { clearTimeout(safety); show(); remove(flight); return; }
    const style = getComputedStyle(bubble);
    const n = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
    const { ground, text, at, width } = groundOf(bubble, to);
    const { words, field } = flight;
    // the field's copy moves into the forming ground, so both inks are drawn only inside it
    words.style.padding = "0";
    words.style.left = "0";
    words.style.top = "0";
    words.style.width = `${field.width}px`;
    // on the bubble's ground from the first frame, the words wear its ink at once
    words.style.color = style.color;
    words.style.setProperty("-webkit-text-fill-color", style.color);
    const inks = make({ position: "absolute", left: "0", top: "0", width: "100%", height: "100%", isolation: "isolate" });
    text.remove();
    inks.append(text, words);
    for (const ink of [text, words]) ink.style.mixBlendMode = "plus-lighter";
    ground.append(inks);
    flight.stage.append(ground);
    flight.clip.remove();
    const rtl = field.rtl;
    const bubbleAnchor = firstLine(text, rtl);
    const fieldAnchor = firstLine(words, rtl);
    const grow = (parseFloat(style.fontSize) || field.size) / field.size;
    const pad = { left: at.x, top: at.y, right: n("padding-right") + n("border-right-width"), bottom: n("padding-bottom") + n("border-bottom-width") };
    const fieldTextH = words.scrollHeight;
    // at another width, words past one line break elsewhere even when the line count holds, and two layouts crossing
    // mid-flight read as doubled words
    const line = (parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.3 || 22) * 1.5;
    const reflows = Math.abs(field.width * grow - width) > 2 && (fieldTextH * grow > line || text.scrollHeight > line);
    const from = { x: field.extent.x - pad.left, y: field.extent.y - pad.top, w: field.extent.w + pad.left + pad.right, h: field.extent.h + pad.top + pad.bottom };
    // the bubble's layout shows from the first frame: a line it lays out wider than the field still shows to its end
    const wide = reflows ? width / grow + pad.left + pad.right : 0;
    if (wide > from.w) {
      if (rtl) from.x -= wide - from.w;
      from.w = wide;
    }
    const frames = flightFrames({
      from, to,
      bubbleText: { at, anchor: bubbleAnchor },
      fieldText: { at: { x: 0, y: 0 }, anchor: fieldAnchor, from: field.anchor },
      grow,
      radii: [n("border-top-left-radius"), n("border-top-right-radius"), n("border-bottom-right-radius"), n("border-bottom-left-radius")],
      ink: reflows ? REFLOW_INK : INK,
      ease: sendEase,
      easeAcross: sendEaseAcross,
    });
    const timing = { duration: SEND_FLIGHT_MS, easing: "linear", fill: "both" as const };
    // the corners repaint, so they run apart from the move, which can then run off the main thread; all of it starts
    // on the frame the column's glide starts, the messenger curve's gentle start covering the commit's frame, and holds
    // its first frame until then, so a frame drawn while the corners wait for a busy main thread never shows them square
    const moved = ground.animate(frames.ground.map(({ offset, transform }) => ({ offset, transform })), timing);
    ground.animate(frames.ground.map(({ offset, borderRadius }) => ({ offset, borderRadius })), timing);
    text.animate(frames.bubbleInk, timing);
    words.animate(frames.fieldInk, timing);
    // where the bubble is drawn moves under the flight (the field shrinking, the keyboard going down, a row arriving
    // under it): all but the column's own glide, which the flight's path already flies
    let landed = false;
    const land = () => {
      if (landed) return;
      landed = true;
      clearTimeout(safety);
      // the page swaps both in one frame: the bubble shows where the flight ends
      show();
      remove(flight);
    };
    let gap = Infinity;
    const follow = () => {
      if (landed) return;
      if (!bubble.isConnected) { land(); return; }
      const t = Math.min(1, Number(moved.currentTime ?? 0) / SEND_FLIGHT_MS);
      // a list scrolled up goes to its end as the send goes: landed words wait for it to bring the bubble under them
      const still = remaining();
      if (t >= 1 && (still < 2 || still > gap - 0.5)) { land(); return; }
      gap = still;
      const box = bubble.getBoundingClientRect();
      const { left, top } = followShift(box, to, t, column ? glideOffset(column) : 0, still);
      flight.stage.style.transform = Math.abs(left) < 0.25 && Math.abs(top) < 0.25 ? "" : `translate(${px(left)}, ${px(top)})`;
      requestAnimationFrame(follow);
    };
    requestAnimationFrame(follow);
    moved.addEventListener("cancel", land);
  });
  return true;
}

/** Tests only: the stage's stacking order and a clean slate. */
export function resetWebFlights(z?: string): void {
  while (flights.length) remove(flights[0]!);
  if (z) stageZ = z;
}
