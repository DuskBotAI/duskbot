import { describe, expect, it } from "vitest";

import { FRAME_WINDOW, FrameWindow } from "./frame-window.ts";

function clocked() {
  let time = 0;
  const window = new FrameWindow(() => time);
  return { window, at: (ms: number) => { time = ms; } };
}

describe("a view's frame window", () => {
  it("always lets two frames go, and no more until it knows the round trip", () => {
    const { window } = clocked();
    expect(window.rtt()).toBeNull();
    window.sent();
    expect(window.canSend()).toBe(true);
    window.sent();
    expect(window.canSend()).toBe(false);
  });

  it("keeps a far view at the screencast's rate: frames go while the oldest on the way is younger than the round trip", () => {
    const { window, at } = clocked();
    window.sent();
    at(160);
    window.acked();
    expect(window.rtt()).toBe(160);
    // a frame every 33 ms, acknowledged 160 ms after it went: about five on the way, never waiting
    let sent = 0;
    const acks: number[] = [];
    for (let time = 200; time < 2_000; time += 33) {
      at(time);
      while (acks.length && acks[0]! <= time) { acks.shift(); window.acked(); }
      if (window.canSend()) { window.sent(); acks.push(time + 160); sent++; }
    }
    expect(sent).toBe(Math.ceil((2_000 - 200) / 33));
    expect(window.unacknowledged).toBeGreaterThanOrEqual(4);
    expect(window.unacknowledged).toBeLessThanOrEqual(FRAME_WINDOW.max);
  });

  it("stops sending once acknowledgements come later than the round trip and the slack, so frames do not queue", () => {
    const { window, at } = clocked();
    window.sent();
    at(50);
    window.acked();
    at(100);
    window.sent();
    window.sent();
    window.sent();
    at(100 + 50 + FRAME_WINDOW.slackMs - 1);
    expect(window.canSend()).toBe(true);
    at(100 + 50 + FRAME_WINDOW.slackMs);
    expect(window.canSend()).toBe(false);
  });

  it("never has more than its maximum on the way, however short the round trip", () => {
    const { window, at } = clocked();
    window.sent();
    at(1);
    window.acked();
    for (let i = 0; i < FRAME_WINDOW.max; i++) window.sent();
    expect(window.canSend()).toBe(false);
  });

  it("learns a slower link again once its fast acknowledgements are older than the window", () => {
    const { window, at } = clocked();
    window.sent();
    at(20);
    window.acked();
    at(1_000);
    window.sent();
    at(1_200);
    window.acked();
    expect(window.rtt()).toBe(20);
    at(20 + FRAME_WINDOW.rttWindowMs + 1);
    expect(window.rtt()).toBe(200);
  });
});
