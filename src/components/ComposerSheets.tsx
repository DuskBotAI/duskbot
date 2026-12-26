import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { FailedComposerSend } from "@/lib/drafts";
import { t } from "@/lib/i18n";
import { ChevronDown } from "../icons";
import { FailedSend, type FailedSendActions } from "./ComposerFailedSends";
import { ComposerNoticeSlot } from "./ComposerNoticeSlot";
import { UsageRow, useUsageWarning } from "./native/UsageMeter";

const ROW = 40;
const EDGE = 6;
/** How far a sheet reaches down behind the message box, the radius of the box's corners. */
const TUCK = 22;
const MOST_ROWS = 4;

/** Frosted sheets behind the message box, what did not send in front of the usage limit. Closed, the front one shows
 * and the other is an edge above it; open, they list over the chat, so the chat never moves. */
export function ComposerSheets({ sends, usageEngine, onSeeUsage, ...actions }: FailedSendActions & {
  sends: FailedComposerSend[]; usageEngine?: string; onSeeUsage: () => void;
}) {
  const usage = useUsageWarning(usageEngine);
  const stack = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const count = sends.length + (usage ? 1 : 0);
  if (open && count < 2) setOpen(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    const onPress = (event: PointerEvent) => { if (!stack.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPress, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPress, true);
    };
  }, [open]);

  const behind = usage && sends.length > 0 ? 1 : 0;
  const closed = ROW + behind * EDGE;
  const full = count * ROW;
  const scrolls = open && count > MOST_ROWS;
  const toggle = count > 1 && (
    <button type="button" aria-expanded={open} aria-label={t(open ? "chat.showLess" : "ask.detail.more")} title={t(open ? "chat.showLess" : "ask.detail.more")} onClick={() => setOpen(!open)}
      className="me-1 inline-flex h-[22px] min-w-7 shrink-0 items-center justify-center rounded-full bg-ink/10 px-2 text-[12px] font-medium tabular-nums text-ink hover:bg-ink/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
      {!open && behind ? `+${behind}` : <ChevronDown size={12} aria-hidden="true" className={cn(!open && "rotate-180")} />}
    </button>
  );
  const sheet = (index: number, tone: "danger" | "warning", row: ReactNode) => {
    const depth = tone === "warning" ? behind : 0;
    const edge = !open && depth > 0;
    return (
      <div key={tone === "warning" ? tone : sends[index]!.id} data-composer-sheet={tone} data-edge={edge ? "" : undefined} className="composer-sheet"
        onClick={edge ? () => setOpen(true) : undefined}
        style={{ height: ROW + TUCK, zIndex: count - index, insetInline: open ? 0 : depth * 10, opacity: open || index === 0 || depth ? 1 : 0, transform: `translateY(${-(open ? index * ROW : depth * EDGE)}px)` }}>
        {row}
      </div>
    );
  };
  return (
    <ComposerNoticeSlot className="composer-sheets z-[1] -mb-[22px]">
      <div className="min-h-[22px]">
        {count > 0 && (
          <div ref={stack} data-open={open ? "" : undefined} className="composer-stack" style={{ height: closed + TUCK }}>
            <div data-scrolls={scrolls ? "" : undefined} className="composer-stack-list" style={{ height: (scrolls ? MOST_ROWS * ROW + EDGE : open ? full : closed) + TUCK }}>
              <div className="relative w-full shrink-0" style={{ height: (open ? full : closed) + TUCK }}>
                {sends.map((failed, index) => sheet(index, "danger",
                  <FailedSend failed={failed} all={!open && index === 0 && sends.length > 1 ? sends : undefined} sheet asleep={!open && index > 0} {...actions}
                    onEdit={(taken) => { setOpen(false); actions.onEdit(taken); }}>
                    {index === 0 && toggle}
                  </FailedSend>))}
                {usage && sheet(sends.length, "warning", <UsageRow usage={usage} sheet asleep={!open && behind > 0} onSeeUsage={onSeeUsage} />)}
              </div>
            </div>
          </div>
        )}
      </div>
    </ComposerNoticeSlot>
  );
}
