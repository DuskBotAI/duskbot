/** What a wait (wait_until) can wait for. */
export const WAIT_KINDS = ["url_contains", "url_missing", "file_exists", "file_missing", "file_changed", "process_running", "process_gone", "bot_idle", "time"] as const;
export type WaitKind = (typeof WAIT_KINDS)[number];
/** How long a wait lasts unless it fires first, in hours. */
export const WAIT_HOURS = { default: 24, max: 168 } as const;

/** A follow-up a bot set itself with wait_until, as the app lists it beside the bot's routines. */
export interface BotWaitView {
  id: string;
  botId: string;
  /** The bot's own name for it. */
  label: string;
  /** When a time wait fires; absent for one that fires when something changes. */
  at?: number;
  /** When it stops waiting if it has not fired. */
  until: number;
}
