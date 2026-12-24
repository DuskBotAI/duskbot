// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { installTransport } from "@/mobile/transport/transport";
import { StoreProvider, useStore, type AppState, type BotAnnouncement } from "./store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const bot: BotAnnouncement = {
  id: "fixture", threadId: "fixture-thread", name: "Fixture", title: "", description: "",
  notifications: true, unread: false, color: "green", modelSelection: { instanceId: "fake", model: "fake" },
  messages: [], tasks: [{ threadId: "fixture-thread", title: "Fixture", createdAt: 1 }],
};
const bootReply = () => new Response(JSON.stringify({
  chat: { bots: [bot], groups: [], loadedThreads: [bot.threadId], cursor: "boot-7" },
  instances: { instances: [] }, config: {}, routines: { routines: [], runs: [] }, notifications: { notifications: [] }, webhooks: { webhooks: [] },
}));
const unanswered = (init?: RequestInit) => new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal!.reason)));

let root: Root | undefined;
let uninstall = () => {};
afterEach(() => {
  if (root) act(() => root!.unmount());
  root = undefined;
  uninstall();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("phone: a boot read in flight on the last route is sent again at once when the session check moves to another route", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  const sent: string[] = [];
  // the home Wi-Fi address is dead on mobile data; the relay answers
  vi.stubGlobal("EventSource", class {});
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    sent.push(url);
    if (url.startsWith("https://relay.test/api/boot?")) return bootReply();
    return unanswered(init);
  }));
  uninstall = installTransport({ kind: "bearer", origin: "http://192.168.1.20:8810", token: "test-secret" });
  const app = { state: undefined as unknown as AppState };
  function Probe() { app.state = useStore().state; return null; }
  await act(async () => {
    root = createRoot(document.createElement("div"));
    root.render(createElement(StoreProvider, null, createElement(Probe)));
  });
  await act(() => vi.advanceTimersByTimeAsync(2_500));
  expect(app.state.hydrated).toBeFalsy();

  uninstall();
  uninstall = installTransport({ kind: "bearer", origin: "https://relay.test", token: "test-secret" });
  await act(() => vi.advanceTimersByTimeAsync(0));

  expect(app.state.hydrated).toBe(true);
  expect(sent.filter((url) => url.includes("/api/boot?")).map((url) => new URL(url).origin)).toEqual(["http://192.168.1.20:8810", "https://relay.test"]);
  expect(sent).toContainEqual(expect.stringMatching(/^https:\/\/relay\.test\/api\/events\?.*since=boot-7/));
});
