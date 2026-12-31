import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, Monitor, Settings } from "../icons";
import { useStore, type Bot, type Group } from "@/state/store";
import { ChatView } from "@/components/ChatView";
import { GroupView } from "@/components/GroupView";
import { BotAvatar } from "@/components/Avatar";
import { GroupAvatar } from "@/components/GroupAvatar";
import { botConversations, conversationLabel } from "@/lib/bot-conversations";
import { ConversationSwitcher } from "@/components/ConversationSwitcher";
import { t } from "@/lib/i18n";
import { BackGlyph, RoundButton } from "./RoundButton";
import { ConnectionPill, useLiveConnection } from "./connection/ConnectionProblem";
import { useSteadyNotice } from "./connection/connection-notice";
import { AndroidChatTitle } from "./AndroidChatTitle";
import { PhoneChatMenu } from "./PhoneChatMenu";
import { usePlatform } from "./platform";
import { installMessageTimes } from "./message-times";
import { installSwipeReply } from "./swipe-reply";
import { BAR_RANK, useNativeBar } from "./chrome";
import { useNavLeaving } from "./NavStack";

const PRESS_CLICK_MS = 1000;

/** The shared chat, with floating glass nav in place of its header row: back, the bot's pill (its profile) centred,
 * and the computer. The shared header keeps its height under the nav, so the transcript starts where it always does. */
export function ChatScreen({ bot, group, members, onBack, onProfile, onComputer, split = false }: {
  bot?: Bot;
  group?: Group;
  members: Bot[];
  onBack: () => void;
  onProfile: () => void;
  onComputer: () => void;
  /** Beside the chat list: no way back, and the list's bar stays on screen. */
  split?: boolean;
}) {
  const { state } = useStore();
  const name = group?.name ?? bot?.name ?? "";
  // a bot with a second conversation names the one on screen beside its name, the main chat included
  const conversations = bot && !group ? botConversations(bot) : [];
  const crumb = conversations.length > 1 ? conversationLabel(conversations.find((entry) => entry.current) ?? { main: true, title: "" }) : null;
  const [switching, setSwitching] = useState(false);
  const pillAnchor = useRef<HTMLDivElement>(null);
  const crumbButton = useRef<HTMLButtonElement>(null);
  const closeSwitcher = useCallback((restoreFocus: boolean) => {
    setSwitching(false);
    if (restoreFocus) crumbButton.current?.focus();
  }, []);
  const live = Boolean(bot && (bot.busy || state.computerControl[bot.id]?.held));
  const link = useLiveConnection();
  const linkNotice = useSteadyNotice(link.notice === "reconnecting" ? null : link.notice);
  const leaving = useNavLeaving();
  useNativeBar(BAR_RANK.chat, leaving || split ? null : "none", {});
  const pressedAt = useRef(-Infinity);
  // the sheet rises as the finger lands, not when it lifts; the click that follows (or a key, or the native pill's tap
  // over the glass bridge) opens it only when the press did not
  const profilePress = {
    onPointerDown: (event: { button: number }) => { if (event.button === 0) { pressedAt.current = performance.now(); onProfile(); } },
    onClick: () => { if (performance.now() - pressedAt.current > PRESS_CLICK_MS) onProfile(); },
  };
  // the native glass header draws back, title and computer only, from where these sit on the page
  const { glass, kind } = usePlatform();
  const android = kind === "android";
  const more = Boolean(bot && !group && !glass && !android);
  const settingsLabel = t("room.panel.openAria", { name });
  const chatRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chat = chatRef.current;
    if (!chat) return;
    const stopTimes = installMessageTimes(chat);
    const stopReply = installSwipeReply(chat, glass);
    return () => { stopTimes(); stopReply(); };
  }, [glass]);
  return (
    <div ref={chatRef} data-mobile-chat className="relative flex h-full flex-col">
      {group ? <GroupView key={group.id} group={group} /> : bot ? <ChatView bot={bot} /> : null}
      <div aria-hidden className="m-edge-top z-[29] h-[calc(var(--m-safe-top)+16px)]" />
      <nav
        aria-label={t("mobile.chat.nav", { name })}
        data-glass-nav=""
        className={`pointer-events-none absolute inset-x-0 top-0 z-30 grid items-center pt-[var(--m-safe-top)] ${android ? "grid-cols-[auto_minmax(0,1fr)_auto] px-1" : `gap-2 px-4 ${more ? "grid-cols-[minmax(44px,1fr)_minmax(0,auto)_minmax(96px,1fr)]" : "grid-cols-[1fr_auto_1fr]"}`}`}
      >
        {split ? <span aria-hidden /> : (
          <RoundButton floating glass size={android ? 48 : 44} data-glass="back" label={t("mobile.chat.back")} onClick={onBack} className="pointer-events-auto">
            <BackGlyph size={22} strokeWidth={2} />
          </RoundButton>
        )}
        <div ref={pillAnchor} className="relative flex min-w-0 justify-center">
          {android ? (
            <AndroidChatTitle
              name={name}
              face={group ? <GroupAvatar members={members} size={40} /> : bot && <BotAvatar bot={bot} size={40} state="idle" animated={false} />}
              label={settingsLabel}
              conversation={crumb}
              press={profilePress}
            />
          ) : crumb && !glass && bot ? (
            <div data-glass="title" data-phone-crumb-pill="" className="m-glass pointer-events-auto flex h-11 min-w-0 max-w-[calc(100vw-136px)] items-center rounded-full text-ink">
              <button
                type="button"
                {...profilePress}
                aria-label={t("mobile.chat.openProfile", { name })}
                className="mobile-press flex h-full min-w-0 max-w-[55%] shrink-0 items-center gap-2 rounded-full pl-2 pr-0.5 text-left"
              >
                <span data-glass-avatar="" className="flex shrink-0"><BotAvatar bot={bot} size={24} state="idle" animated={false} /></span>
                <span data-glass-name="" className="min-w-0 truncate text-[17px] font-medium">{name}</span>
              </button>
              <ChevronRight size={10} aria-hidden="true" className="ml-1 shrink-0 text-ink/[0.56]" />
              <button
                ref={crumbButton}
                type="button"
                data-chathead-crumb=""
                onClick={() => setSwitching((value) => !value)}
                aria-label={t("chat.conversations.switch", { name: crumb })}
                aria-haspopup="menu"
                aria-expanded={switching}
                className="mobile-press flex h-full min-w-0 items-center rounded-full pl-0.5 pr-2.5 text-left"
              >
                <span data-chathead-conversation="" dir="auto" className="min-w-0 truncate text-[15px] font-medium text-ink-secondary">{crumb}</span>
              </button>
            </div>
          ) : (
          <button
            type="button"
            {...profilePress}
            data-glass="title"
            aria-label={group ? t("room.panel.openAria", { name }) : t("mobile.chat.openProfile", { name })}
            className="mobile-press m-glass pointer-events-auto flex h-11 min-w-0 max-w-[calc(100vw-136px)] items-center gap-2 rounded-full pl-2.5 pr-4 text-ink"
          >
            <span data-glass-avatar="" className="flex shrink-0">
              {group
                ? <GroupAvatar members={members} size={24} />
                : bot && <BotAvatar bot={bot} size={24} state="idle" animated={false} />}
            </span>
            <span data-glass-name="" className="min-w-0 truncate text-[17px] font-medium">{crumb ? `${name} \u203a ${crumb}` : name}</span>
          </button>
          )}
          {bot && crumb && !glass && !android && <ConversationSwitcher bot={bot} open={switching} onClose={closeSwitcher} anchor={pillAnchor} />}
          <ConnectionPill notice={linkNotice} trying={link.trying} onRetry={link.retry} testId="mobile-chat-cloud-status" className="absolute top-[calc(100%+8px)] h-8 px-3" />
        </div>
        <div className="flex justify-end gap-2">
          {more && bot && <PhoneChatMenu bot={bot} />}
          {android ? (
            <RoundButton floating glass size={48} data-chat-settings="" label={live ? `${settingsLabel}, ${t("place.live")}` : settingsLabel} onClick={onProfile} className="pointer-events-auto">
              <Settings size={22} strokeWidth={1.8} />
              {live && <span aria-hidden className="absolute right-2.5 top-2.5 size-2 rounded-full bg-success" />}
            </RoundButton>
          ) : (
            <RoundButton floating glass data-glass="right" label={live ? `${t("mobile.chat.computer")}, ${t("place.live")}` : t("mobile.chat.computer")} onClick={onComputer} className="pointer-events-auto">
              <Monitor size={19} strokeWidth={1.8} />
              {live && <span aria-hidden data-glass-live="" className="absolute right-2.5 top-2.5 size-2 rounded-full bg-success" />}
            </RoundButton>
          )}
        </div>
      </nav>
    </div>
  );
}
