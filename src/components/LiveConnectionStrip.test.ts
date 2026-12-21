// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LiveConnectionStrip, RECONNECTING_AFTER_MS, useChatSaysWait, WAKING_SHOWN_AFTER_MS } from "./LiveConnectionStrip";
import { t } from "@/lib/i18n";
import { CLOUD_WAKE_SLOW_MS, holdCloudWaking, noteCloudAnswered, noteCloudWaking, resetCloudPowerForTests } from "@/lib/cloud-power";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  resetCloudPowerForTests();
  vi.useRealTimers();
});
const draw = (connected: boolean, hydrated = true) => act(() => root.render(createElement(LiveConnectionStrip, { connected, hydrated })));
/** what the top bar says: the pill lives in a portal, and one leaving keeps its words until it has faded */
const said = () => document.querySelector("[data-live-connection] [data-connection-words=full]")?.textContent ?? "";
const short = () => document.querySelector("[data-live-connection] [data-connection-words=short]")?.textContent ?? "";
const gone = async () => {
  vi.useRealTimers();
  await vi.waitFor(() => expect(said()).toBe(""), { timeout: 2_000 });
  vi.useFakeTimers();
};

it("says the app is reconnecting once the live stream has been down for a moment, and goes when it is back", async () => {
  draw(false);
  expect(said()).toBe("");
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS); });
  expect(said()).toContain(t("liveConnection.reconnecting"));
  draw(true);
  await gone();
});

it("a blip says nothing: the stream back within the grace never shows a line", async () => {
  draw(false);
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS - 500); });
  draw(true);
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS * 2); });
  expect(said()).toBe("");
});

it("says the device is offline once it has been gone past the grace, never for a moment", async () => {
  draw(false);
  act(() => { window.dispatchEvent(new Event("offline")); });
  expect(said()).toBe("");
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS); });
  expect(said()).toContain(t("liveConnection.offline"));
  expect(short(), "the short form where the bar has no room for the sentence").toBe(t("liveConnection.offlineShort"));
  expect(document.querySelector("[data-live-connection]")?.getAttribute("title")).toBe(t("liveConnection.offline"));
  act(() => { window.dispatchEvent(new Event("online")); });
  expect(said()).toContain(t("liveConnection.reconnecting"));
  draw(true);
  await gone();
});

it("trusts a live stream over a browser that thinks it is offline", async () => {
  draw(true);
  act(() => { window.dispatchEvent(new Event("offline")); });
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS * 2); });
  expect(said()).toBe("");
  act(() => { window.dispatchEvent(new Event("online")); });
});

it("says the Cloud is waking, never reconnecting, and says nothing for a wake answered at once", async () => {
  draw(false);
  act(() => noteCloudWaking());
  await act(async () => { await vi.advanceTimersByTimeAsync(WAKING_SHOWN_AFTER_MS - 200); });
  expect(said()).toBe("");
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS * 5); });
  expect(said()).toBe(t("cloudAsleep.wakingUp"));
  act(() => noteCloudAnswered());
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS - 500); });
  expect(said()).toBe(t("cloudAsleep.wakingUp"));
  await act(async () => { await vi.advanceTimersByTimeAsync(500); });
  expect(said()).toContain(t("liveConnection.reconnecting"));
});

it("stays quiet while the chat on screen says the wait in its bot row", async () => {
  function Chat({ saying }: { saying: boolean }) { useChatSaysWait(saying); return null; }
  const chat = createRoot(document.createElement("div"));
  draw(false);
  act(() => chat.render(createElement(Chat, { saying: true })));
  await act(async () => { await vi.advanceTimersByTimeAsync(RECONNECTING_AFTER_MS * 2); });
  expect(said()).toBe("");
  expect(document.documentElement.hasAttribute("data-wait-said"), "the bubble's own Sending… gives way to the row").toBe(true);
  act(() => chat.render(createElement(Chat, { saying: false })));
  expect(said()).toContain(t("liveConnection.reconnecting"));
  act(() => chat.unmount());
});

it("a send waiting for its Cloud says so, and says it is slow past a minute", async () => {
  draw(false);
  let end = () => {};
  act(() => { end = holdCloudWaking(); });
  await act(async () => { await vi.advanceTimersByTimeAsync(WAKING_SHOWN_AFTER_MS); });
  expect(said()).toBe(t("cloudAsleep.wakingSend"));
  await act(async () => { await vi.advanceTimersByTimeAsync(CLOUD_WAKE_SLOW_MS); });
  expect(said()).toBe(t("cloudAsleep.wakingSlow"));
  act(() => end());
});
