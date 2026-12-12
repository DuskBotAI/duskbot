export interface DesktopNotificationNote {
  title: string;
  body: string;
  tag?: string;
  silent?: boolean;
  /** The bot's picture, on the page's own origin. */
  picture?: string;
  botId: string;
  threadId: string;
  /** An approval or a question: the banner closes once the bot stops waiting on the person. */
  ask?: boolean;
  /** The notification's id: `withdraw` closes its banner once it is read anywhere. */
  id?: string;
}

export interface DesktopNotificationsBridge {
  /** Resolves false when main shows nothing (no system support, or not this window's page): the page shows its own;
   * "withdrawn" when the notification was read before its banner could go up: nothing shows. */
  show(note: DesktopNotificationNote): Promise<boolean | "withdrawn">;
  /** A click on one of them brought this page up: open that thread. */
  onOpen(cb: (target: { botId: string; threadId: string }) => void): () => void;
  /** Which of this page's loaded bots wait on the person now, and which do not; absent before this app had it. */
  asks?(report: { waiting: string[]; settled: string[] }): void;
  /** Closes the banners this page's place showed for these notification ids; absent before this app had it. */
  withdraw?(ids: string[]): void;
  /** Seconds since the last input to this computer and whether its screen is locked; null when main cannot tell.
   * Absent before this app had it. */
  presence?(): Promise<{ idleSeconds: number; locked: boolean } | null>;
}
