import { AtSign } from "../icons";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { mentionInComposer } from "@/lib/mention-refs";
import type { MessageRef } from "../../shared/references";

/** A card's @: puts the card's tag in the composer of the chat it sits in, so the next message points at it. */
export function MentionCardButton({ threadId, value, className }: { threadId: string; value: MessageRef; className: string }) {
  const label = t("composer.mention.cardAction", { title: value.label });
  return (
    <button
      type="button"
      data-mention-card={value.kind}
      aria-label={label}
      title={label}
      onClick={() => mentionInComposer(threadId, value)}
      className={cn("dusk-press absolute top-3.5 inline-flex size-8 items-center justify-center rounded-full text-ink/[0.66] transition-[background-color,color] duration-(--dusk-duration-normal) ease-(--dusk-ease-out) hover:bg-ink/[0.06] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus", className)}
    >
      <AtSign size={14} aria-hidden="true" />
    </button>
  );
}
