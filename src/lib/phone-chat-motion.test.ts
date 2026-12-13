// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_CHAT_MOTION, applyPhoneChatMotion, phoneChatMotionVars } from "./phone-chat-motion";
import { cssBezier } from "./motion-speed";
import { REPLY_GROW, REPLY_GROW_FROM, growFromMascot } from "@/components/bubble-entrance";

const here = dirname(fileURLToPath(import.meta.url));
afterEach(() => { delete document.documentElement.dataset.mobileApp; vi.restoreAllMocks(); });

function bubble(): { el: HTMLElement; played: { keyframes: Keyframe[]; options: KeyframeAnimationOptions }[] } {
  const played: { keyframes: Keyframe[]; options: KeyframeAnimationOptions }[] = [];
  const el = document.createElement("div");
  el.animate = ((keyframes: Keyframe[], options: KeyframeAnimationOptions) => { played.push({ keyframes, options }); return {} as Animation; }) as unknown as HTMLElement["animate"];
  return { el, played };
}

describe("the phone chat's measured receive side", () => {
  it("fades a reply in where it rests on the phone, on the measured word fade", () => {
    document.documentElement.dataset.mobileApp = "ios";
    const { el, played } = bubble();
    growFromMascot(el, false);
    expect(played).toEqual([{ keyframes: [{ opacity: 0 }, { opacity: 1 }], options: { duration: 415, easing: cssBezier(PHONE_CHAT_MOTION.words.curve) } }]);
  });

  it("keeps the desktop's reply growing out of the mascot", () => {
    const { el, played } = bubble();
    growFromMascot(el, false);
    expect(played).toEqual([{ keyframes: [{ opacity: 0, transform: `scale(${REPLY_GROW_FROM})` }, { opacity: 1, transform: "scale(1)" }], options: REPLY_GROW }]);
  });

  it("gives the stylesheet its values and the stylesheet reads them on the phone only", () => {
    const root = document.createElement("div");
    applyPhoneChatMotion(root);
    for (const [name, value] of Object.entries(phoneChatMotionVars())) expect(root.style.getPropertyValue(name)).toBe(value);
    expect(phoneChatMotionVars()["--phone-waiting-in"]).toBe("326ms");
    const css = readFileSync(join(here, "../mobile/mobile.css"), "utf8");
    for (const name of Object.keys(phoneChatMotionVars())) expect(css, name).toContain(`var(${name})`);
    const chat = readFileSync(join(here, "../components/chat.css"), "utf8");
    expect(chat, "the desktop's jump pill is untouched").toMatch(/\.chat-jump \{\n  animation: chat-jump-in 150ms cubic-bezier\(0\.2, 0, 0, 1\) backwards;/);
    expect(chat).not.toContain("--phone-");
  });

  it("moves the page's jump pill on transitions, so a flick back while it leaves turns it around instead of restarting", () => {
    const css = readFileSync(join(here, "../mobile/mobile.css"), "utf8");
    expect(css).not.toMatch(/@keyframes phone-jump-(in|out)/);
    expect(css).toMatch(/\.chat-jump \{\n    animation: none;\n[^}]*transition: opacity var\(--phone-jump-in\) var\(--phone-jump-ease\), transform var\(--phone-jump-in\)/);
    expect(css).toMatch(/\.chat-jump\[data-leaving\] \{\n    opacity: 0;\n[^}]*transition-duration: var\(--phone-jump-out\);/);
    expect(css).toMatch(/@starting-style \{\n    \.dusk-mobile \[data-mobile-chat\] \.chat-jump \{ opacity: 0;/);
  });

  it("draws the native jump pill with the same values", () => {
    const swift = readFileSync(join(here, "../../apps/mobile/ios/App/App/GlassChromePlugin.swift"), "utf8");
    const { inMs, outMs, scale, drop, curve } = PHONE_CHAT_MOTION.jump;
    expect(swift).toContain(`jumpTiming = (inSeconds: ${inMs / 1000}, outSeconds: ${outMs / 1000}, scale: CGFloat(${scale}), drop: CGFloat(${drop}))`);
    expect(swift).toContain(`controlPoint1: CGPoint(x: ${curve[0]}, y: ${curve[1]}), controlPoint2: CGPoint(x: ${curve[2]}, y: ${curve[3]})`);
  });

  it("rests a phone chat shorter than the screen at its foot, above the composer, and leaves the desktop's at the top", () => {
    const css = readFileSync(join(here, "../mobile/mobile.css"), "utf8");
    expect(css).toMatch(/\.dusk-mobile \[data-mobile-chat\] \.glass-scroller:has\(> div > \[role=log\]\) \{ display: flex; flex-direction: column; \}/);
    expect(css).toMatch(/\.dusk-mobile \[data-mobile-chat\] \.glass-scroller:has\(> div > \[role=log\]\) > div \{ flex-shrink: 0; margin-top: auto; \}/);
    const desktop = readFileSync(join(here, "../styles.css"), "utf8");
    expect(desktop).not.toMatch(/\.glass-scroller[^{]*\{[^}]*margin-top: auto/);
  });
});
