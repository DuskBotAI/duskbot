// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { keyboardRideLeft, noteKeyboardRide, resetKeyboardRide } from "./keyboard-ride";
import { columnGlide, FOLLOW } from "@/hooks/use-arrival-flow";

afterEach(() => { resetKeyboardRide(); delete document.documentElement.dataset.mobileApp; });

function column(): { el: HTMLElement; options: KeyframeAnimationOptions[] } {
  const options: KeyframeAnimationOptions[] = [];
  const el = document.createElement("div");
  el.animate = ((_: Keyframe[], o: KeyframeAnimationOptions) => { options.push(o); return {} as Animation; }) as unknown as HTMLElement["animate"];
  return { el, options };
}

describe("the native keyboard ride", () => {
  it("runs for the system's duration, less the time its event took to reach the page", () => {
    noteKeyboardRide(0.35, 1_000_000 - 50, 500, 1_000_000);
    expect(keyboardRideLeft(500)).toBe(300);
    expect(keyboardRideLeft(900)).toBe(0);
  });

  it("holds a phone's glide where it was drawn until the ride ends, so the two never fight", () => {
    document.documentElement.dataset.mobileApp = "ios";
    noteKeyboardRide(0.3);
    const { el, options } = column();
    columnGlide(el, 60, FOLLOW);
    expect(options[0]!.fill).toBe("backwards");
    expect(options[0]!.delay).toBeGreaterThan(250);
    expect(options[0]!.delay).toBeLessThanOrEqual(300);
  });

  it("never holds a computer's glide", () => {
    noteKeyboardRide(0.3);
    const { el, options } = column();
    columnGlide(el, 60, FOLLOW);
    expect(options[0]).toEqual({ duration: FOLLOW.duration, easing: FOLLOW.easing });
  });
});
