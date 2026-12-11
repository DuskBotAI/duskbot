/** The notification wire shape: what the harness decides is worth
 * interrupting someone for, emitted as the `notify` live frame. */
export type NotifyKind =
  | "approval"
  | "question"
  | "done"
  | "routine-failed"
  | "routine-deferred"
  | "turn-failed"
  /** A run failed, stalled or could not start and no Chief of Staff was
   * there to take it: the person is the one who has to look. */
  | "incident"
  /** A bot asked the person to sign in to a website themselves
   * (request_sign_in): it waits on their hands, at the place it works. */
  | "sign-in"
  /** A bot asked the person for a password or key on a secure card (request_credential): its work rests on them until
   * they save it or say no. */
  | "secret"
  /** A delegated request settled and the coordinator auto-resumed the person's
   * own conversation with the results; both are internal, so without this it
   * sits silent until the resume's first token. A teammate's own step in a
   * longer chain sends none: nothing there waits on the person. */
  | "delegation-settled"
  /** A bot's settled room reply tagged the person (`@you` or their profile name). Rooms only. On a Team Cloud also
   * a teammate tagged by name, or a message a bot passed on to them, with `forPerson`. */
  | "mention"
  /** The workspace crossed its monthly spend warning or reached its cap.
   * Sent to admins only, at most once per month for each. */
  | "spend"
  /** The main agent's brief has something new that needs the person, or a
   * meeting prep or reminder it posted with no AI turn. Personal installs only. */
  | "brief"
  /** A wait a bot set up (wait_until) fired: what it was waiting for happened. */
  | "wait"
  /** Something dusk bot changed on its own that the person hears about
   * once: a tool turned off for the bots it doesn't start for. */
  | "notice";

export interface Notification {
  kind: NotifyKind;
  botId: string;
  botName: string;
  threadId: string;
  title: string;
  body: string;
  /** The bot's stored profile image, when it has one; clients show it as
   * the OS notification's icon so every banner carries its bot's face. */
  avatarUrl?: string;
  /** The room this came out of, when the bot was speaking in one. Routing
   * already works off `threadId` alone; this is what lets a client say which
   * room, and stack a room's banners together instead of under the bot. */
  groupId?: string;
  /** An approval's or question's ask (`POST /api/threads/:threadId/respond` takes it), so a phone notification's
   * Approve, Deny and Answer act on that one ask. */
  requestId?: string;
  /** On a Team Cloud, the one person this is for (their person key): a teammate tagged by name, or the person a bot
   * passed a message to. It reaches nobody else, an admin included. */
  forPerson?: string;
}

/** A `Notification` as the feed stores it: the live `notify` frame and `GET /api/notifications` carry the same entry. */
export interface NotificationLogEntry extends Notification {
  id: string;
  at: number;
  read: boolean;
}

/** How long a notification waits before it goes to a phone, so one read right away on any device never buzzes it. A
 * desktop holds its banner this long while a phone app is open. */
export const NOTIFY_GRACE_MS = 4_000;

/** Where the person's phone app was as a notification went out: open on this conversation, or open in the foreground on
 * another. Absent when no phone app is open, and from older servers. */
export type NotifyPhoneState = "viewing" | "open";

/** The `notify` live frame. */
export interface NotifyLiveFrame {
  kind: "notify";
  notification: NotificationLogEntry;
  phone?: NotifyPhoneState;
}

/** The desktop counts the person as at the computer while its window has focus, or the system has had input within this
 * long and the screen is not locked. */
export const DESKTOP_HERE_IDLE_MS = 60_000;

/** A desktop that says the person is here says so again at least this often; the server lets the claim lapse after
 * DESKTOP_PRESENCE_LEASE_MS of silence, so a closed lid or a quit app counts as away. */
export const DESKTOP_PRESENCE_BEAT_MS = 20_000;
export const DESKTOP_PRESENCE_LEASE_MS = 60_000;

/** PUT /api/mobile/desktop, from a desktop app's page: whether the person is at this computer now (`client`: one id per
 * page load), and the notifications it just put in front of them (a banner it showed, or the app had focus). A
 * notification shown on a desktop where the person is holds its phone push until they leave that computer with it
 * still unread. Owner and admins only; a paired phone may not. Older servers answer 404. */
export interface DesktopPresenceReport {
  client: string;
  here: boolean;
  shown?: string[];
}
