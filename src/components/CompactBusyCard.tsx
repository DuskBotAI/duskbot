import { useEffect } from "react";
import { clearCompactRefusal, useCompactRefused } from "@/lib/compact-busy";
import { t } from "@/lib/i18n";
import { useStore, type Bot } from "@/state/store";
import { CARD_ACTION, ChatErrorCard } from "./ChatErrorBanner";

export /** /compact sent while a reply runs: it waits for no one, so the card says why and offers the Stop that frees it. */
function CompactBusyCard({ bot }: { bot: Bot }) {
  const { dispatch } = useStore();
  const refused = useCompactRefused(bot.threadId);
  const busy = Boolean(bot.busy);
  useEffect(() => { if (!busy) clearCompactRefusal(bot.threadId); }, [busy, bot.threadId]);
  if (!refused || !busy) return null;
  return (
    <div className="mb-2 w-full px-5" data-compact-busy="">
      <ChatErrorCard
        tone="warning"
        title={t("chat.compacted.busyTitle", { name: bot.name })}
        onDismiss={() => clearCompactRefusal(bot.threadId)}
        actions={<button type="button" className={CARD_ACTION} onClick={() => { dispatch({ type: "interrupt", botId: bot.id, threadId: bot.threadId }); clearCompactRefusal(bot.threadId); }}>{t("chat.stop")}</button>}
      >
        <span className="block text-ink-secondary">{t("chat.compacted.busy")}</span>
      </ChatErrorCard>
    </div>
  );
}
