import { formatTranscriptMarkdown } from "@/lib/export-transcript";
import { currentTaskBot, visibleMessages, type Bot, type Group } from "@/state/store";
import { usePlatform } from "./platform";

/** Hands a chat's text to the phone's own share sheet; undefined on a phone without one. */
export function useShareTranscript(chat: { bot: Bot } | { group: Group }): (() => void) | undefined {
  const platform = usePlatform();
  if (!platform.share) return undefined;
  return () => {
    const text = "bot" in chat
      ? formatTranscriptMarkdown({ title: chat.bot.name, messages: visibleMessages(currentTaskBot(chat.bot)), botName: chat.bot.name, isGroup: false })
      : formatTranscriptMarkdown({ title: chat.group.name, messages: chat.group.messages, isGroup: true });
    void platform.share!({ title: "bot" in chat ? chat.bot.name : chat.group.name, text });
  };
}
