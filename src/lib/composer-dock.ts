import { useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

/** Must equal Tailwind `gap-3` on the transcript stack. */
export const TRANSCRIPT_GAP = "0.75rem";

const FALLBACK_COMPOSER_PX = 64;

export function transcriptEndPad(composerHeightPx: number): string {
  const height = Number.isFinite(composerHeightPx)
    ? Math.max(0, Math.ceil(composerHeightPx))
    : FALLBACK_COMPOSER_PX;
  return `calc(${height}px + ${TRANSCRIPT_GAP})`;
}

/** A call's bar, drawn over the chat's foot in the composer's place (VoiceCallBar.tsx); its own element, not the dock. */
export const CALL_DOCK = ".voice-call-dock[data-call-surface]";

/** What the transcript's end has to clear: the composer's dock, or a call's bar standing over it when that is taller. */
export function dockClearance(dock: HTMLElement): number {
  const own = dock.getBoundingClientRect().height;
  const call = dock.closest("main")?.querySelector<HTMLElement>(`:scope > ${CALL_DOCK}`);
  return Math.max(own, call ? call.getBoundingClientRect().height : 0);
}

/** The custom property the scroller carries with the composer's height on every frame of its spring. */
export const DOCK_VAR = "--composer-dock";
/** Marks an element inside the scroller whose own styles read DOCK_VAR. */
export const DOCK_PAD_ATTR = "data-dock-pad";

const docks = new WeakMap<HTMLElement, () => void>();

/** Brings the transcript's end inset to the composer's height now rather than at the observer's call later in the frame:
 * rows measured meanwhile (a send arriving as the field empties) see the end where it will be drawn. */
export function settleDockPad(scroller: HTMLElement): void {
  docks.get(scroller)?.();
}

/** transcriptEndPad that reads the live height from DOCK_VAR, falling back to the measured one. */
export function followedEndPad(composerHeightPx: number): string {
  return transcriptEndPad(composerHeightPx).replace(/^calc\((\d+px)/, `calc(var(${DOCK_VAR}, $1)`);
}

/** The transcript's end inset. With `scroller` (read only when the composer moves, so it may name a ref made later), the
 * inset follows the composer frame by frame through DOCK_VAR and a transcript resting at its end stays there, so a sent
 * multi-line message rides down with the shrinking pill as grok's does instead of jumping once. The returned `pad` (and so any re-render keyed on it) still changes only once per spring. */
export function useComposerDockPad(ref: RefObject<HTMLElement | null>, scroller?: () => HTMLElement | null) {
  const [height, setHeight] = useState(0);
  const scrollerRef = useRef(scroller);
  scrollerRef.current = scroller;
  const follows = Boolean(scroller);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = (mounting = false) => {
      const live = dockClearance(el);
      const view = scrollerRef.current?.();
      if (view) {
        // near the end counts: a banner that lands while the chat is still settling onto its last row must not cover it
        const atEnd = view.scrollTop >= view.scrollHeight - view.clientHeight - 24;
        const value = `${Math.max(0, Math.ceil(live))}px`;
        // DOCK_VAR does not inherit (styles.css registers it): it is set on the scroller and on each element padded by
        // it, so a frame of the composer's spring restyles those few, not every row under them
        for (const target of [view, ...view.querySelectorAll<HTMLElement>(`[${DOCK_PAD_ATTR}]`)]) {
          if (target.style.getPropertyValue(DOCK_VAR) !== value) target.style.setProperty(DOCK_VAR, value);
        }
        if (atEnd) view.scrollTop = view.scrollHeight;
      }
      // the pad reads DOCK_VAR already: a re-render here, in the mount's own commit, would build the whole chat twice
      // before its first frame; the observer's first call a moment later hands react the height
      if (mounting) return;
      // react keeps the height the pill is settling to, so it re-renders once instead of on every frame of the spring
      const pill = el.querySelector<HTMLElement>(".composer-pill");
      const settling = pill?.style.height ? parseFloat(pill.style.height) - pill.getBoundingClientRect().height : 0;
      setHeight(Math.max(live, el.getBoundingClientRect().height + (Number.isFinite(settling) ? settling : 0)));
    };
    apply(true);
    const view = scrollerRef.current?.();
    if (view) docks.set(view, () => apply(true));
    const observer = new ResizeObserver(() => apply());
    observer.observe(el);
    // a call's bar comes and goes beside the dock: watched while it is there, and measured as it arrives and leaves
    const main = el.closest("main");
    let call: Element | null = null;
    const watchCall = () => {
      const next = main?.querySelector(`:scope > ${CALL_DOCK}`) ?? null;
      if (next === call) return;
      if (call) observer.unobserve(call);
      call = next;
      if (call) observer.observe(call);
      else apply();
    };
    watchCall();
    const calls = main ? new MutationObserver(watchCall) : null;
    calls?.observe(main!, { childList: true });
    return () => { observer.disconnect(); calls?.disconnect(); if (view) docks.delete(view); };
  }, [ref]);
  const measured = height > 0 ? height : FALLBACK_COMPOSER_PX;
  return { pad: follows ? followedEndPad(measured) : transcriptEndPad(measured), height: measured };
}

/** The shortest a drag of the composer's top edge leaves the message field: one line. At or below it the field sizes to
 * its text again. */
export const FIELD_MIN = 24;
export const FIELD_STEP = 16;
export const FIELD_KEY = "dusk-composer-height";

function storedField(): number | null {
  try {
    const stored = Number(globalThis.localStorage?.getItem(FIELD_KEY));
    if (Number.isFinite(stored) && stored > FIELD_MIN) return Math.round(stored);
  } catch {
  }
  return null;
}

/** The height the message field was dragged to; null while it sizes to its text. */
let field: number | null = storedField();
const fieldListeners = new Set<() => void>();
const subscribeField = (listener: () => void) => { fieldListeners.add(listener); return () => { fieldListeners.delete(listener); }; };
const fieldSnapshot = () => field;

export function useComposerFieldHeight(): number | null {
  return useSyncExternalStore(subscribeField, fieldSnapshot, fieldSnapshot);
}

/** The tallest the field may be dragged: the composer, field and all, takes at most half the chat's height. */
export function fieldHeightMax(chatHeight: number, chrome: number): number {
  return Math.max(FIELD_MIN, Math.floor(chatHeight / 2 - Math.max(0, chrome)));
}

/** `next` kept under `max`; at or under FIELD_MIN the field goes back to sizing to its text (null). */
export function clampFieldHeight(next: number | null, max: number): number | null {
  if (next === null || !Number.isFinite(next) || next <= FIELD_MIN) return null;
  return Math.round(Math.min(Math.max(FIELD_MIN, max), next));
}

/** Sets the field's height (null: back to its text), kept for the next start once `keep` is set. */
export function setComposerFieldHeight(next: number | null, max: number, keep = false): number | null {
  const value = clampFieldHeight(next, max);
  if (value !== field) {
    field = value;
    for (const listener of fieldListeners) listener();
  }
  if (keep) {
    try {
      if (value === null) globalThis.localStorage?.removeItem(FIELD_KEY);
      else globalThis.localStorage?.setItem(FIELD_KEY, String(value));
    } catch {
    }
  }
  return value;
}

/** The field's height after a key on the resize edge: up grows it, down shrinks it, Home lets it size to its text and
 * End takes it to `max`. Undefined for any other key. */
export function fieldHeightForKey(key: string, current: number, max: number): number | null | undefined {
  if (key === "ArrowUp") return current + FIELD_STEP;
  if (key === "ArrowDown") return current - FIELD_STEP;
  if (key === "Home") return null;
  if (key === "End") return max;
  return undefined;
}

/** The field's inline size: the dragged height, never past half the window once that has been made smaller; text past a
 * short dragged height still grows the field to its usual cap. */
export function fieldHeightStyle(height: number | null): { minHeight: string; maxHeight: string } | undefined {
  if (height === null) return undefined;
  const capped = `min(${height}px, calc(50dvh - 72px))`;
  return { minHeight: capped, maxHeight: `max(9rem, ${capped})` };
}
