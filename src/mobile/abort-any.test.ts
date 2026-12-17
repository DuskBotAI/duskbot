import { afterEach, describe, expect, it } from "vitest";
import { anySignal, installAbortSignalAny } from "./abort-any";

const native = AbortSignal.any;
afterEach(() => { Object.defineProperty(AbortSignal, "any", { value: native, writable: true, configurable: true }); });

describe("AbortSignal.any on a web view without it", () => {
  it("is installed only where it is missing, and then combines signals", () => {
    installAbortSignalAny();
    expect(AbortSignal.any).toBe(native);
    Reflect.deleteProperty(AbortSignal, "any");
    expect(typeof AbortSignal.any).toBe("undefined");
    installAbortSignalAny();
    expect(AbortSignal.any).toBe(anySignal);
    const first = new AbortController(), second = new AbortController();
    const combined = AbortSignal.any([first.signal, second.signal]);
    expect(combined.aborted).toBe(false);
    second.abort("moved");
    expect(combined.aborted).toBe(true);
    expect(combined.reason).toBe("moved");
  });

  it("is aborted at once with the reason of the first signal that already was", () => {
    const done = new AbortController(), later = new AbortController();
    done.abort("first");
    later.abort("second");
    const combined = anySignal([new AbortController().signal, done.signal, later.signal]);
    expect(combined.aborted).toBe(true);
    expect(combined.reason).toBe("first");
  });

  it("aborts once, stops listening to the rest, and follows a timeout", async () => {
    const first = new AbortController(), second = new AbortController();
    let heard = 0;
    const combined = anySignal([first.signal, second.signal]);
    combined.addEventListener("abort", () => { heard += 1; });
    first.abort("one");
    second.abort("two");
    expect(heard).toBe(1);
    expect(combined.reason).toBe("one");
    const timed = anySignal([new AbortController().signal, AbortSignal.timeout(10)]);
    await new Promise((resolve) => timed.addEventListener("abort", resolve, { once: true }));
    expect((timed.reason as DOMException).name).toBe("TimeoutError");
  });

  it("is never aborted with no signals", () => {
    expect(anySignal([]).aborted).toBe(false);
  });
});
