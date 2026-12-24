import { useState } from "react";

import { cn } from "@/lib/cn";
import { phoneBridge } from "@/lib/phone-bridge";
import { t } from "@/lib/i18n";
import { useStore, type Message } from "@/state/store";
import { Download, LoaderCircle, RotateCcw } from "../../icons";
import { openBotSettingsPage } from "../bot-panel/panel-link";
import { FileKindIcon } from "../bot-panel/FileKindIcon";
import { MentionCardButton } from "../MentionCardButton";
import { DocumentPage } from "./DocumentPage";
import { documentApi, documentShapeLine, downloadDocument, glyphName, setOpenDocument, type ChatDocumentCard } from "./document-data";

/** The card's peek at the file: the top of the page, fading out where the card ends. Spans only, inside the button. */
function Peek({ card }: { card: ChatDocumentCard }) {
  if (card.kind === "markdown" && card.lines?.length) {
    return (
      <span aria-hidden="true" data-document-peek="markdown" className={cn(PEEK, "block px-3 py-2")}>
        {card.lines.map((line, index) => (
          <span key={index} dir="auto" className={cn("block truncate", index === 0 ? "text-ink" : "text-ink-secondary")}>{line}</span>
        ))}
      </span>
    );
  }
  if (card.kind === "sheet" && card.grid?.length) {
    const columns = Math.max(1, card.grid[0]?.length ?? 1);
    return (
      <span aria-hidden="true" data-document-peek="sheet" className={cn(PEEK, "grid text-[12px] leading-[26px] tabular-nums")} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {card.grid.map((row, at) => row.map((cell, index) => (
          <span key={`${at}:${index}`} className={cn("truncate px-3", at === 0 ? "font-medium text-ink-secondary" : "text-ink shadow-[inset_0_0.5px_0_color-mix(in_srgb,var(--color-ink)_8%,transparent)]")}>{cell}</span>
        )))}
      </span>
    );
  }
  return null;
}

const PEEK =
  "pointer-events-none mx-1 mb-1 max-h-[108px] overflow-hidden rounded-[12px] bg-ink/[0.035] text-[13px] leading-5 [mask-image:linear-gradient(to_bottom,black_55%,transparent)]";

function DownloadButton({ card }: { card: ChatDocumentCard }) {
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const download = async () => {
    setState("saving");
    try {
      await downloadDocument(await documentApi.get(card.botId, card.id));
      setState("idle");
    } catch (error) {
      console.warn("document download failed", error);
      setState("failed");
    }
  };
  const label = state === "failed" ? t("documents.error.load") : t("attach.downloadAria", { name: card.title });
  return (
    <button
      type="button"
      data-document-download={card.id}
      aria-label={label}
      title={label}
      disabled={state === "saving"}
      onClick={() => void download()}
      className="absolute end-3.5 top-3.5 inline-flex size-8 items-center justify-center rounded-full text-ink/[0.66] transition-[background-color,color] duration-[120ms] hover:bg-ink/[0.06] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-wait"
    >
      {state === "saving" ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
        : state === "failed" ? <RotateCcw size={14} className="text-danger" aria-hidden="true" />
          : <Download size={14} aria-hidden="true" />}
    </button>
  );
}

/** A document the bot made, in the chat: its name, what it is, a peek at the top, Open, which shows it in the bot's panel
 * to read and edit, and a download. Neither starts a turn. */
export function DocumentCard({ message, threadId }: { message: Message; threadId?: string }) {
  const { dispatch, state } = useStore();
  const refsOffered = Boolean(state?.config?.references);
  const mentionable = Boolean(threadId) && refsOffered;
  const card = message.document;
  if (!card) return null;
  const open = () => {
    setOpenDocument({ botId: card.botId, id: card.id });
    const phone = phoneBridge();
    const bot = phone && state.bots.find((entry) => entry.id === card.botId);
    if (phone && bot) {
      phone.haptic("light");
      phone.view({ kind: "page", title: card.title, body: <div className="px-3 pb-6"><DocumentPage bot={bot} /></div> });
      return;
    }
    openBotSettingsPage(dispatch, card.botId, "document");
  };
  const shape = documentShapeLine(card);
  return (
    <div className="relative w-full max-w-md">
      <button
        type="button"
        data-document-card={card.id}
        onClick={open}
        aria-label={t("documents.openNamed", { title: card.title })}
        className="dusk-press-soft group block w-full max-w-md cursor-pointer rounded-[18px] bg-(--chat-card) p-1 text-start transition-[background-color] duration-150 ease-out hover:bg-[color-mix(in_srgb,var(--chat-card),var(--color-ink)_3%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <span className="flex min-w-0 items-center gap-2.5 px-2.5 py-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-ink/[0.05]"><FileKindIcon name={glyphName(card.kind)} /></span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span dir="auto" className="truncate text-[14px] font-medium leading-5 text-ink">{card.title}</span>
            <span className="truncate text-[12px] leading-[18px] text-ink-tertiary">
              {card.change === "updated" ? `${t("documents.updated")} · ${shape}` : shape}
            </span>
          </span>
          <span className="inline-flex h-7 shrink-0 items-center rounded-full bg-ink/[0.07] px-3 text-[13px] font-medium leading-5 text-ink transition-[background-color] duration-150 ease-out group-hover:bg-ink/[0.11]">
            {t("documents.open")}
          </span>
          <span aria-hidden="true" className="size-8 shrink-0" />
          {mentionable && <span aria-hidden="true" className="size-8 shrink-0" />}
        </span>
        <Peek card={card} />
      </button>
      <DownloadButton card={card} />
      {mentionable && threadId && <MentionCardButton threadId={threadId} value={{ kind: "document", id: card.id, botId: card.botId, label: card.title }} className="end-12" />}
    </div>
  );
}
