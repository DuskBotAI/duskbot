// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const played = vi.hoisted(() => ({ count: 0 }));
vi.mock("@/lib/desktop-motion", async (original) => ({
  ...await original<typeof import("@/lib/desktop-motion")>(),
  desktopMotion: () => ({ pick: "b", dialog: { leave: { ms: 120, y: 6, scale: 0.985 } } }),
}));
vi.mock("@/lib/ghost-exit", () => ({ motionReduced: () => false, playGhostExit: () => { played.count += 1; } }));

import { markDialogHandoff, useDialogExit } from "./dialog-exit";

function Dialog() {
  const scrim = useDialogExit<HTMLDivElement>(".box");
  return createElement("div", { ref: scrim }, createElement("div", { className: "box" }));
}

function mountAndClose(handOver: boolean) {
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  act(() => root.render(createElement(Dialog)));
  if (handOver) markDialogHandoff();
  act(() => root.unmount());
}

afterEach(() => { played.count = 0; document.body.innerHTML = ""; vi.useRealTimers(); });

describe("a dialog's way out", () => {
  it("plays on a copy when it closes, but not when it hands its dim over to the dialog opening in the same commit", () => {
    vi.useFakeTimers();
    mountAndClose(false);
    expect(played.count).toBe(1);
    mountAndClose(true);
    expect(played.count).toBe(1);
    // a handoff covers only its own commit: a close a moment later plays its way out again
    vi.advanceTimersByTime(600);
    mountAndClose(false);
    expect(played.count).toBe(2);
  });
});
