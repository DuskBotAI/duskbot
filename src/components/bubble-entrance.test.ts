// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REPLY_GROW, REPLY_GROW_FROM, SEND_ENTER_FROM, SEND_ENTER_RISE_PX, dropSendLaunch, enterFromComposer, growFromMascot, hasSendLaunch, landingRise, noteSendLaunch } from "./bubble-entrance";
import { sendFlow } from "@/hooks/use-arrival-flow";
import { PHONE_CHAT_MOTION, landingFade, landingTiming } from "@/lib/phone-chat-motion";
import { cssBezier } from "@/lib/motion-speed";

const box = (top: number, height: number) =>
  ({ top, left: 200, width: 160, height, bottom: top + height, right: 360, x: 200, y: top, toJSON: () => ({}) }) as DOMRect;

type Played = { keyframes: Keyframe[]; options: KeyframeAnimationOptions };

function sentBubble(top: number, height = 40): { bubble: HTMLElement; played: Played[] } {
  const played: Played[] = [];
  const bubble = document.createElement("div");
  bubble.getBoundingClientRect = () => box(top, height);
  bubble.animate = vi.fn((keyframes: Keyframe[], options: KeyframeAnimationOptions) => { played.push({ keyframes, options }); return {} as Animation; }) as unknown as HTMLElement["animate"];
  document.body.append(bubble);
  return { bubble, played };
}

function composerAt(top: number): void {
  const composer = document.createElement("div");
  composer.dataset.tour = "composer";
  composer.getBoundingClientRect = () => box(top, 56);
  document.body.append(composer);
}

afterEach(() => {
  delete document.documentElement.dataset.mobileApp;
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("a send on the phone", () => {
  beforeEach(() => { document.documentElement.dataset.mobileApp = "ios"; });

  it("lands where it rests: rises from under the composer on the measured exponential, its fill fading in, and nothing else moves", async () => {
    composerAt(760);
    const { bubble, played } = sentBubble(708);
    noteSendLaunch("s1");
    enterFromComposer(bubble, "s1", false);
    await Promise.resolve();
    expect(played).toHaveLength(2);
    expect(played[0]).toEqual({ keyframes: [{ opacity: 0 }, { opacity: 1 }], options: landingFade() });
    expect(played[1]).toEqual({ keyframes: [{ transform: "translateY(52px)" }, { transform: "translateY(0px)" }], options: landingTiming() });
    expect(hasSendLaunch("s1"), "once per send").toBe(false);
  });

  it("rises no further than the measured landing, however tall the bubble, and only by what the list's glide does not carry", () => {
    expect(landingRise(400, 760)).toBe(PHONE_CHAT_MOTION.landing.rise);
    expect(landingRise(708, 760)).toBe(52);
    expect(landingRise(800, 760), "a bubble already under the composer's top starts in place").toBe(0);
    expect(landingRise(700, undefined), "with no composer to rise from it only fades").toBe(0);
    expect(landingRise(708, 760, 30), "a list gliding up 30 carries it that far").toBe(22);
    expect(landingRise(708, 760, 108), "a list gliding further carries it all the way").toBe(0);
  });

  it("measures where it rests with the list's glide taken out", async () => {
    composerAt(760);
    const log = document.createElement("div");
    log.setAttribute("role", "log");
    log.style.transform = "translateY(108px)";
    document.body.append(log);
    const { bubble, played } = sentBubble(708 + 108);
    log.append(bubble);
    noteSendLaunch("s5");
    enterFromComposer(bubble, "s5", false);
    await Promise.resolve();
    expect(played, "the glide already brings it up from under the composer: it only fills in").toEqual([{ keyframes: [{ opacity: 0 }, { opacity: 1 }], options: landingFade() }]);
  });

  it("only fades in under reduced motion", async () => {
    composerAt(760);
    const { bubble, played } = sentBubble(708);
    noteSendLaunch("s2");
    enterFromComposer(bubble, "s2", true);
    await Promise.resolve();
    expect(played).toEqual([{ keyframes: [{ opacity: 0 }, { opacity: 1 }], options: landingFade() }]);
  });

  it("plays only for this window's own send", () => {
    const { bubble, played } = sentBubble(708);
    noteSendLaunch("mine");
    enterFromComposer(bubble, "someone-else", false);
    expect(played).toHaveLength(0);
    expect(dropSendLaunch("mine")).toBeNull();
    expect(hasSendLaunch("mine")).toBe(false);
  });

  it("brings a reply that lands whole in where it rests, fading as a streamed word does", () => {
    const { bubble, played } = sentBubble(300);
    growFromMascot(bubble, false);
    expect(played).toEqual([{ keyframes: [{ opacity: 0 }, { opacity: 1 }], options: { duration: PHONE_CHAT_MOTION.words.ms, easing: cssBezier(PHONE_CHAT_MOTION.words.curve) } }]);
  });
});

describe("a send on a computer keeps its own entrance", () => {
  it("rises 16px and grows from 0.9 at its bottom end corner, on the desktop follow", () => {
    composerAt(760);
    const { bubble, played } = sentBubble(708);
    noteSendLaunch("d1");
    enterFromComposer(bubble, "d1", false);
    expect(played).toEqual([{ keyframes: [{ opacity: 0, transform: `translateY(${SEND_ENTER_RISE_PX}px) scale(${SEND_ENTER_FROM})` }, { opacity: 1, transform: "translateY(0px) scale(1)" }], options: sendFlow() }]);
    expect(bubble.style.transformOrigin).toBe("100% 100%");
  });

  it("grows a reply out of the mascot's corner", () => {
    const { bubble, played } = sentBubble(300);
    growFromMascot(bubble, false);
    expect(played).toEqual([{ keyframes: [{ opacity: 0, transform: `scale(${REPLY_GROW_FROM})` }, { opacity: 1, transform: "scale(1)" }], options: REPLY_GROW }]);
  });
});
