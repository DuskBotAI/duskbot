import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DesktopPresenceReport } from "../../shared/notification";
import { createDesktopPresence, personHere, type SystemIdle } from "./desktop-presence";

beforeEach(() => vi.useFakeTimers({ now: 0 }));
afterEach(() => vi.useRealTimers());

function setup({ focused = false, idle = null as SystemIdle, bridge = true, permission = "granted", status = 200 } = {}) {
  const at = { focused, idle, permission, status };
  const sent: Array<{ report: DesktopPresenceReport; keepalive: boolean }> = [];
  const presence = createDesktopPresence({
    client: "client-1",
    focused: () => at.focused,
    idle: bridge ? async () => at.idle : undefined,
    permission: () => at.permission,
    send: async (report, keepalive) => { sent.push({ report, keepalive }); return at.status; },
  });
  return { at, sent, presence };
}

it("counts the person here with the window focused, or near an unlocked computer that may show them a banner", () => {
  expect(personHere(true, null, null)).toBe(true);
  expect(personHere(false, { idleSeconds: 10, locked: false }, "granted")).toBe(true);
  expect(personHere(false, { idleSeconds: 60, locked: false }, "granted")).toBe(false);
  expect(personHere(false, { idleSeconds: 10, locked: true }, "granted")).toBe(false);
  expect(personHere(false, { idleSeconds: 10, locked: false }, "denied")).toBe(false);
  expect(personHere(false, null, "granted")).toBe(false);
});

it("in a browser, only focus counts", async () => {
  const { at, sent, presence } = setup({ bridge: false });
  await presence.check();
  expect(sent.map(({ report }) => report.here)).toEqual([false]);
  at.focused = true;
  await presence.check();
  expect(sent.at(-1)!.report).toEqual({ client: "client-1", here: true });
});

it("reports each change at once, says here again every 20 s, and stays quiet while away and unchanged", async () => {
  const { at, sent, presence } = setup({ idle: { idleSeconds: 5, locked: false } });
  await presence.check();
  expect(sent).toHaveLength(1);
  vi.advanceTimersByTime(5_000);
  await presence.check();
  expect(sent).toHaveLength(1);
  vi.advanceTimersByTime(15_000);
  await presence.check();
  expect(sent).toHaveLength(2);
  expect(sent.at(-1)!.report.here).toBe(true);
  at.idle = { idleSeconds: 5, locked: true };
  await presence.check();
  expect(sent.at(-1)!.report.here).toBe(false);
  vi.advanceTimersByTime(60_000);
  await presence.check();
  expect(sent).toHaveLength(3);
});

it("names a notification it put in front of the person once, and leaves with keepalive", async () => {
  const { at, sent, presence } = setup();
  await presence.check();
  at.focused = true;
  presence.shown("n-1");
  presence.shown("n-1");
  expect(sent.at(-1)!.report).toEqual({ client: "client-1", here: true, shown: ["n-1"] });
  expect(sent.filter(({ report }) => report.shown)).toHaveLength(1);
  presence.leave();
  expect(sent.at(-1)).toEqual({ report: { client: "client-1", here: false }, keepalive: true });
  presence.leave();
  expect(sent.filter(({ keepalive }) => keepalive)).toHaveLength(1);
});

it("stops for the page's life once the server has no such route", async () => {
  const { at, sent, presence } = setup({ focused: true, status: 404 });
  await presence.check();
  await vi.runAllTimersAsync();
  at.focused = false;
  await presence.check();
  presence.shown("n-1");
  expect(sent).toHaveLength(1);
});

it("swallows a failed send and tries again on the next change", async () => {
  const sent: boolean[] = [];
  let focused = true;
  const presence = createDesktopPresence({
    client: "c", focused: () => focused, permission: () => null,
    send: async (report) => { sent.push(report.here); throw new TypeError("offline"); },
  });
  await presence.check();
  focused = false;
  await presence.check();
  expect(sent).toEqual([true, false]);
});
