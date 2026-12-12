// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { PHONE_CHAT_MOTION, PHONE_ROWS_FLOW, applyPhoneChatMotion, landingFade, landingTiming, phoneChatMotionVars } from "./phone-chat-motion";
import { setLinearEasingSupport, springTiming } from "./motion-speed";
import { PHONE_SEND_FLOW, sendRowsEase } from "@/hooks/use-arrival-flow";

const here = dirname(fileURLToPath(import.meta.url));
afterEach(() => setLinearEasingSupport(undefined));

describe("the phone chat's measured motion", () => {
  it("drives the list's glide with a send on the measured rows spring", () => {
    expect(PHONE_SEND_FLOW).toBe(PHONE_ROWS_FLOW);
    expect(PHONE_ROWS_FLOW).toEqual(springTiming(429.6, 41.19));
    expect(sendRowsEase(0)).toBe(0);
    expect(sendRowsEase(1)).toBe(1);
  });

  it("lands the sent bubble on the measured exponential, ending exactly at its place", () => {
    const timing = landingTiming();
    expect(timing.duration).toBe(Math.round(0.091 * Math.log(1000) * 1000));
    expect(timing.easing.startsWith("linear(0,")).toBe(true);
    expect(timing.easing.endsWith(", 1)")).toBe(true);
    // a third of the way in (one tau), 63% of the rise is done
    const points = timing.easing.slice(7, -1).split(", ").map(Number);
    expect(points[Math.round(points.length * 0.091 / (timing.duration / 1000))]).toBeCloseTo(1 - Math.exp(-1), 1);
    expect(landingFade().duration).toBe(PHONE_CHAT_MOTION.landing.fadeMs);
  });

  it("never hands the WebView an easing it cannot parse", () => {
    setLinearEasingSupport(false);
    expect(landingTiming().easing).toMatch(/^cubic-bezier\(/);
    expect(landingFade().easing).toMatch(/^cubic-bezier\(/);
  });

  it("gives the stylesheet its values and the stylesheet reads them on the phone only", () => {
    const root = document.createElement("div");
    applyPhoneChatMotion(root);
    for (const [name, value] of Object.entries(phoneChatMotionVars())) expect(root.style.getPropertyValue(name)).toBe(value);
    expect(phoneChatMotionVars()["--phone-waiting-in"]).toBe("326ms");
    const css = readFileSync(join(here, "../mobile/mobile.css"), "utf8");
    for (const name of Object.keys(phoneChatMotionVars())) expect(css, name).toContain(`var(${name})`);
    const chat = readFileSync(join(here, "../components/chat.css"), "utf8");
    expect(chat, "the desktop's word fade is untouched").toMatch(/\.md-rv \{\n  animation: md-rv-in 240ms cubic-bezier\(0\.22, 1, 0\.36, 1\) both;/);
    expect(chat, "and its jump pill").toMatch(/\.chat-jump \{\n  animation: chat-jump-in 150ms cubic-bezier\(0\.2, 0, 0, 1\) backwards;/);
    expect(chat).not.toContain("--phone-");
  });

  it("draws the native jump pill with the same values", () => {
    const swift = readFileSync(join(here, "../../apps/mobile/ios/App/App/GlassChromePlugin.swift"), "utf8");
    const { inMs, outMs, scale, drop, curve } = PHONE_CHAT_MOTION.jump;
    expect(swift).toContain(`jumpTiming = (inSeconds: ${inMs / 1000}, outSeconds: ${outMs / 1000}, scale: CGFloat(${scale}), drop: CGFloat(${drop}))`);
    expect(swift).toContain(`controlPoint1: CGPoint(x: ${curve[0]}, y: ${curve[1]}), controlPoint2: CGPoint(x: ${curve[2]}, y: ${curve[3]})`);
  });
});
