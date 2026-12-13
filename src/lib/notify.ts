import { NOTIFY_GRACE_MS, type Notification, type NotificationLogEntry } from "../../shared/notification";
import { chatInFront } from "./chat-in-front";
import { finishedNotificationsEnabled } from "./notification-preferences";
import { play } from "./ui-sounds";

export type NotifyFrame = Notification & { id?: string };

export type NotificationTarget = Pick<NotifyFrame, "botId" | "threadId">;

/** Banners that wait on the person: the desktop closes them once the ask is answered anywhere. */
const ASKS = new Set<NotifyFrame["kind"]>(["approval", "question", "sign-in", "secret"]);

/** On a team's page in the desktop app, its name: notifications then say which place they come from ("Acme · Scout"). */
let placeName: string | null = null;
export function setNotificationPlace(name: string | null) {
  placeName = name;
}

/** A notification about the chat in front is read as it lands, so a phone's push waiting out its grace never goes. */
export function readOnArrival(frame: Pick<NotifyFrame, "kind" | "threadId">, visibleThreadId: string | null, inFront: boolean): boolean {
  return frame.kind !== "spend" && inFront && visibleThreadId !== null && visibleThreadId === frame.threadId;
}

/** A chat coming back in front reads these too: an ask in a chat already open leaves no unread task behind. */
export function hasUnreadNotification(feed: readonly Pick<NotificationLogEntry, "threadId" | "read">[], threadId: string): boolean {
  return feed.some((entry) => entry.threadId === threadId && !entry.read);
}

/** Call from the click: browsers may reject a permission request made later from an SSE frame. Resolves to the permission now in force. */
export async function requestNotificationPermission(): Promise<NotificationPermission | null> {
  if (typeof Notification === "undefined") return null;
  try {
    return Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  } catch {
    return Notification.permission;
  }
}

export interface NotificationBotIdentity {
  id: string;
  avatarUrl?: string | null;
}

export function buildNotificationOptions(bot: NotificationBotIdentity): NotificationOptions {
  return { tag: `duskbot:${bot.id}`, icon: bot.avatarUrl ?? undefined };
}

/** When this computer shows a notification's banner, from where the person's phone app was as it went out: not at all
 * while the phone is on that chat, after the grace while the phone app is open elsewhere, at once otherwise. A spend
 * notice is about the workspace, not the chat it points at. */
export function bannerTiming(frame: Pick<NotifyFrame, "kind">, phone: unknown): "skip" | "hold" | "now" {
  if (phone === "viewing") return frame.kind === "spend" ? "hold" : "skip";
  return phone === "open" ? "hold" : "now";
}

export interface BannerContext {
  phone?: unknown;
  stillUnread?: () => boolean;
  visibleThread?: () => string | null;
  onShown?: () => void;
}

const PAGE_BANNERS_KEPT = 50;
const pageBanners = new Map<string, globalThis.Notification>();

/** Closes the banners of notifications read anywhere: main's, and the ones this page drew itself. */
export function withdrawNotifications(ids: readonly string[]): void {
  if (!ids.length) return;
  for (const id of ids) {
    const banner = pageBanners.get(id);
    if (!banner) continue;
    pageBanners.delete(id);
    banner.close();
  }
  if (typeof window !== "undefined") window.duskDesktop?.desktopNotifications?.withdraw?.([...ids]);
}

function keepPageBanner(id: string | undefined, banner: globalThis.Notification) {
  if (!id) return;
  pageBanners.delete(id);
  pageBanners.set(id, banner);
  if (pageBanners.size > PAGE_BANNERS_KEPT) pageBanners.delete(pageBanners.keys().next().value!);
}

export function showNotification(
  frame: NotifyFrame,
  onOpen: (target: NotificationTarget) => void,
  avatarUrl?: string | null,
  visibleThreadId?: string | null,
  context: BannerContext = {},
) {
  if (typeof Notification === "undefined") return;
  if (frame.kind === "done" && !finishedNotificationsEnabled()) return;
  const timing = bannerTiming(frame, context.phone);
  if (timing === "skip") return;
  if (timing === "now") return presentNotification(frame, onOpen, avatarUrl, visibleThreadId, context.onShown);
  setTimeout(() => {
    if (context.stillUnread?.() === false) return;
    presentNotification(frame, onOpen, avatarUrl, context.visibleThread ? context.visibleThread() : visibleThreadId, context.onShown);
  }, NOTIFY_GRACE_MS);
}

function presentNotification(
  frame: NotifyFrame,
  onOpen: (target: NotificationTarget) => void,
  avatarUrl: string | null | undefined,
  visibleThreadId: string | null | undefined,
  onShown: (() => void) | undefined,
) {
  const spend = frame.kind === "spend";
  if (!spend && chatInFront() && visibleThreadId === frame.threadId) return;
  if (Notification.permission !== "granted") return;

  const title = placeName ? `${placeName} · ${frame.title}` : frame.title;
  const options: NotificationOptions = {
    body: frame.body,
    ...buildNotificationOptions({ id: frame.botId, avatarUrl }),
    ...(spend ? { tag: "duskbot:spend", icon: undefined } : {}),
    silent: true,
  };
  const shownByPage = () => {
    play();
    const banner = new Notification(title, options);
    banner.onclick = () => {
      window.focus();
      onOpen({ botId: frame.botId, threadId: frame.threadId });
    };
    keepPageBanner(frame.id, banner);
    onShown?.();
  };
  const desktop = window.duskDesktop?.desktopNotifications;
  if (!desktop) return shownByPage();
  void desktop.show({
    title, body: frame.body, tag: options.tag, silent: options.silent === true, picture: options.icon, botId: frame.botId, threadId: frame.threadId,
    ...(ASKS.has(frame.kind) ? { ask: true } : {}),
    ...(frame.id ? { id: frame.id } : {}),
  }).then((shown) => {
    if (shown === "withdrawn") return;
    if (!shown) return shownByPage();
    play();
    onShown?.();
  }, shownByPage);
}
