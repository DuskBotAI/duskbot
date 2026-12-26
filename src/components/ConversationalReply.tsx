import { cardBlocks } from "../../shared/chat-card";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { splitConversationalReply } from "../../shared/reply-style";
import { joinedCorners, SIMPLE_BOT_BUBBLE, type BubbleJoin } from "./chat-bubble";

export { isConversational } from "../../shared/reply-style";

/** A reply that arrives while its thread is open plays its parts in; parts already shown never replay. */
export function useReplySegments(show: boolean, text: string): { segments: string[]; firstNew: number } {
  const segments = useMemo(() => (show && !cardBlocks(text).some((block) => block.kind === "card") ? splitConversationalReply(text) : []), [show, text]);
  // a message that arrives whole rises as one row; only parts added to it later rise on their own
  const shown = useRef(segments.length);
  const firstNew = shown.current;
  useEffect(() => {
    shown.current = Math.max(shown.current, segments.length);
  }, [segments.length]);
  return { segments, firstNew };
}

export function useThreadOpenedAt(threadId: string): number {
  const opened = useRef({ threadId, at: Date.now() });
  if (opened.current.threadId !== threadId) opened.current = { threadId, at: Date.now() };
  return opened.current.at;
}

export function ConversationalReply({ segments, firstNew, renderSegment, join }: {
  segments: readonly string[];
  firstNew: number;
  renderSegment: (segment: string) => ReactNode;
  /** Each part is a full bot bubble, joined to its neighbours as one group: whether the reply's first and last parts meet the bubbles around the message. */
  join?: BubbleJoin;
}) {
  return (
    <div data-conversational-reply className="flex w-full flex-col items-start gap-1">
      {segments.map((segment, index) => (
        <div
          key={index}
          data-reply-segment
          dir="auto"
          className={cn(
            SIMPLE_BOT_BUBBLE, "w-fit max-w-full [overflow-wrap:anywhere]",
            joinedCorners("start", { above: index > 0 || Boolean(join?.above), below: index < segments.length - 1 || Boolean(join?.below) }),
            index >= firstNew && "reply-bubble-in",
          )}
        >
          {renderSegment(segment)}
        </div>
      ))}
    </div>
  );
}

export function QuickModelNote({ model }: { model: string }) {
  return <div data-quick-model className="mt-1 text-[11px] text-ink-tertiary">{t("chat.quickModel", { model })}</div>;
}
