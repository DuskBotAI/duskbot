// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flightLanded, setSendFlyer, type FlightTarget } from "@/lib/composer-words";
import { SEND_HOLD_MS, dropSendLaunch, enterFromComposer, noteSendLaunch } from "./bubble-entrance";
import { SEND_FLIGHT_MS, SEND_LANDED_MS, sendEase } from "@/hooks/use-arrival-flow";

const box = (top: number, left: number, width: number, height: number) =>
  ({ top, left, width, height, bottom: top + height, right: left + width, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

function sentBubble(): HTMLElement {
  const log = document.createElement("div");
  log.setAttribute("role", "log");
  const bubble = document.createElement("div");
  bubble.style.padding = "8px 14px";
  bubble.style.borderRadius = "20px";
  bubble.textContent = "Move it to 11";
  bubble.getBoundingClientRect = () => box(500, 200, 160, 40);
  bubble.animate = vi.fn() as unknown as HTMLElement["animate"];
  log.append(bubble);
  document.body.append(log);
  return bubble;
}

// a native composer is only ever the phone's
beforeEach(() => { document.documentElement.dataset.mobileApp = "ios"; });
afterEach(() => {
  delete document.documentElement.dataset.mobileApp;
  setSendFlyer(null);
  delete document.documentElement.dataset.nativeGlassComposer;
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("a send from the phone's native composer", () => {
  it("keeps its bubble unseen while the native side flies the words there, then shows it and ends the flight a frame later", async () => {
    document.documentElement.dataset.nativeGlassComposer = "";
    const targets: FlightTarget[] = [];
    const ended: number[] = [];
    setSendFlyer({ fly: async (target) => { targets.push(target); return 7; }, shift: vi.fn(), end: (id) => ended.push(id), plan: vi.fn(), drop: vi.fn() });
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((run) => { frames.push(run); return frames.length; });
    const bubble = sentBubble();

    noteSendLaunch("s1");
    enterFromComposer(bubble, "s1", false);
    expect(bubble.style.opacity, "unseen from the first frame, so the words are never drawn twice").toBe("0");
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();

    expect(targets).toHaveLength(1);
    expect(targets[0]!.bubble).toEqual({ x: 200, y: 500, w: 160, h: 40 });
    expect(targets[0]!.text).toEqual({ x: 214, y: 508, w: 132, h: 24 });
    expect(targets[0]!.reduced).toBe(false);

    flightLanded(7);
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    expect(bubble.style.opacity).toBe("");
    expect(ended, "the native copy stays until the bubble has been drawn").toEqual([]);
    while (frames.length) frames.shift()!(0);
    expect(ended).toEqual([7]);
  });

  it("shows its bubble at once when no words wait natively", async () => {
    document.documentElement.dataset.nativeGlassComposer = "";
    setSendFlyer({ fly: async () => null, shift: vi.fn(), end: vi.fn(), plan: vi.fn(), drop: vi.fn() });
    const bubble = sentBubble();
    noteSendLaunch("s2");
    enterFromComposer(bubble, "s2", false);
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    expect(bubble.style.opacity).toBe("");
  });

  it("under reduced motion fades the bubble in while the native words fade where they sat", async () => {
    document.documentElement.dataset.nativeGlassComposer = "";
    const targets: FlightTarget[] = [];
    setSendFlyer({ fly: async (target) => { targets.push(target); return 3; }, shift: vi.fn(), end: vi.fn(), plan: vi.fn(), drop: vi.fn() });
    const bubble = sentBubble();
    noteSendLaunch("s3");
    enterFromComposer(bubble, "s3", true);
    expect(bubble.style.opacity).toBe("");
    expect(bubble.animate).toHaveBeenCalledWith([{ opacity: 0 }, { opacity: 1 }], expect.anything());
    await Promise.resolve(); await Promise.resolve();
    expect(targets[0]!.reduced).toBe(true);
  });

  it("lets the words in flight go when the send draws no entrance of its own, instead of leaving them to time out", () => {
    document.documentElement.dataset.nativeGlassComposer = "";
    const drop = vi.fn();
    setSendFlyer({ fly: async () => null, shift: vi.fn(), end: vi.fn(), plan: vi.fn(), drop });
    noteSendLaunch("s4");
    expect(dropSendLaunch("s4")).toBeNull();
    expect(dropSendLaunch("s4"), "once per send, however often the row renders").toBeNull();
    expect(dropSendLaunch("other")).toBeNull();
    expect(drop).toHaveBeenCalledTimes(1);
  });
});

describe("what a send holds back", () => {
  it("holds live frames until the words reach their place, one frame past, not through the spring's last points", () => {
    expect(SEND_LANDED_MS).toBe(406);
    expect(sendEase(SEND_LANDED_MS / SEND_FLIGHT_MS)).toBeGreaterThanOrEqual(1);
    expect(sendEase((SEND_LANDED_MS - 2) / SEND_FLIGHT_MS)).toBeLessThan(1);
    expect(SEND_HOLD_MS).toBe(438);
    expect(SEND_HOLD_MS, "well under the 942ms the full spring held").toBeLessThan(SEND_FLIGHT_MS);
  });
});
