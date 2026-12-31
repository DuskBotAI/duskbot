import { useState } from "react";
import { Plus, Search } from "../../icons";

import { botConversations, CONVERSATION_SEARCH_FROM, filterConversations, setMainConversation, type BotConversation } from "@/lib/bot-conversations";
import { t } from "@/lib/i18n";
import { onePagePanel } from "@/lib/store-app";
import { usePhoneLayout } from "@/lib/use-media-query";
import { useStore, type Bot } from "@/state/store";
import { openBotThread } from "@/state/thread-navigation";
import { confirmConversationDelete, ConversationRows } from "../ConversationRows";
import { Card, LabelAction, NavRow } from "./rows";

const SHOWN = 5;

export interface ConversationsListProps {
  /** Named in the search placeholder: the bot's or the room's. */
  name: string;
  conversations: readonly BotConversation[];
  onOpen: (threadId: string) => void;
  onSetMain?: (threadId: string) => void;
  onRename?: (threadId: string, title: string) => void;
  onArchive?: (threadId: string) => void;
  onDelete?: (conversation: BotConversation) => void;
  /** Starts another conversation, from a row under the rest. */
  onNew?: () => void;
}

/** A bot's or a room's conversations as the panel's card lists them: search, the newest few, then the rest. Absent with
 * one conversation, where the chat itself is the whole list, unless another can be started from here. */
export function ConversationsList({ name, conversations, onOpen, onSetMain, onRename, onArchive, onDelete, onNew }: ConversationsListProps) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const start = onNew && <NavRow data-panel-row="new-conversation" drill={false} icon={Plus} title={t("botPanel.conversations.new")} onClick={onNew} />;
  if (conversations.length < 2) return start ? <Card anchor="conversations-list">{start}</Card> : null;
  const searchable = conversations.length >= CONVERSATION_SEARCH_FROM;
  const needle = searchable ? query.trim() : "";
  const hidden = needle ? 0 : Math.max(0, conversations.length - SHOWN);
  const listed = needle ? filterConversations(conversations, needle)
    : expanded || !hidden ? conversations : conversations.filter((entry, index) => index < SHOWN || entry.current);
  const more = conversations.length - listed.length;
  return (
    <Card
      label={t("botPanel.conversations.title")}
      anchor="conversations-list"
      action={hidden > 0 ? (
        <LabelAction data-panel-action="conversations-more" onClick={() => setExpanded((value) => !value)}>
          {expanded ? t("botPanel.conversations.showFewer") : t("botPanel.conversations.showMore", { count: more || hidden })}
        </LabelAction>
      ) : undefined}
    >
      {searchable && (
        <label className="mb-1 flex h-8 shrink-0 items-center gap-2 border-b-[0.5px] border-edge px-2 text-ink-tertiary focus-within:border-focus focus-within:text-ink-secondary touch:h-10">
          <Search size={14} aria-hidden="true" className="shrink-0" />
          <input
            type="search"
            data-conversations-query=""
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && needle && listed.length === 1) { event.preventDefault(); onOpen(listed[0]!.threadId); return; }
              if (event.key !== "Escape" || !query) return;
              event.preventDefault();
              event.stopPropagation();
              setQuery("");
            }}
            placeholder={t("botPanel.conversations.search")}
            aria-label={t("botPanel.conversations.searchPlaceholder", { name })}
            className="h-full w-full min-w-0 appearance-none bg-transparent text-[13px] leading-[18px] text-ink placeholder:text-ink-tertiary focus-visible:outline-none [&::-webkit-search-cancel-button]:appearance-none"
          />
        </label>
      )}
      {needle && listed.length === 0 && <p className="px-2 py-2 text-[13px] text-ink-secondary">{t("botPanel.ui.taskNoMatch", { query: needle })}</p>}
      <div role="list" aria-label={t("botPanel.conversations.title")} className={onePagePanel() ? "contents" : "flex flex-col gap-0.5"}>
        <ConversationRows
          kind="list"
          conversations={listed}
          onOpen={onOpen}
          onSetMain={onSetMain}
          onRename={onRename}
          onArchive={onArchive}
          onDelete={onDelete}
        />
      </div>
      {start}
    </Card>
  );
}

/** The bot's conversations in its panel, once it has more than one: the same rows as the header switcher. */
export function ConversationsCard({ bot }: { bot: Bot }) {
  const { dispatch } = useStore();
  const phone = usePhoneLayout();
  const readOnly = bot.yourAccess === "view";
  const close = () => dispatch({ type: "toggleSettings", open: false });
  return (
    <ConversationsList
      name={bot.name}
      conversations={botConversations(bot)}
      onOpen={(threadId) => {
        if (threadId !== bot.threadId) openBotThread(dispatch, bot, threadId);
        if (phone) close();
      }}
      onSetMain={readOnly ? undefined : (threadId) => setMainConversation(dispatch, bot.id, threadId)}
      onRename={readOnly ? undefined : (threadId, title) => dispatch({ type: "renameTask", botId: bot.id, threadId, title })}
      onArchive={readOnly ? undefined : (threadId) => dispatch({ type: "updateTask", botId: bot.id, threadId, patch: { archivedAt: Date.now() } })}
      onDelete={readOnly ? undefined : (conversation) => void confirmConversationDelete(conversation).then((confirmed) => {
        if (confirmed) dispatch({ type: "deleteTask", botId: bot.id, threadId: conversation.threadId });
      })}
      onNew={onePagePanel() ? () => { dispatch({ type: "newTask", botId: bot.id }); close(); } : undefined}
    />
  );
}
