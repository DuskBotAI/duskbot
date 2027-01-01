import type { HelperFollowupField } from "./helper-followup.ts";
import type { MausColor } from "./wire.ts";

/** Dusk: every person's built-in helper. A new install's first bot (its Chief of Staff too); an existing place or
 * person without one is given one once. It can be renamed and recoloured and hidden from the sidebar;
 * it is deleted or archived only once it is not the Chief of Staff and another bot remains, and is never made again. */
export const DEFAULT_BOT_NAME = "dusk bot";
export const DEFAULT_BOT_COLOR: MausColor = "chrome";

export interface DefaultBotMark {
  /** Team Cloud only: the lowercased email of the member this Dusk belongs to. Absent: the place's own. */
  person?: string;
}

export interface DefaultBotFields {
  /** This bot is its place's (or, on a Team Cloud, its member's) Dusk. Deleted or archived only while it is not the
   * Chief of Staff and another bot remains. */
  defaultBot?: DefaultBotMark;
  /** Settings → Models "Show Dusk in the sidebar" is off: the bot keeps working, only its sidebar row is gone. */
  sidebarHidden?: boolean;
  /** Its person has seen Dusk's first-launch welcome here and chose Add or Not now. */
  welcomed?: boolean;
}

export interface HelperIntroField extends HelperFollowupField {
  /** Dusk's introduction. Clients that know it say it in the viewer's language with example asks; `text` is the
   * English fallback the model and older clients read. */
  helperIntro?: true;
}

export const defaultBotPerson = (bot: DefaultBotFields): string => bot.defaultBot?.person?.trim().toLowerCase() ?? "";

/** Someone else's Dusk on a Team Cloud: an Admin may open it, but it is never in their sidebar. */
export function someoneElsesDefaultBot(bot: DefaultBotFields, viewer: string | null | undefined): boolean {
  const person = defaultBotPerson(bot);
  return Boolean(bot.defaultBot && person && person !== (viewer ?? ""));
}

export function hiddenFromSidebar(bot: DefaultBotFields, viewer: string | null | undefined): boolean {
  return Boolean(bot.sidebarHidden) || someoneElsesDefaultBot(bot, viewer);
}

/** The Dusk a viewer sees as theirs: their own on a Team Cloud (by email), else the place's. */
export function viewersDefaultBot<T extends DefaultBotFields>(bots: readonly T[], email?: string | null): T | undefined {
  const person = email?.trim().toLowerCase() ?? "";
  return (person ? bots.find((bot) => bot.defaultBot && defaultBotPerson(bot) === person) : undefined)
    ?? bots.find((bot) => bot.defaultBot && !defaultBotPerson(bot));
}
