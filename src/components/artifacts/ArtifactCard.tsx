import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";
import { useCopyFeedback } from "@/lib/copy-text";
import { t } from "@/lib/i18n";
import type { Message } from "@/state/store";
import { AppWindow, Globe, Link, Lock, Users } from "../../icons";
import { FileKindIcon } from "../bot-panel/FileKindIcon";
import { CopyGlyph } from "../MessageActions";
import { MentionCardButton } from "../MentionCardButton";
import { useRefsOffered } from "@/lib/mention-refs";
import { VersionRun } from "./VersionRun";
import { noteArtifactLanded } from "./artifact-live";
import { mayAutoOpen, useArtifactPanel } from "./panel-state";
import { artifactMetaParts, noteArtifactCard, openArtifactFromChat, peekLines, safeArtifactUrl, shareLabel, type ChatArtifactCard, type ShareLevel } from "./artifact-data";

/** A card drawn this soon after its message was written just arrived; one read back from history did not. */
const ARRIVAL_MS = 10_000;

/** Messages whose artifact already opened by itself, so a remount never opens it again. */
const openedByItself = new Set<string>();

const SHARE_ICON: Record<ShareLevel, typeof Lock> = { private: Lock, invited: Users, link: Link, public: Globe };

/** A doc's opening on its own page tone, headings set apart, fading where the card ends. An app has no picture worth drawing here. */
function Peek({ card }: { card: ChatArtifactCard }) {
  const lines = card.kind === "doc" ? peekLines(card) : [];
  if (!lines.length) return null;
  return (
    <span aria-hidden="true" data-artifact-peek="doc" className="pointer-events-none mx-1 mb-1 block max-h-[118px] overflow-hidden rounded-[14px] bg-app px-3.5 pt-2.5 pb-3 text-[13px] leading-5 [mask-image:linear-gradient(to_bottom,black_60%,transparent)]">
      {lines.map((line, index) => (
        <span key={index} dir="auto" data-peek-heading={line.heading ? "" : undefined} className={cn("block break-words", line.heading ? "truncate font-medium text-ink" : "line-clamp-2 text-ink-secondary", index > 0 && line.heading && "mt-1.5")}>{line.text}</span>
      ))}
    </span>
  );
}

function ShareChip({ level }: { level: ShareLevel }) {
  const Icon = SHARE_ICON[level] ?? Lock;
  return (
    <span data-artifact-share={level} className="inline-flex h-[18px] shrink-0 items-center gap-1 rounded-full bg-ink/[0.05] px-1.5 text-[11px] font-medium leading-4 text-ink-secondary">
      <Icon size={11} aria-hidden="true" />{shareLabel(level)}
    </span>
  );
}

function CopyLinkButton({ card, url }: { card: ChatArtifactCard; url: string }) {
  const { state, copy } = useCopyFeedback(url);
  const label = state === "copied" ? t("chat.page.copied") : t("artifacts.copyNamed", { title: card.title });
  return (
    <button
      type="button"
      data-artifact-copy={card.id}
      data-copy-state={state}
      aria-label={label}
      title={label}
      onClick={copy}
      className="dusk-press absolute end-3.5 top-3.5 inline-flex size-8 items-center justify-center rounded-full text-ink/[0.66] transition-[background-color,color] duration-(--dusk-duration-normal) ease-(--dusk-ease-out) hover:bg-ink/[0.06] hover:text-ink"
    >
      <CopyGlyph state={state} />
    </button>
  );
}

/** An app or doc the bot made, in the chat: its name, its run of versions, who can see it, a doc's opening, Open and Copy link. Neither starts a turn. */
export function ArtifactCard({ message, threadId, botId }: { message: Message; threadId?: string; botId?: string }) {
  const [arrived] = useState(() => Math.abs(Date.now() - message.at) < ARRIVAL_MS);
  const refsOffered = useRefsOffered().refs;
  const mentionable = Boolean(threadId) && refsOffered;
  const panel = useArtifactPanel().open;
  const card = message.artifact;
  const owner = botId ?? message.from?.botId;
  const from = { ...(owner ? { botId: owner } : {}), ...(threadId ? { threadId } : {}) };
  // a new artifact from the bot opens beside the chat by itself, unless the person closed the panel in this conversation
  useEffect(() => {
    if (card && arrived) noteArtifactLanded({ card, messageId: message.id, ...from });
    if (!card || !arrived || openedByItself.has(message.id) || !mayAutoOpen(threadId, message.at, card.id)) return;
    openedByItself.add(message.id);
    void openArtifactFromChat(card, from);
  }, []);
  if (!card) return null;
  const url = safeArtifactUrl(card.url);
  noteArtifactCard(card, from);
  const viewing = panel?.id === card.id && panel.version === card.version;
  return (
    <div data-artifact-arrived={arrived ? "" : undefined} className="@container relative w-full max-w-md">
      <button
        type="button"
        data-artifact-card={card.id}
        onClick={() => void openArtifactFromChat(card, from)}
        aria-current={viewing ? "true" : undefined}
        aria-label={t("artifacts.openNamed", { title: card.title })}
        className="dusk-press-soft group block w-full max-w-md cursor-pointer rounded-[18px] bg-(--chat-card) p-1 text-start transition-[background-color] duration-(--dusk-duration-normal) ease-(--dusk-ease-out) hover:bg-[color-mix(in_srgb,var(--chat-card),var(--color-ink)_3%)]"
      >
        <span className="flex min-w-0 items-start gap-2.5 px-2.5 py-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-ink/[0.05] text-ink-secondary">
            {card.kind === "app" ? <AppWindow size={18} aria-hidden="true" /> : <FileKindIcon name="page.md" />}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span dir="auto" data-artifact-title className="line-clamp-2 max-w-full self-start break-words text-[14px] font-medium leading-5 text-ink">{card.title}</span>
            <span data-artifact-meta className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <VersionRun count={card.version} max={12} className="me-0.5 @max-[25rem]:hidden" />
              <span className="min-w-0 truncate text-[12px] leading-[18px] text-ink-tertiary">{artifactMetaParts(card).map((part, index) => (
                <span key={index} data-artifact-meta-spare={part.spare ? "" : undefined} className={part.spare ? "@max-[25rem]:hidden" : undefined}>{index > 0 && " · "}{part.text}</span>
              ))}</span>
              <ShareChip level={card.share} />
            </span>
            {card.note && <span dir="auto" data-artifact-note="" className="mt-0.5 line-clamp-1 text-[12px] leading-[18px] text-ink-secondary">{card.note}</span>}
          </span>
          <span data-artifact-open={viewing ? "viewing" : "open"} className={cn("mt-1 inline-grid h-7 shrink-0 items-center rounded-full px-3 text-[13px] font-medium leading-5 transition-[background-color,color] duration-(--dusk-duration-normal) ease-(--dusk-ease-out)", viewing ? "bg-accent/[0.12] text-accent-text" : "bg-ink/[0.07] text-ink group-hover:bg-ink/[0.11]")}>
            <span aria-hidden="true" className="invisible col-start-1 row-start-1">{t("artifacts.viewing")}</span>
            <span className="col-start-1 row-start-1 text-center">{viewing ? t("artifacts.viewing") : t("documents.open")}</span>
          </span>
          {url && <span aria-hidden="true" className="size-8 shrink-0" />}
          {mentionable && <span aria-hidden="true" className="size-8 shrink-0" />}
        </span>
        <Peek card={card} />
      </button>
      {url && <CopyLinkButton card={card} url={url} />}
      {mentionable && threadId && <MentionCardButton threadId={threadId} value={{ kind: "artifact", id: card.id, label: card.title }} className={url ? "end-12" : "end-3.5"} />}
    </div>
  );
}
