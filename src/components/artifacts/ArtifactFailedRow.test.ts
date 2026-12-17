// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const dispatch = vi.fn();
let config: unknown = {};
vi.mock("@/state/store", async (real) => ({ ...(await real<object>()), useStore: () => ({ dispatch, state: { config } }) }));

const { ArtifactFailedRow } = await import("./ArtifactLiveRow");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const failed = { id: "m2", role: "bot", kind: "activity", text: "", tool: { name: "create_artifact", ok: false, input: JSON.stringify({ title: "Launch plan", kind: "doc" }) } };
const transcript = [{ id: "m1", role: "user", kind: "text", text: "write the launch plan" }, failed] as never[];

let root: Root | null = null;
function mount() {
  const host = document.createElement("div");
  document.body.append(host);
  act(() => { root = createRoot(host); root.render(createElement(ArtifactFailedRow, { message: failed as never, transcript, running: false, botId: "b1", threadId: "t1" })); });
  return host;
}
const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });

afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; dispatch.mockReset(); config = {}; delete (window as { duskDesktop?: unknown }).duskDesktop; });

describe("a save that did not go through", () => {
  it("says nothing was made and offers to try again", () => {
    const host = mount();
    expect(host.textContent).toContain("Launch plan didn't save");
    expect(host.textContent).toContain("Nothing was made yet");
    expect(host.querySelector("button")!.textContent).toBe("Try again");
  });

  it("on a server not linked to the account, says so, and Link and try again links it through the app before asking again", async () => {
    config = { features: { artifacts: true, artifactsLink: "needed" } };
    const now = vi.fn(async () => ({ linked: 1 }));
    window.duskDesktop = { artifactsLink: { now } } as never;
    const host = mount();
    expect(host.textContent).toContain("This server isn't linked to your dusk bot account yet.");
    const button = host.querySelector("button")!;
    expect(button.textContent).toBe("Link and try again");
    act(() => button.click());
    await flush();
    expect(now).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith({ type: "send", botId: "b1", threadId: "t1", text: "Please try saving \"Launch plan\" again." });
  });

  it("does not ask the bot again when the app could not link the server", async () => {
    config = { features: { artifacts: true, artifactsLink: "needed" } };
    window.duskDesktop = { artifactsLink: { now: async () => ({ linked: 0 }) } } as never;
    const host = mount();
    act(() => host.querySelector("button")!.click());
    await flush();
    expect(dispatch).not.toHaveBeenCalled();
  });
});
