import { useEffect, useRef, useState, type RefObject } from "react";

import { cn } from "@/lib/cn";
import { FIELD_MIN, fieldHeightForKey, fieldHeightMax, setComposerFieldHeight, useComposerFieldHeight } from "@/lib/composer-dock";
import { t } from "@/lib/i18n";

function holdPageCursor(held: boolean) {
  document.body.style.cursor = held ? "ns-resize" : "";
  document.body.style.userSelect = held ? "none" : "";
}

/** The composer's top edge: a strip a drag or the arrow keys make the message field taller by, up to half the chat. A
 * double-click lets the field size to its text again. The height is kept for the next start. */
export function ComposerResizeEdge({ shellRef, inputRef, onResizing }: {
  shellRef: RefObject<HTMLElement | null>;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onResizing: (resizing: boolean) => void;
}) {
  const height = useComposerFieldHeight();
  const drag = useRef<{ y: number; from: number; max: number; to: number | null; frame: number; stop: () => void } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [max, setMax] = useState(FIELD_MIN);
  useEffect(() => () => {
    if (drag.current) { cancelAnimationFrame(drag.current.frame); drag.current.stop(); }
    holdPageCursor(false);
  }, []);
  const measure = () => {
    const shell = shellRef.current, input = inputRef.current;
    const chat = shell?.closest("main")?.clientHeight ?? window.innerHeight;
    const fieldNow = input?.offsetHeight ?? FIELD_MIN;
    const next = fieldHeightMax(chat, (shell?.offsetHeight ?? fieldNow) - fieldNow);
    setMax(next);
    return { fieldNow, max: next };
  };
  const end = () => {
    const ended = drag.current;
    if (!ended) return;
    drag.current = null;
    cancelAnimationFrame(ended.frame);
    ended.stop();
    setDragging(false);
    onResizing(false);
    holdPageCursor(false);
    if (ended.to !== null) setComposerFieldHeight(ended.to, ended.max, true);
  };
  return (
    <div
      role="separator"
      aria-label={t("composer.resizeAria")}
      aria-orientation="horizontal"
      aria-valuemin={FIELD_MIN}
      aria-valuemax={Math.max(FIELD_MIN, max)}
      aria-valuenow={Math.min(Math.max(FIELD_MIN, max), height ?? FIELD_MIN)}
      tabIndex={0}
      data-composer-resize={dragging ? "dragging" : ""}
      onFocus={measure}
      onPointerEnter={measure}
      className="group/edge absolute inset-x-6 -top-1.5 z-10 flex h-3 cursor-ns-resize touch-none justify-center outline-none"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const pointerId = event.pointerId;
        // the window hears the pointer: the composer re-renders as it grows, which can drop a pointer capture
        const move = (moved: PointerEvent) => {
          const current = drag.current;
          if (!current || moved.pointerId !== pointerId) return;
          current.to = current.from + current.y - moved.clientY;
          if (current.frame) return;
          current.frame = requestAnimationFrame(() => {
            current.frame = 0;
            if (drag.current === current && current.to !== null) setComposerFieldHeight(current.to, current.max);
          });
        };
        const up = (ended: PointerEvent) => { if (ended.pointerId === pointerId) end(); };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", up);
        const stop = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("pointercancel", up);
        };
        const { fieldNow, max: limit } = measure();
        drag.current = { y: event.clientY, from: fieldNow, max: limit, to: null, frame: 0, stop };
        setDragging(true);
        onResizing(true);
        holdPageCursor(true);
      }}
      onDoubleClick={() => setComposerFieldHeight(null, max, true)}
      onKeyDown={(event) => {
        const { fieldNow, max: limit } = measure();
        const next = fieldHeightForKey(event.key, height ?? fieldNow, limit);
        if (next === undefined) return;
        event.preventDefault();
        setComposerFieldHeight(next, limit, true);
      }}
    >
      <span
        aria-hidden="true"
        className={cn("mt-[5px] h-[3px] w-8 rounded-full bg-ink/20 opacity-0 transition-opacity duration-150 ease-[ease]",
          "group-hover/edge:opacity-100 group-focus-visible/edge:bg-focus group-focus-visible/edge:opacity-100 group-data-[composer-resize=dragging]/edge:bg-ink/30 group-data-[composer-resize=dragging]/edge:opacity-100")}
      />
    </div>
  );
}
