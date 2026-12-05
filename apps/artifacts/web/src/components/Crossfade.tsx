import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "./ui";

const LEAVE_MS = 120;

/**
 * Shows `children` under key `k`. When `k` changes the old content fades out, then the new one fades in in the same
 * box; while `pending` the old content stays put, so a version that is still loading never shows a blank well.
 */
export function Crossfade({ k, pending, children, className }: { k: string; pending?: boolean; children: ReactNode; className?: string }) {
  const [shownK, setShownK] = useState(k);
  const shownNode = useRef(children);
  const target = pending ? shownK : k;
  if (!pending && k === shownK) shownNode.current = children;
  const leaving = target !== shownK;
  const arrived = useRef(false);

  useEffect(() => {
    if (target === shownK) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => { arrived.current = true; setShownK(target); }, reduced ? 0 : LEAVE_MS);
    return () => clearTimeout(t);
  }, [target, shownK]);

  return (
    <div
      data-crossfade={leaving ? "leaving" : "shown"}
      className={cn(
        "transition-opacity ease-(--ease-out-soft)",
        leaving ? "opacity-0 duration-(--dur-leave)" : cn("opacity-100 duration-(--dur-roll)", arrived.current && "delay-(--dur-wait)"),
        className,
      )}
    >
      {shownNode.current}
    </div>
  );
}
