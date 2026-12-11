import { afterEach, describe, expect, it, vi } from "vitest";

const sounds = vi.hoisted(() => ({ enabled: true, finished: true }));
const uiSounds = vi.hoisted(() => ({ play: vi.fn() }));
vi.mock("./ui-sounds", () => uiSounds);
vi.mock("./notification-preferences", () => ({
  notificationSoundsEnabled: () => sounds.enabled,
  finishedNotificationsEnabled: () => sounds.finished,
}));

import {
  bannerTiming,
  buildNotificationOptions,
  hasUnreadNotification,
  readOnArrival,
  requestNotificationPermission,
  showNotification,
  withdrawNotifications,
  type NotifyFrame,
} from "./notify";

const frame: NotifyFrame = {
  kind: "done",
  botId: "bot-1",
  botName: "Maus",
  threadId: "thread-1",
  title: "Maus finished",
  body: "All done",
};

function installNotification(permission: NotificationPermission, focused = false) {
  const notices: Array<{ title: string; options?: NotificationOptions; onclick: (() => void) | null }> = [];
  const requestPermission = vi.fn(async () => "granted" as NotificationPermission);
  class FakeNotification {
    static permission = permission;
    static requestPermission = requestPermission;
    onclick: (() => void) | null = null;
    constructor(public title: string, public options?: NotificationOptions) {
      notices.push(this);
    }
  }
  vi.stubGlobal("Notification", FakeNotification);
  vi.stubGlobal("document", { hasFocus: () => focused });
  vi.stubGlobal("window", { focus: vi.fn() });
  return { notices, requestPermission };
}

afterEach(() => {
  vi.unstubAllGlobals();
  sounds.enabled = true;
  sounds.finished = true;
  uiSounds.play.mockClear();
});

it("reads a notification as it lands only for the chat in front of the person", () => {
  expect(readOnArrival(frame, "thread-1", true)).toBe(true);
  expect(readOnArrival(frame, "thread-1", false)).toBe(false);
  expect(readOnArrival(frame, "thread-2", true)).toBe(false);
  expect(readOnArrival(frame, null, true)).toBe(false);
  expect(readOnArrival({ ...frame, kind: "spend" }, "thread-1", true)).toBe(false);
});

describe("the desktop app on a Mac", () => {
  it("posts a system notification through main when a bot finishes while the window is not focused", async () => {
    const { notices } = installNotification("granted", false);
    const show = vi.fn(async (_note: object) => true);
    vi.stubGlobal("window", { focus: vi.fn(), duskDesktop: { platform: "darwin", desktopNotifications: { show } } });
    showNotification(frame, vi.fn(), "/avatars/bot-1.png", "thread-1");
    await vi.waitFor(() => expect(uiSounds.play).toHaveBeenCalledOnce());
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ title: "Maus finished", body: "All done", botId: "bot-1", threadId: "thread-1", picture: "/avatars/bot-1.png" }));
    expect(show.mock.calls[0][0]).not.toHaveProperty("ask");
    expect(notices).toHaveLength(0);
  });

  it("asks for the permission from the switch, as every other platform does", async () => {
    const { requestPermission } = installNotification("default");
    vi.stubGlobal("window", { focus: vi.fn(), duskDesktop: { platform: "darwin" } });
    await expect(requestNotificationPermission()).resolves.toBe("granted");
    expect(requestPermission).toHaveBeenCalledOnce();
  });
});

describe("desktop notifications", () => {
  it("does not request permission from a background notification frame", () => {
    const { notices, requestPermission } = installNotification("default");
    showNotification(frame, vi.fn());
    expect(requestPermission).not.toHaveBeenCalled();
    expect(notices).toHaveLength(0);
  });

  it("requests permission through the explicit settings action", async () => {
    const { requestPermission } = installNotification("default");
    await requestNotificationPermission();
    expect(requestPermission).toHaveBeenCalledOnce();
  });

  it("contains rejected and synchronous permission failures so Settings can retry", async () => {
    const { requestPermission } = installNotification("default");
    requestPermission.mockRejectedValueOnce(new Error("blocked"));
    await expect(requestNotificationPermission()).resolves.toBe("default");
    requestPermission.mockImplementationOnce(() => { throw new Error("unavailable"); });
    await expect(requestNotificationPermission()).resolves.toBe("default");
    await expect(requestNotificationPermission()).resolves.toBe("granted");
  });

  it("reports a permission already decided without asking again", async () => {
    const { requestPermission } = installNotification("granted");
    await expect(requestNotificationPermission()).resolves.toBe("granted");
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("this device's switch mutes finished-work notices, never approval, sign-in or spend ones", () => {
    const { notices } = installNotification("granted");
    sounds.finished = false;
    showNotification(frame, vi.fn());
    expect(notices).toHaveLength(0);
    showNotification({ ...frame, kind: "approval" }, vi.fn());
    showNotification({ ...frame, kind: "sign-in" }, vi.fn());
    showNotification({ ...frame, kind: "spend" }, vi.fn());
    expect(notices).toHaveLength(3);
  });

  it("shows a notification after permission is granted", () => {
    const { notices } = installNotification("granted");
    showNotification(frame, vi.fn());
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ title: frame.title, options: { body: frame.body, tag: `duskbot:${frame.botId}` } });
  });

  it("stays quiet only when the exact target thread is already visible", () => {
    const { notices } = installNotification("granted", true);

    showNotification(frame, vi.fn(), undefined, frame.threadId);

    expect(notices).toHaveLength(0);
  });

  it("shows a spend notice even over the thread it points at, in its own stack", () => {
    const { notices } = installNotification("granted", true);

    showNotification({ ...frame, kind: "spend", title: "Monthly spend limit reached" }, vi.fn(), "https://avatar.test/a.png", frame.threadId);

    expect(notices).toHaveLength(1);
    expect(notices[0]!.options).toMatchObject({ tag: "duskbot:spend", icon: undefined });
  });

  it("still alerts a focused app when another task is visible", () => {
    const { notices } = installNotification("granted", true);

    showNotification(frame, vi.fn(), undefined, "another-thread");

    expect(notices).toHaveLength(1);
  });

  it("opens the exact detached task carried by the notification", () => {
    const { notices } = installNotification("granted");
    const onOpen = vi.fn();

    showNotification({ ...frame, threadId: "detached-routine-thread" }, onOpen);
    notices[0]!.onclick?.();

    expect(window.focus).toHaveBeenCalledOnce();
    expect(onOpen).toHaveBeenCalledOnce();
    expect(onOpen).toHaveBeenCalledWith({
      botId: frame.botId,
      threadId: "detached-routine-thread",
    });
  });

  it("groups under the bot, not the thread", () => {
    const { notices } = installNotification("granted");

    showNotification(frame, vi.fn());
    showNotification(
      { ...frame, threadId: "thread-2", body: "Second task done" },
      vi.fn(),
    );

    expect(notices[0]?.options?.tag).toBe(`duskbot:${frame.botId}`);
    expect(notices[1]?.options?.tag).toBe(`duskbot:${frame.botId}`);
    showNotification({ ...frame, botId: "bot-2" }, vi.fn());
    expect(notices[2]?.options?.tag).toBe(`duskbot:bot-2`);
  });

  it("carries the bot's avatar when its profile has one", () => {
    const { notices } = installNotification("granted");
    const avatarUrl = "/api/attachments/123e4567-e89b-12d3-a456-426614174000.png";

    showNotification(frame, vi.fn(), avatarUrl);
    expect(notices[0]?.options?.icon).toBe(avatarUrl);

    showNotification(frame, vi.fn(), null);
    expect(notices[1]?.options?.icon).toBeUndefined();
  });
});

describe("on the desktop app, where main shows the banner so its click outlives the page", () => {
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  function installBridge(answer: () => Promise<boolean>) {
    const installed = installNotification("granted");
    const show = vi.fn(answer);
    vi.stubGlobal("window", { focus: vi.fn(), duskDesktop: { desktopNotifications: { show } } });
    return { ...installed, show };
  }

  it("asks main, with the thread to come back to, and shows no banner of its own", async () => {
    const { notices, show } = installBridge(async () => true);
    showNotification(frame, vi.fn(), "/api/attachments/face.png");
    await flush();
    expect(show).toHaveBeenCalledWith({
      title: frame.title, body: frame.body, tag: "duskbot:bot-1", silent: true, picture: "/api/attachments/face.png", botId: "bot-1", threadId: "thread-1",
    });
    expect(notices).toHaveLength(0);
  });

  it("never reports shown what nobody saw: notifications denied, or read before main could put the banner up", async () => {
    const onShown = vi.fn();
    const withdrawn = installBridge(async () => "withdrawn" as never);
    showNotification({ ...frame, id: "n-read" }, vi.fn(), undefined, null, { onShown });
    await flush();
    expect(withdrawn.show).toHaveBeenCalledOnce();
    expect(withdrawn.notices).toHaveLength(0);
    installBridge(async () => true);
    vi.stubGlobal("Notification", class { static permission = "denied"; });
    showNotification({ ...frame, id: "n-off" }, vi.fn(), undefined, null, { onShown });
    await flush();
    expect(onShown).not.toHaveBeenCalled();
  });

  it("marks an approval or a question as an ask, so main closes its banner once it is answered anywhere", async () => {
    const { show } = installBridge(async () => true);
    showNotification({ ...frame, kind: "question" }, vi.fn());
    showNotification({ ...frame, kind: "done" }, vi.fn());
    await flush();
    expect((show.mock.calls as unknown as [{ ask?: boolean }][]).map(([note]) => note.ask)).toEqual([true, undefined]);
  });

  it("asks main for nothing without the person's permission or over the thread on screen, as ever", async () => {
    const denied = installBridge(async () => true);
    vi.stubGlobal("Notification", class { static permission = "denied"; });
    showNotification(frame, vi.fn());
    await flush();
    expect(denied.show).not.toHaveBeenCalled();
    const { show } = installBridge(async () => true);
    vi.stubGlobal("document", { hasFocus: () => true });
    showNotification(frame, vi.fn(), undefined, frame.threadId);
    await flush();
    expect(show).not.toHaveBeenCalled();
  });

  it.each([["says no", async () => false], ["fails", async () => { throw new Error("no handler"); }]])("shows its own when main %s, so a banner is never lost", async (_case, answer) => {
    const { notices } = installBridge(answer as () => Promise<boolean>);
    const onOpen = vi.fn();
    showNotification(frame, onOpen);
    await flush();
    expect(notices).toHaveLength(1);
    notices[0]!.onclick!();
    expect(onOpen).toHaveBeenCalledWith({ botId: "bot-1", threadId: "thread-1" });
  });

  it("keeps the page's own banner on an older app, which has no bridge for it", () => {
    const { notices } = installNotification("granted");
    showNotification(frame, vi.fn());
    expect(notices).toHaveLength(1);
  });
});

describe("notification sounds", () => {
  it("posts silently and plays its own ping by default", () => {
    const { notices } = installNotification("granted");
    showNotification(frame, vi.fn());
    expect(notices[0]?.options?.silent).toBe(true);
    expect(uiSounds.play).toHaveBeenCalledTimes(1);
  });

  it("posts silently when sounds are muted on this computer, keeping the banner", () => {
    sounds.enabled = false;
    const { notices } = installNotification("granted");
    showNotification(frame, vi.fn());
    expect(notices).toHaveLength(1);
    expect(notices[0]?.options).toMatchObject({ body: frame.body, silent: true });
  });
});

describe("buildNotificationOptions", () => {
  it("keys coalescing on botId and omits a missing avatar", () => {
    expect(buildNotificationOptions({ id: "bot-9" })).toEqual({
      tag: "duskbot:bot-9",
      icon: undefined,
    });
  });
});

describe("while the person's phone app is open", () => {
  afterEach(() => vi.useRealTimers());

  it("a phone on that chat keeps this computer quiet, a phone open elsewhere holds the banner, no phone shows it at once", () => {
    expect(bannerTiming(frame, "viewing")).toBe("skip");
    expect(bannerTiming(frame, "open")).toBe("hold");
    expect(bannerTiming(frame, undefined)).toBe("now");
    expect(bannerTiming(frame, "something newer")).toBe("now");
    expect(bannerTiming({ kind: "spend" }, "viewing")).toBe("hold");
  });

  it("shows nothing for a phone on that chat, and a held banner only if it is still unread when the grace ends", () => {
    vi.useFakeTimers();
    const { notices } = installNotification("granted");
    const onShown = vi.fn();
    showNotification({ ...frame, id: "n-viewed" }, vi.fn(), undefined, null, { phone: "viewing", onShown });
    vi.advanceTimersByTime(10_000);
    expect(notices).toHaveLength(0);

    let unread = true;
    showNotification({ ...frame, id: "n-held" }, vi.fn(), undefined, null, { phone: "open", stillUnread: () => unread, onShown });
    vi.advanceTimersByTime(3_999);
    expect(notices).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(notices).toHaveLength(1);
    expect(onShown).toHaveBeenCalledOnce();

    showNotification({ ...frame, id: "n-read" }, vi.fn(), undefined, null, { phone: "open", stillUnread: () => unread, onShown });
    unread = false;
    vi.advanceTimersByTime(4_000);
    expect(notices).toHaveLength(1);
  });

  it("a held banner checks the chat on screen when its grace ends, not when it came", () => {
    vi.useFakeTimers();
    const { notices } = installNotification("granted", true);
    showNotification(frame, vi.fn(), undefined, null, { phone: "open", visibleThread: () => frame.threadId });
    vi.advanceTimersByTime(4_000);
    expect(notices).toHaveLength(0);
  });
});

describe("a notification read anywhere", () => {
  it("closes the banner this page drew for it, and asks main to close its own", () => {
    const { notices } = installNotification("granted");
    const close = vi.fn();
    const withdraw = vi.fn();
    showNotification({ ...frame, id: "n-1" }, vi.fn());
    (notices[0] as unknown as { close: () => void }).close = close;
    vi.stubGlobal("window", { focus: vi.fn(), duskDesktop: { desktopNotifications: { show: vi.fn(), withdraw } } });
    withdrawNotifications(["n-1", "n-2"]);
    expect(close).toHaveBeenCalledOnce();
    expect(withdraw).toHaveBeenCalledWith(["n-1", "n-2"]);
    withdrawNotifications(["n-1"]);
    expect(close).toHaveBeenCalledOnce();
  });

  it("sends main the id with the banner, so it can be withdrawn there", async () => {
    installNotification("granted");
    const show = vi.fn(async () => true);
    const onShown = vi.fn();
    vi.stubGlobal("window", { focus: vi.fn(), duskDesktop: { desktopNotifications: { show } } });
    showNotification({ ...frame, id: "n-9" }, vi.fn(), undefined, null, { onShown });
    await vi.waitFor(() => expect(onShown).toHaveBeenCalledOnce());
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ id: "n-9" }));
  });

  it("tells a chat with an unread notification from one without", () => {
    const feed = [{ threadId: "a", read: true }, { threadId: "b", read: false }];
    expect(hasUnreadNotification(feed, "a")).toBe(false);
    expect(hasUnreadNotification(feed, "b")).toBe(true);
    expect(hasUnreadNotification(feed, "c")).toBe(false);
  });
});
