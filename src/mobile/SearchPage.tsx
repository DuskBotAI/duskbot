import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Search } from "../icons";
import { t } from "@/lib/i18n";
import { closesOnBack } from "./back-layers";
import { useLeavesForChat } from "./chrome";
import { androidPage, prefersReducedMotion } from "./motion";
import { fadeForward } from "./NavStack";
import type { BackGestureEvent } from "./platform";
import { BackGlyph, RoundButton } from "./RoundButton";

const OPEN_MS = androidPage.open.ms;
const CLOSE_RATE = OPEN_MS / androidPage.close.ms;
/** How far a full back gesture takes the page back toward the bar before it is let go, and where a part of one has it:
 * most of the travel is in the animation's first third, so an even share of its time would show nothing. */
const HELD_BACK = 0.8;
const heldAt = (progress: number) => OPEN_MS * (1 - HELD_BACK * Math.sqrt(progress));

/** Android's search: the bar on Home widens into this page's field while the page fades in behind it, and back narrows
 * it again. One set of animations plays both ways, so a change of mind turns it around from where it is drawn. */
export function SearchPage({ open, onClose, label, field, children }: { open: boolean; onClose: () => void; label: string; field: ReactNode; children: ReactNode }) {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const page = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const arrow = useRef<HTMLDivElement>(null);
  const runs = useRef<Animation[]>([]);
  const forChat = useLeavesForChat();

  const build = (): Animation[] => {
    if (runs.current.length) return runs.current;
    const home = document.querySelector("[data-home-search]")?.getBoundingClientRect();
    const fade = (element: HTMLElement, frames: Keyframe[]) => element.animate(frames, { duration: OPEN_MS, easing: "linear", fill: "both" });
    if (!home?.width || prefersReducedMotion()) return runs.current = [fade(page.current!, [{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }])];
    const to = bar.current!.getBoundingClientRect();
    const travel: KeyframeAnimationOptions = { duration: OPEN_MS, easing: androidPage.css, fill: "both" };
    const round = `round ${to.height / 2}px`;
    const inward = getComputedStyle(bar.current!).direction === "rtl" ? home.right - to.right : home.left - to.left;
    return runs.current = [
      bar.current!.animate([{ clipPath: `inset(0 ${to.right - home.right}px 0 ${home.left - to.left}px ${round})` }, { clipPath: `inset(0 0 0 0 ${round})` }], travel),
      words.current!.animate([{ transform: `translateX(${inward}px)` }, { transform: "none" }], travel),
      fade(ground.current!, [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 1 }]),
      fade(list.current!, [{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1, offset: 0.7 }, { opacity: 1 }]),
      fade(lens.current!, [{ opacity: 1 }, { opacity: 0, offset: 0.4 }, { opacity: 0 }]),
      fade(arrow.current!, [{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 1, offset: 0.6 }, { opacity: 1 }]),
    ];
  };
  const play = (rate: number, onDone: () => void) => {
    const all = build();
    for (const run of all) { run.playbackRate = rate; run.play(); }
    all[0].onfinish = onDone;
  };
  const drop = () => { for (const run of runs.current) run.cancel(); runs.current = []; };
  const shut = () => play(-CLOSE_RATE, () => setMounted(false));

  useLayoutEffect(() => {
    if (!mounted) { runs.current = []; return; }
    if (typeof page.current?.animate !== "function") { if (!open) setMounted(false); return; }
    if (open) { play(1, drop); return; }
    const active = document.activeElement;
    if (active instanceof HTMLElement && page.current.contains(active)) active.blur();
    if (forChat.current) fadeForward(page.current, () => setMounted(false));
    else shut();
  }, [open, mounted]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => drop(), []);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const gesture = useRef<(event: BackGestureEvent) => boolean>(() => false);
  gesture.current = (event) => {
    if (typeof page.current?.animate !== "function") return false;
    if (event.phase === "start" || event.phase === "progress") {
      for (const run of build()) { run.pause(); run.currentTime = heldAt(event.progress); }
    } else if (event.phase === "cancel") play(1, drop);
    else closeRef.current();
    return true;
  };
  useEffect(() => open ? closesOnBack(() => closeRef.current(), { gesture: (event) => gesture.current(event) }) : undefined, [open]);

  if (!mounted) return null;
  return createPortal(
    <div ref={page} role="dialog" aria-modal="true" aria-label={label} inert={!open || undefined} data-search-page="" className="fixed inset-0 z-[62] outline-none"
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}>
      <div ref={ground} className="absolute inset-0 bg-app pt-[calc(var(--m-safe-top)+56px)]">
        <div ref={list} className="h-full overflow-y-auto overscroll-contain pb-[max(var(--m-safe-bottom),16px)]">{children}</div>
      </div>
      <div ref={bar} data-search-bar="" className="absolute inset-x-4 top-[var(--m-safe-top)] h-12 rounded-full">
        <div ref={words} className="relative flex h-full items-center">
          <span ref={lens} aria-hidden className="pointer-events-none absolute start-4 text-ink opacity-0"><Search size={20} strokeWidth={1.9} /></span>
          <div ref={arrow}><RoundButton size={48} data-page-back="" label={t("mobile.sheet.back")} onClick={onClose} className="bg-transparent"><BackGlyph size={22} strokeWidth={2} /></RoundButton></div>
          {field}
        </div>
      </div>
    </div>,
    document.querySelector(".dusk-mobile") ?? document.body,
  );
}
