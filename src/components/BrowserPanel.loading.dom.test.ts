// @vitest-environment happy-dom
// An address or reload the person sends shows as loading at once, not a round trip later when the server says so.
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PreviewStreamInput } from "@/lib/browser-stream-client";
import type { Bot } from "@/state/store";

vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  const state = { ...original.initialState, config: { ...original.initialState.config, browserEngine: { engine: "chrome" } } };
  return { ...original, useStore: () => ({ state, dispatch: vi.fn() }) };
});
vi.mock("@/lib/page-visible", () => ({ usePageVisible: () => true }));
vi.mock("@/lib/browser-pip", () => ({ supportsBrowserPictureInPicture: () => false, useBrowserPictureInPicture: () => "" }));
type SurfaceProps = { input: (input: PreviewStreamInput) => void; onMessage: (message: Record<string, unknown>) => void };
const surface: { props: SurfaceProps | null } = { props: null };
vi.mock("./browser/StreamSurface", () => ({ StreamSurface: (props: SurfaceProps) => { surface.props = props; return null; } }));
vi.mock("./browser/BrowserProfilesManager", () => ({ BrowserProfilesManager: () => null }));
vi.mock("./browser/MoreMenu", () => ({ MoreMenu: () => null }));
vi.mock("./browser/PasskeyNotice", () => ({ PasskeyNotice: () => null }));

const { LiveBrowser } = await import("./BrowserPanel");

const bot: Bot = {
  id: "scout", threadId: "thread-scout", name: "Scout", title: "Researcher", description: "", soul: "",
  notifications: true, color: "green", unread: false, messages: [],
  modelSelection: { instanceId: "claude", model: "claude-opus-5-5" },
};

let host: HTMLDivElement;
let root: Root;
const loading = () => host.querySelector("[data-loading]")?.getAttribute("data-loading");

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root.render(createElement(LiveBrowser, { bot })));
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("the browser panel's loading bar", () => {
  it("shows an address the person sent loading at once, and then follows the server", () => {
    expect(loading()).toBe("false");
    flushSync(() => surface.props!.input({ type: "navigate", url: "https://example.test/" }));
    expect(loading()).toBe("true");
    flushSync(() => surface.props!.onMessage({ type: "nav", url: "https://example.test/", loading: true }));
    flushSync(() => surface.props!.onMessage({ type: "nav", url: "https://example.test/", loading: false }));
    expect(loading()).toBe("false");
    // the server's word stands: the timer of the send does not undo it
    flushSync(() => { vi.advanceTimersByTime(10_000); });
    expect(loading()).toBe("false");
  });

  it("stops by itself when the server never says the page loads", () => {
    flushSync(() => surface.props!.input({ type: "reload" }));
    expect(loading()).toBe("true");
    flushSync(() => { vi.advanceTimersByTime(5_000); });
    expect(loading()).toBe("false");
  });
});
