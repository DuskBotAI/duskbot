import { useMemo } from "react";

import { t } from "@/lib/i18n";
import { openSettings } from "@/lib/open-settings";
import { useStore, visibleMessages, type Bot, type Message } from "@/state/store";
import { AppWindow, Atom, FileText } from "../../icons";
import { ActionRow, shortAge } from "../bot-panel/LibraryTab";
import { Card, LabelAction } from "../ListRows";
import { openArtifactFromChat, type ChatArtifactCard } from "./artifact-data";

const PREVIEW = 3;
const KIND_ICON = { pm: FileText, html: AppWindow, jsx: Atom } as const;

/** The artifacts the bot made in this conversation, newest first, each once at its latest version. */
export function conversationArtifacts(messages: readonly Message[]): Array<{ card: ChatArtifactCard; at: number }> {
  const seen = new Set<string>();
  const out: Array<{ card: ChatArtifactCard; at: number }> = [];
  for (const message of [...messages].reverse()) {
    const card = message.artifact;
    if (!card || seen.has(card.id)) continue;
    seen.add(card.id);
    out.push({ card, at: message.at });
  }
  return out;
}

/** The Advanced tab's Artifacts line, in the Library's own rows: shown only once the bot made one; View all opens Settings' Artifacts. */
export function ArtifactsSection({ bot }: { bot: Bot }) {
  const { dispatch } = useStore();
  const entries = useMemo(() => conversationArtifacts(visibleMessages(bot)), [bot]);
  if (entries.length === 0) return null;
  const now = Date.now();
  return (
    <Card
      label={t("settings.pane.artifacts")}
      anchor="artifacts"
      action={<LabelAction data-panel-page="artifacts" onClick={() => dispatch(openSettings("artifacts"))}>{t("artifacts.section.viewAll")}</LabelAction>}
    >
      {entries.slice(0, PREVIEW).map(({ card, at }) => {
        const Icon = KIND_ICON[card.format] ?? FileText;
        return (
          <div key={card.id} className="flex min-w-0 flex-col justify-center">
            <ActionRow data-panel-row="artifact" name={card.title} lead={<Icon size={16} aria-hidden="true" />} age={shortAge(at, now)} onClick={() => void openArtifactFromChat(card, { botId: bot.id, threadId: bot.threadId })} />
          </div>
        );
      })}
    </Card>
  );
}
