import { Fragment, useContext, type CSSProperties, type ReactNode } from "react";
import { mentionClassName, mentionRanges, type MentionBot, type MentionPeer, type MentionPerson } from "@/lib/mentions";
import { linkRanges } from "@/lib/link-ranges";
import { openBot } from "@/state/thread-navigation";
import { StoreRefContext } from "@/state/store-ref-context";
import { BotAvatar } from "./Avatar";

/** A bot mention as a chip: the bot's face and name in its colour. With `opens`, a click opens that bot's chat. */
export function MentionChip({ bot, opens = true }: { bot: MentionBot; opens?: boolean }) {
  const store = useContext(StoreRefContext);
  const className = "mention-highlight bot-identity mention-chip";
  const body = <>
    <BotAvatar bot={bot} size={16} animated={false} label="" />
    <span className="mention-chip-at">@</span>{bot.name}
  </>;
  if (!opens || !store || !bot.id) return <span className={className} data-bot-color={bot.color}>{body}</span>;
  const open = () => {
    const found = store.state().bots.find((one) => one.id === bot.id);
    if (found) openBot(store.dispatch, found);
  };
  return <button type="button" className={className} data-bot-color={bot.color} onClick={open}>{body}</button>;
}

/** The "@" of a bot mention in the composer's mirror, drawn as the bot's face. The glyph stays in the text, unseen, so the
 * field's caret keeps its place. The face is no wider than the "@" (about 12.7px at a 14px font), so it never paints past
 * the field's edge. */
function MentionAt({ bot }: { bot: MentionBot }) {
  return (
    <span className="mention-at">
      @<span className="mention-at-face" aria-hidden="true"><BotAvatar bot={bot} size={12} animated={false} label="" /></span>
    </span>
  );
}

/**
 * `links` marks web addresses as link pills: "highlight" paints them only (the composer's mirror, which sits under the
 * real field and must never change the text's layout), "open" makes each one a link that opens outside the app.
 * `hoverStart` is where the address under the pointer starts, so the composer can show its box.
 */
export function MentionText({ text, peers, everyone = false, person, links, hoverStart, command, chips = true }: {
  text: string; peers: readonly MentionPeer[]; everyone?: boolean; person?: MentionPerson; links?: "highlight" | "open";
  hoverStart?: number | null;
  /** The composer's slash command at the start of the text: painted in `color`, the text itself unchanged. */
  command?: { end: number; color: string };
  /** Bot mentions as chips. The composer's mirror draws each one's face over its "@" instead, keeping every glyph under the field's caret. */
  chips?: boolean;
}) {
  const addresses = links ? linkRanges(text) : [];
  // a name inside an address is part of the address, not a mention
  const mentions = mentionRanges(text, peers, everyone, person)
    .filter((range) => !addresses.some((link) => range.start < link.end && link.start < range.end));
  const ranges = [
    ...(command ? [{ start: 0, end: command.end, command: command.color }] : []),
    ...addresses.map((link) => ({ ...link, link: true as const })), ...mentions,
  ].sort((a, b) => a.start - b.start);
  let end = 0;
  const parts = ranges.map((range) => {
    const prefix = text.slice(end, range.start);
    end = range.end;
    const value = text.slice(range.start, range.end);
    let node: ReactNode;
    if ("command" in range) {
      node = <span className="slash-command" data-text={value} style={{ "--slash-color": range.command } as CSSProperties}>{value}</span>;
    } else if ("link" in range) {
      node = links === "open"
        ? <a href={range.href} target="_blank" rel="noreferrer" dir="ltr" className="link-pill">{value}</a>
        : <span className="link-pill" data-link-start={range.start} data-link-end={range.end} data-href={range.href}
          data-hover={hoverStart === range.start ? "" : undefined}>{value}</span>;
    } else {
      node = !range.bot ? <span className={mentionClassName(range)}>{value}</span>
        : chips ? <MentionChip bot={range.bot} />
        : <span className={mentionClassName(range)} data-bot-color={range.bot.color}><MentionAt bot={range.bot} />{value.slice(1)}</span>;
    }
    return <Fragment key={range.start}>{prefix}{node}</Fragment>;
  });
  return <>{parts}{text.slice(end)}</>;
}
