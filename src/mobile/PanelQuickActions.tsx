import type { ReactNode } from "react";
import { PanelShareMenu } from "@/components/bot-panel/PanelShareMenu";
import { requestChatFind } from "@/lib/chat-find";
import { t } from "@/lib/i18n";
import { useStore, type Bot, type Group } from "@/state/store";
import { Monitor, Search, Share } from "../icons";
import { QuickTileFace, quickTileCls } from "./QuickTile";
import { useShareTranscript } from "./share-transcript";

/** What a person opens a bot's or a room's settings for most, as tiles under its name: its computer, a search of the
 * chat behind the page, and sharing that chat. */
function QuickActions({ threadId, live = false, onComputer, onClose, children }: ActionsProps & { threadId: string; live?: boolean; children: ReactNode }) {
  const computer = t("mobile.chat.computer");
  return (
    <div data-panel-quick-actions="" className="flex gap-2 pb-6 pt-2">
      <button type="button" data-quick-action="computer" aria-label={live ? `${computer}, ${t("place.live")}` : undefined} onClick={onComputer} className={quickTileCls}>
        <QuickTileFace icon={Monitor} label={computer} />
        {live && <span aria-hidden className="absolute right-3 top-3 size-2 rounded-full bg-success" />}
      </button>
      <button type="button" data-quick-action="find" onClick={() => { onClose(); requestChatFind(threadId); }} className={quickTileCls}>
        <QuickTileFace icon={Search} label={t("mobile.chat.find")} />
      </button>
      {children}
    </div>
  );
}

interface ActionsProps { onComputer: () => void; onClose: () => void }

export function BotQuickActions({ bot, ...actions }: ActionsProps & { bot: Bot }) {
  const { state } = useStore();
  const share = useShareTranscript({ bot });
  return (
    <QuickActions {...actions} threadId={bot.threadId} live={Boolean(bot.busy || state.computerControl[bot.id]?.held)}>
      <PanelShareMenu bot={bot} tile onShareChat={share} />
    </QuickActions>
  );
}

export function RoomQuickActions({ group, ...actions }: ActionsProps & { group: Group }) {
  const share = useShareTranscript({ group });
  return (
    <QuickActions {...actions} threadId={group.threadId}>
      {share && (
        <button type="button" data-quick-action="share" disabled={group.messages.length === 0} onClick={share} className={quickTileCls}>
          <QuickTileFace icon={Share} label={t("chat.export.heading")} />
        </button>
      )}
    </QuickActions>
  );
}
