// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NOTICE_KEEP_MS, NOTICE_SHOW_AFTER_MS, useSteadyNotice, type ConnectionNotice } from "./connection-notice";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement, root: Root;
let shown: ConnectionNotice = null;
function Probe({ notice }: { notice: ConnectionNotice }) {
  shown = useSteadyNotice(notice);
  return null;
}
const show = (notice: ConnectionNotice) => act(() => root.render(createElement(Probe, { notice })));
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

beforeEach(() => { vi.useFakeTimers(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); shown = null; });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

describe("the connection pill's status", () => {
  it("says nothing about a drop that recovers before it has held", () => {
    show("offline");
    wait(NOTICE_SHOW_AFTER_MS - 50);
    show(null);
    wait(1_000);
    expect(shown).toBeNull();
  });

  it("shows once the status has held, and stays its minimum even if the link comes straight back", () => {
    show("offline");
    wait(NOTICE_SHOW_AFTER_MS);
    expect(shown).toBe("offline");
    show(null);
    wait(NOTICE_KEEP_MS - 50);
    expect(shown).toBe("offline");
    wait(50);
    expect(shown).toBeNull();
  });

  it("goes at once when it has already been up its minimum", () => {
    show("waking");
    wait(NOTICE_SHOW_AFTER_MS + NOTICE_KEEP_MS);
    show(null);
    wait(0);
    expect(shown).toBeNull();
  });

  it("shows a link flapping between two statuses once the trouble has lasted, not after the last flap", () => {
    show("offline");
    wait(250);
    show("waking");
    wait(NOTICE_SHOW_AFTER_MS - 250);
    expect(shown).toBe("waking");
  });

  it("switches straight from one status to the next", () => {
    show("waking");
    wait(NOTICE_SHOW_AFTER_MS);
    show("stuck");
    expect(shown).toBe("stuck");
  });
});
