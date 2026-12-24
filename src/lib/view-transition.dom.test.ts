// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import { withViewTransition } from "@/components/onboarding/view-transition";
import { setPanelWide } from "./panel-wide";

function skippedTransition(update: () => void, name: string, message: string): ViewTransition {
  update();
  const reason = new DOMException(message, name);
  const ready = Promise.reject(reason);
  const finished = Promise.reject(reason);
  const updateCallbackDone = Promise.reject(reason);
  return { ready, finished, updateCallbackDone, skipTransition: () => {}, types: new Set() } as unknown as ViewTransition;
}

async function unhandledDuring(run: () => void): Promise<unknown[]> {
  const seen: unknown[] = [];
  const listener = (reason: unknown) => seen.push(reason);
  process.on("unhandledRejection", listener);
  try {
    run();
    await new Promise((resolve) => setTimeout(resolve, 20));
  } finally {
    process.off("unhandledRejection", listener);
  }
  return seen;
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete (document as { startViewTransition?: unknown }).startViewTransition;
});

describe("a skipped or aborted view transition", () => {
  it("still applies the change and leaves no unhandled rejection (AbortError, InvalidStateError)", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    for (const [name, message] of [["AbortError", "Transition was skipped"], ["InvalidStateError", "Transition was aborted because of invalid state"]]) {
      (document as { startViewTransition?: unknown }).startViewTransition = (update: () => void) => skippedTransition(update, name, message);
      let applied = false;
      const seen = await unhandledDuring(() => { withViewTransition(() => { applied = true; }); });
      expect(applied).toBe(true);
      expect(seen).toEqual([]);
    }
  });

  it("widening the panel through a skipped transition settles and drops the widening class", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    document.body.innerHTML = "<div><main></main><aside data-panel-slot></aside></div>";
    document.querySelector("main")!.getBoundingClientRect = () => ({ left: 0 }) as DOMRect;
    document.querySelector<HTMLElement>("[data-panel-slot]")!.getBoundingClientRect = () => ({ right: 1400 }) as DOMRect;
    (document as { startViewTransition?: unknown }).startViewTransition = (update: () => void) => skippedTransition(update, "AbortError", "Transition was skipped");
    const seen = await unhandledDuring(() => setPanelWide(true));
    expect(seen).toEqual([]);
    expect(document.documentElement.classList.contains("panel-widening")).toBe(false);
    expect(document.documentElement.style.getPropertyValue("--side-panel-w")).not.toBe("");
  });
});
