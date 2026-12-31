import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Archive, Pencil, Star, Trash2 } from "../icons";

import { cn } from "@/lib/cn";
import { conversationLabel, type BotConversation } from "@/lib/bot-conversations";
import { t } from "@/lib/i18n";
import { nextRename } from "@/lib/rename";
import { useLongPress } from "@/mobile/ContextMenu";
import { askConfirm } from "./ConfirmDialog";
import { MENU_ITEM, MENU_SHEET } from "./menu-recipe";
import { useHeldMenuMotion } from "./MenuMotion";
import { stampClock, threadUpdatedLabel, useRelativeNow } from "./SidebarThreadRow";

interface ConversationRowsProps {
  conversations: readonly BotConversation[];
  /** "menu" rows are the switcher's menu items; "list" rows sit in the bot panel. */
  kind: "menu" | "list";
  onOpen(threadId: string): void;
  /** Absent for a person who can only read the bot. */
  onSetMain?: (threadId: string) => void;
  /** Delete was picked in a row's menu; absent for a person who can only read the bot. */
  onDelete?: (conversation: BotConversation) => void;
  /** A new title typed in place of a row's name; absent where rows are not renamed. */
  onRename?: (threadId: string, title: string) => void;
  /** Archive was picked in a row's menu; absent where rows are not archived. */
  onArchive?: (threadId: string) => void;
}

const ROW_MENU_WIDTH = 220;

/** Asks before a conversation and its messages go; true once the person confirms. */
export function confirmConversationDelete(conversation: Pick<BotConversation, "main" | "title">): Promise<boolean> {
  return askConfirm({
    title: t("chat.conversations.deleteConfirm"),
    body: t("confirm.threadDelete", { title: conversationLabel(conversation) }),
    confirmLabel: t("chat.conversations.delete"),
    tone: "danger",
  });
}

/** One conversation per row, its title and how long ago it moved, the same in the header switcher and the bot panel. The
 * main chat wears a filled star; any other row offers that star to make it main. A row's ⋯ (a hold on a touch screen)
 * offers Rename and Archive where the list allows them, and Delete. */
export function ConversationRows({ conversations, kind, onOpen, onSetMain, onDelete, onRename, onArchive }: ConversationRowsProps) {
  const now = useRelativeNow();
  return (
    <>
      {conversations.map((conversation) => (
        <ConversationRow key={conversation.threadId} conversation={conversation} menu={kind === "menu"} now={now} onOpen={onOpen} onSetMain={onSetMain} onDelete={onDelete} onRename={onRename} onArchive={onArchive} />
      ))}
    </>
  );
}

function ConversationRow({ conversation, menu, now, onOpen, onSetMain, onDelete, onRename, onArchive }: {
  conversation: BotConversation;
  menu: boolean;
  now: number;
  onOpen(threadId: string): void;
  onSetMain?: (threadId: string) => void;
  onDelete?: (conversation: BotConversation) => void;
  onRename?: (threadId: string, title: string) => void;
  onArchive?: (threadId: string) => void;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const rowMenuRef = useRef<HTMLDivElement>(null);
  const [rowMenu, setRowMenu] = useState<{ left: number; top: number } | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const rename = !conversation.main && !conversation.shared ? onRename : undefined;
  const archive = !conversation.main ? onArchive : undefined;
  const hasMenu = Boolean(onDelete || rename || archive);
  const rowMenuMotion = useHeldMenuMotion(rowMenu);
  const label = conversationLabel(conversation);
  const stamped = stampClock(conversation.at, now);
  const ago = conversation.at > 0 ? threadUpdatedLabel(conversation.at, stamped ?? now) : "";

  const openRowMenu = () => {
    const rect = rowRef.current?.getBoundingClientRect();
    if (!rect) return;
    setRowMenu({ left: Math.max(8, Math.min(rect.right - ROW_MENU_WIDTH, window.innerWidth - ROW_MENU_WIDTH - 8)), top: rect.bottom + 4 });
  };
  useLongPress(openRef, openRowMenu, hasMenu);
  const commitRename = () => {
    if (draft === null) return;
    const title = nextRename(conversation.title, draft);
    setDraft(null);
    if (title && rename) rename(conversation.threadId, title);
  };

  useEffect(() => {
    if (!rowMenu) return;
    rowMenuRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rowMenuRef.current?.contains(event.target)) setRowMenu(null);
    };
    window.addEventListener("pointerdown", outside);
    return () => window.removeEventListener("pointerdown", outside);
  }, [rowMenu]);
  useEffect(() => {
    const el = rowMenuRef.current;
    if (!rowMenu || !el) return;
    const fits = window.innerHeight - el.offsetHeight - 8;
    const above = (rowRef.current?.getBoundingClientRect().top ?? 0) - el.offsetHeight - 4;
    if (rowMenu.top > fits) setRowMenu((current) => (current ? { ...current, top: Math.max(8, above) } : current));
  }, [rowMenu]);

  return (
    <div
      ref={rowRef}
      role={menu ? "none" : "listitem"}
      data-conversation={conversation.threadId}
      data-conversation-main={conversation.main ? "" : undefined}
      className={cn("group/conversation relative flex min-h-[34px] items-center rounded-[10px] hover:bg-ink/[0.06] has-[:focus-visible]:bg-ink/[0.06]", (conversation.current || rowMenu) && "bg-ink/[0.05]")}
    >
      {draft !== null ? (
        <input
          autoFocus
          value={draft}
          maxLength={80}
          aria-label={t("chat.conversations.rename")}
          data-conversation-rename=""
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitRename}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") { event.preventDefault(); commitRename(); }
            if (event.key === "Escape") { event.preventDefault(); setDraft(null); }
          }}
          className="min-h-[34px] min-w-0 flex-1 rounded-[10px] bg-transparent py-1 pl-2 pr-1 text-[13px] leading-[18px] text-ink outline-none ring-2 ring-focus touch:min-h-11"
        />
      ) : <button
        ref={openRef}
        type="button"
        role={menu ? "menuitem" : undefined}
        aria-current={conversation.current ? "true" : undefined}
        data-conversation-open=""
        onClick={() => onOpen(conversation.threadId)}
        className={cn(
          "flex min-h-[34px] min-w-0 flex-1 items-center gap-2 rounded-[10px] py-1 pl-2 pr-1 text-left text-[13px] leading-[18px] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus touch:min-h-11",
          conversation.current && "font-medium",
        )}
      >
        <span dir="auto" className="min-w-0 flex-1 truncate">{label}</span>
        {conversation.unread && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />}
        {conversation.unread && <span className="sr-only">{t("sidebar.unread")}</span>}
        {ago && <time className="shrink-0 text-[12px] font-normal leading-4 text-ink-tertiary">{ago}</time>}
      </button>}
      {conversation.main ? (
        <span className="flex size-7 shrink-0 items-center justify-center text-ink-secondary" title={t("chat.conversations.main")}>
          <Star size={13} fill="currentColor" aria-hidden="true" />
        </span>
      ) : onSetMain ? (
        <button
          type="button"
          data-conversation-set-main=""
          aria-label={t("sidebar.bot.simple.setMainThread")}
          title={t("sidebar.bot.simple.setMainThread")}
          onClick={() => onSetMain(conversation.threadId)}
          className={/* taste-ok: the star's existing hover fade, kept as shipped */ "flex size-7 shrink-0 items-center justify-center rounded-full text-ink-secondary opacity-0 transition-opacity duration-100 hover:text-ink focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus group-hover/conversation:opacity-100 touch:size-11 touch:opacity-100"}
        >
          <Star size={13} aria-hidden="true" />
        </button>
      ) : <span className="size-7 shrink-0" aria-hidden="true" />}
      {hasMenu && rowMenuMotion.shown && rowMenuMotion.value && createPortal(
        <div
          ref={rowMenuRef}
          role="menu"
          data-conversation-row-menu=""
          aria-label={t("task.actions", { title: label })}
          style={{ ...rowMenuMotion.value, width: ROW_MENU_WIDTH }}
          className={cn("fixed z-[2147482000]", MENU_SHEET, rowMenuMotion.className)}
          {...rowMenuMotion.exitProps}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key !== "Escape") return;
            event.preventDefault();
            setRowMenu(null);
            openRef.current?.focus();
          }}
        >
          {rename && <button
            type="button"
            role="menuitem"
            data-conversation-rename-item=""
            onClick={() => {
              setRowMenu(null);
              setDraft(conversation.title);
            }}
            className={cn(MENU_ITEM, "text-ink hover:bg-menu-hover")}
          >
            <Pencil size={16} aria-hidden="true" />
            {t("chat.conversations.rename")}
          </button>}
          {archive && <button
            type="button"
            role="menuitem"
            data-conversation-archive=""
            disabled={conversation.busy}
            onClick={() => {
              setRowMenu(null);
              archive(conversation.threadId);
            }}
            className={cn(MENU_ITEM, "text-ink hover:bg-menu-hover disabled:opacity-40")}
          >
            <Archive size={16} aria-hidden="true" />
            {t("chat.conversations.archive")}
          </button>}
          {onDelete && <button
            type="button"
            role="menuitem"
            data-conversation-delete=""
            disabled={conversation.busy}
            onClick={() => {
              setRowMenu(null);
              onDelete(conversation);
            }}
            className={cn(MENU_ITEM, "text-danger hover:bg-menu-hover disabled:opacity-40")}
          >
            <Trash2 size={16} aria-hidden="true" />
            {t("chat.conversations.delete")}
          </button>}
        </div>,
        document.body,
      )}
    </div>
  );
}
