import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { cn } from "./ui";

/** One save in an artifact's run: a bot's saves stand taller than a person's, so the two read apart without colour. */
export interface RunMark { n: number; bot: boolean }

const GAP = 5;
const MARK = 2;

/** An artifact's saves as a row of marks, oldest first, the latest lit: how many versions it has, at a glance. */
export function VersionRun({ count, max = 14, className }: { count: number; max?: number; className?: string }) {
  const shown = Math.max(1, Math.min(count, max));
  return (
    <span aria-hidden="true" data-version-run className={cn("inline-flex h-3 shrink-0 items-end", className)} style={{ gap: GAP - MARK }}>
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={i}
          className={cn("h-3 w-[2px] rounded-full transition-colors duration-(--dur-quick)", i === shown - 1 ? "bg-accent" : "bg-ink/[0.22] group-hover:bg-ink/[0.34]")}
        />
      ))}
    </span>
  );
}

/**
 * The run as the editor's version control: the hand scrubs across it and the view follows, landing on the save under the
 * pointer. Arrow keys step, Home and End jump to the ends. A save that lands while it is open pops in at the end.
 */
export function VersionScrubber({ marks, viewing, onView, describe, label = "Version" }: {
  /** Oldest first. */
  marks: RunMark[];
  viewing: number;
  onView: (n: number) => void;
  describe: (n: number) => string;
  label?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const shown = marks.slice(-32);
  const newest = shown.at(-1)?.n ?? 0;
  const seen = useRef(newest);
  const [landed, setLanded] = useState<number | null>(null);
  useEffect(() => {
    if (newest > seen.current && seen.current > 0) setLanded(newest);
    seen.current = newest;
  }, [newest]);

  const pick = (clientX: number) => {
    const el = track.current;
    if (!el || !shown.length) return null;
    const box = el.getBoundingClientRect();
    const at = Math.round((clientX - box.left - 6) / GAP);
    return shown[Math.min(shown.length - 1, Math.max(0, at))]!.n;
  };
  const go = (n: number | null) => { if (n !== null && n !== viewing) onView(n); };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setHeld(true);
    go(pick(e.clientX));
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const n = pick(e.clientX);
    setHover(n);
    if (held) go(n);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = shown.findIndex((m) => m.n === viewing);
    const next = e.key === "ArrowLeft" ? at - 1 : e.key === "ArrowRight" ? at + 1 : e.key === "Home" ? 0 : e.key === "End" ? shown.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    go(shown[Math.min(shown.length - 1, Math.max(0, next))]?.n ?? null);
  };
  const lens = hover ?? (held ? viewing : null);
  const lensAt = lens === null ? -1 : shown.findIndex((m) => m.n === lens);
  if (shown.length < 2) return null;
  return (
    <div
      ref={track}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={shown[0]!.n}
      aria-valuemax={newest}
      aria-valuenow={viewing}
      aria-valuetext={describe(viewing)}
      data-version-scrubber
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onPointerLeave={() => { if (!held) setHover(null); }}
      onKeyDown={onKey}
      className="group/run relative flex h-8 shrink-0 cursor-ew-resize touch-none select-none items-center rounded-[8px] px-1.5 outline-none focus-visible:outline-2 focus-visible:outline-focus"
    >
      <span className="flex h-4 items-end" style={{ gap: GAP - MARK }}>
        {shown.map((m, i) => (
          <span
            key={m.n}
            data-mark={m.n}
            className={cn(
              "w-[2px] origin-bottom rounded-full transition-[height,background-color] duration-(--dur-quick) ease-(--ease-out-soft)",
              m.n === viewing ? "bg-accent" : i === lensAt ? "bg-ink/60" : "bg-ink/[0.24] group-hover/run:bg-ink/[0.34]",
              m.n === landed && "animate-mark-pop",
            )}
            style={{ height: m.bot ? 16 : 8 }}
          />
        ))}
      </span>
      {lens !== null && lensAt >= 0 && (
        <span
          role="presentation"
          className="pop-surface pointer-events-none absolute top-[calc(100%+6px)] z-40 whitespace-nowrap rounded-[8px] px-2 py-1 text-[12px] leading-4 tabular-nums text-ink-secondary animate-pop-in"
          style={{ left: 7 + lensAt * GAP, translate: "-50% 0", transformOrigin: "top center" }}
        >
          {describe(lens)}
        </span>
      )}
    </div>
  );
}

/** A short label that rolls up into place when its text changes; `reserve` holds the widest text it can show, so nothing beside it moves. */
export function RollingLabel({ text, reserve, className }: { text: string; reserve: string; className?: string }) {
  return (
    <span className={cn("relative inline-grid overflow-hidden", className)}>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 whitespace-nowrap">{reserve.length > text.length ? reserve : text}</span>
      <span key={text} className="col-start-1 row-start-1 whitespace-nowrap animate-roll-in">{text}</span>
    </span>
  );
}
