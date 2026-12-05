// @vitest-environment happy-dom
import { createElement, useEffect, useState } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COMPUTER_LINGER_MAX, COMPUTER_LINGER_MS, ComputerLingerHost, LingeringScreen, computerLingering } from "./computer-linger";
import { queueComputerWake, takeQueuedComputerWake } from "./computer-wake-queue";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** A stand-in for the screen: it wakes and connects once when it mounts and disconnects when it unmounts. */
const log: string[] = [];
function Screen({ botId }: { botId: string }) {
  const [session] = useState(() => { log.push(`wake ${botId}`); return `${botId}#${log.length}`; });
  useEffect(() => { log.push(`open ${session}`); return () => { log.push(`close ${session}`); }; }, [session]);
  return createElement("canvas", { "data-screen": session });
}

let root: Root | null = null;
let show!: (view: { botId: string; held?: boolean } | null) => void;
function Panel() {
  const [view, setView] = useState<{ botId: string; held?: boolean } | null>(null);
  show = setView;
  return createElement("div", { "data-panel": "" },
    view && createElement(LingeringScreen, { key: view.botId, botId: view.botId, releaseNow: view.held === true, children: createElement(Screen, { botId: view.botId }) }));
}

const mount = async (host = true) => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root!.render(createElement("div", null, createElement(Panel), host && createElement(ComputerLingerHost))));
};
const go = (view: { botId: string; held?: boolean } | null) => act(async () => show(view));
const wait = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });
const inPanel = () => document.querySelector("[data-panel] canvas")?.getAttribute("data-screen") ?? null;

beforeEach(() => { vi.useFakeTimers(); log.length = 0; });
afterEach(async () => { await act(async () => root?.unmount()); root = null; document.body.innerHTML = ""; vi.useRealTimers(); });

describe("a bot's screen after the person leaves its Computer tab", () => {
  it("stays connected out of sight, and coming back within two minutes shows the same session with no new wake", async () => {
    await mount();
    await go({ botId: "nova" });
    expect(inPanel()).toBe("nova#1");
    await go(null);
    expect(inPanel()).toBeNull();
    expect(document.querySelector("[data-computer-linger-parking] canvas")).not.toBeNull();
    await wait(COMPUTER_LINGER_MS - 1_000);
    await go({ botId: "nova" });
    expect(inPanel()).toBe("nova#1");
    expect(log).toEqual(["wake nova", "open nova#1"]);
  });

  it("lets the screen go two minutes after leaving, as closing it did before", async () => {
    await mount();
    await go({ botId: "nova" });
    await go(null);
    await wait(COMPUTER_LINGER_MS - 1);
    expect(log).not.toContain("close nova#1");
    await wait(1);
    expect(log).toContain("close nova#1");
    expect(computerLingering("nova")).toBe(false);
    await go({ botId: "nova" });
    expect(log.filter((line) => line === "wake nova")).toHaveLength(2);
  });

  it("starts the two minutes again only when the person leaves again", async () => {
    await mount();
    await go({ botId: "nova" });
    await go(null);
    await wait(100_000);
    await go({ botId: "nova" });
    await wait(COMPUTER_LINGER_MS * 2);
    expect(inPanel()).toBe("nova#1");
    await go(null);
    await wait(COMPUTER_LINGER_MS - 1_000);
    expect(log).not.toContain("close nova#1");
    await wait(1_000);
    expect(log).toContain("close nova#1");
  });

  it("gives each bot its own two minutes and keeps at most two screens out of sight, letting the oldest go", async () => {
    await mount();
    await go({ botId: "nova" });
    await wait(10_000);
    await go({ botId: "quill" });
    await wait(10_000);
    await go({ botId: "rivet" });
    expect(log).not.toContain("close nova#1");
    await wait(10_000);
    await go({ botId: "tally" });
    expect(COMPUTER_LINGER_MAX).toBe(2);
    expect(log).toContain("close nova#1");
    expect(computerLingering("quill") && computerLingering("rivet")).toBe(true);
    await wait(COMPUTER_LINGER_MS - 10_000);
    expect(log.some((line) => line.startsWith("close quill"))).toBe(true);
    expect(log.some((line) => line.startsWith("close rivet"))).toBe(false);
    await wait(10_000);
    expect(log.some((line) => line.startsWith("close rivet"))).toBe(true);
    expect(computerLingering("tally")).toBe(true);
  });

  it("ends at once when the person holds the computer, so leaving still hands it back", async () => {
    await mount();
    await go({ botId: "nova", held: true });
    await go(null);
    expect(log).toContain("close nova#1");
    expect(computerLingering("nova")).toBe(false);
  });

  it("is the plain screen where no host draws it (the phone)", async () => {
    await mount(false);
    await go({ botId: "nova" });
    expect(inPanel()).toBe("nova#1");
    await go(null);
    expect(log).toEqual(["wake nova", "open nova#1", "close nova#1"]);
  });

  it("ignores updates and leave from an exiting panel once another slot has taken the screen", async () => {
    type DualState = { docked?: { botId: string; tag: string }; overlay?: { botId: string; tag: string } };
    let setDual!: (next: DualState) => void;
    function TaggedScreen({ botId, tag }: { botId: string; tag: string }) {
      return createElement("div", { "data-tag": tag }, createElement(Screen, { botId }));
    }
    function DualPanels() {
      const [state, update] = useState<DualState>({});
      setDual = update;
      return createElement("div", null,
        createElement("div", { "data-docked": "" },
          state.docked && createElement(LingeringScreen, {
            key: state.docked.botId,
            botId: state.docked.botId,
            releaseNow: false,
            children: createElement(TaggedScreen, { botId: state.docked.botId, tag: state.docked.tag }),
          })),
        createElement("div", { "data-overlay": "" },
          state.overlay && createElement(LingeringScreen, {
            key: state.overlay.botId,
            botId: state.overlay.botId,
            releaseNow: false,
            children: createElement(TaggedScreen, { botId: state.overlay.botId, tag: state.overlay.tag }),
          })));
    }
    const dualRoot = createRoot(document.body.appendChild(document.createElement("div")));
    try {
      await act(async () => dualRoot.render(createElement("div", null, createElement(DualPanels), createElement(ComputerLingerHost))));
      await act(async () => setDual({ docked: { botId: "nova", tag: "docked" } }));
      expect(document.querySelector("[data-docked] canvas")?.getAttribute("data-screen")).toBe("nova#1");

      await act(async () => setDual({ docked: { botId: "nova", tag: "docked" }, overlay: { botId: "nova", tag: "overlay" } }));
      expect(document.querySelector("[data-overlay] canvas")?.getAttribute("data-screen")).toBe("nova#1");

      await act(async () => setDual({ docked: { botId: "nova", tag: "stale" }, overlay: { botId: "nova", tag: "overlay" } }));
      expect(document.querySelector("[data-overlay] [data-tag]")?.getAttribute("data-tag")).toBe("overlay");

      await act(async () => setDual({ overlay: { botId: "nova", tag: "overlay" } }));
      expect(document.querySelector("[data-overlay] canvas")?.getAttribute("data-screen")).toBe("nova#1");
      expect(document.querySelector("[data-computer-linger-parking] canvas")).toBeNull();
      expect(log).toEqual(["wake nova", "open nova#1"]);
    } finally {
      await act(async () => dualRoot.unmount());
    }
  });

  it("keeps each bot's own releaseNow when an unkeyed LingeringScreen switches bots", async () => {
    let setTarget!: (next: { botId: string; held: boolean } | null) => void;
    function UnkeyedPanel() {
      const [target, update] = useState<{ botId: string; held: boolean } | null>(null);
      setTarget = update;
      return createElement("div", { "data-panel": "" },
        target && createElement(LingeringScreen, {
          botId: target.botId,
          releaseNow: target.held,
          children: createElement(Screen, { botId: target.botId }),
        }));
    }
    const localRoot = createRoot(document.body.appendChild(document.createElement("div")));
    try {
      await act(async () => localRoot.render(createElement("div", null, createElement(UnkeyedPanel), createElement(ComputerLingerHost))));
      await act(async () => setTarget({ botId: "nova", held: true }));
      expect(log).toEqual(["wake nova", "open nova#1"]);

      await act(async () => setTarget({ botId: "quill", held: false }));
      expect(computerLingering("nova")).toBe(false);
      expect(log).toContain("close nova#1");

      await act(async () => setTarget({ botId: "rivet", held: true }));
      expect(computerLingering("quill")).toBe(true);
      expect(log.some((line) => line.startsWith("close quill"))).toBe(false);
    } finally {
      await act(async () => localRoot.unmount());
    }
  });
});

describe("a wake asked for while the screen's code loads", () => {
  it("is taken again by a render React threw away and retried, then not after", () => {
    queueComputerWake("nova", 0);
    expect(takeQueuedComputerWake("nova", 100)).toBe(true);
    expect(takeQueuedComputerWake("nova", 900)).toBe(true);
    expect(takeQueuedComputerWake("nova", 5_000)).toBe(false);
  });

  it("goes stale when no screen takes it", () => {
    queueComputerWake("quill", 0);
    expect(takeQueuedComputerWake("quill", 20_000)).toBe(false);
  });
});
