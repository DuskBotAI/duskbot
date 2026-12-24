import { describe, expect, it, vi } from "vitest";
import { reportPageErrors } from "./page-errors";

describe("page error reports", () => {
  function setup(path: string) {
    const listeners: Record<string, (event: unknown) => void> = {};
    const send = vi.fn(async () => new Response(null, { status: 204 }));
    reportPageErrors({ addEventListener: (name: string, fn: (event: unknown) => void) => { listeners[name] = fn; } } as never, send as never, () => path,
      () => "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", () => "https://dusk.bot");
    return { listeners, send };
  }
  /** an error our own bundle threw: its stack names a script on the page's origin */
  const ours = <T extends Error>(error: T) => Object.assign(error, { stack: `${error.name}: ${error.message}\n    at h (https://dusk.bot/dashboard/assets/index-a1b2c3d4.js:1:5)` });
  it("sends an uncaught error once per load, with its path, build and os family", () => {
    const { listeners, send } = setup("/dashboard/billing");
    const error = ours(new TypeError("x is undefined"));
    for (let i = 0; i < 7; i++) listeners.error!({ error });
    expect(send).toHaveBeenCalledTimes(1);
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/v1/errors");
    expect(JSON.parse(init.body as string)).toMatchObject({ source: "web", type: "TypeError", message: "x is undefined", path: "/dashboard/billing", os: "macos" });
  });
  it("sends five different errors at most, and marks the admin page", () => {
    const { listeners, send } = setup("/admin/health");
    for (let i = 0; i < 7; i++) listeners.error!({ error: ours(new Error(`e${i}`)) });
    listeners.unhandledrejection!({ reason: "late" });
    expect(send).toHaveBeenCalledTimes(5);
    expect(JSON.parse((send.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).source).toBe("admin");
  });
  it("drops an error only a userscript, an extension or a wallet ran, and keeps one that passed through our code", () => {
    const { listeners, send } = setup("/dashboard");
    const thrown = (message: string, stack: string) => Object.assign(new TypeError(message), { stack: `TypeError: ${message}\n${stack}` });
    listeners.error!({ error: thrown("Cannot read properties of undefined (reading 'text')",
      "    at Object.run (https://example.com/grab-text.user.js:40:12)\n    at window.__sc (chrome-extension://ndcooe/src/scriptcat-inject.js:1:900)") });
    listeners.error!({ error: thrown("Cannot set property ethereum of #<Window>", "    at inject (chrome-extension://nkbihf/inpage.js:1:2)") });
    listeners.unhandledrejection!({ reason: thrown("x is not a function", "f@moz-extension://9f/assets/page.js:3:4") });
    expect(send).not.toHaveBeenCalled();
    listeners.error!({ error: thrown("Cannot read properties of undefined (reading 'text')",
      "    at Object.run (https://example.com/grab-text.user.js:40:12)\n    at h (https://dusk.bot/dashboard/assets/index-a1b2c3d4.js:1:5)") });
    listeners.error!({ error: thrown("no stack", "") });
    expect(send).toHaveBeenCalledTimes(2);
  });
  // prod: "signal is aborted without reason" from polls stopped when a page closed, and bare rejections with no kind
  it("never sends an abort, and names the kind of a rejection that is not an error", () => {
    const { listeners, send } = setup("/dashboard/cloud");
    listeners.unhandledrejection!({ reason: ours(new DOMException("signal is aborted without reason", "AbortError") as unknown as Error) });
    listeners.unhandledrejection!({ reason: { name: "AbortError", message: "The operation was aborted." } });
    expect(send).not.toHaveBeenCalled();
    listeners.unhandledrejection!({ reason: ours(new DOMException("signal timed out", "TimeoutError") as unknown as Error) });
    listeners.unhandledrejection!({ reason: undefined });
    listeners.unhandledrejection!({ reason: new Event("error") });
    const sent = send.mock.calls.map((call) => JSON.parse((call as unknown as [string, RequestInit])[1].body as string) as { type: string; message: string });
    expect(sent.map((r) => `${r.type}: ${r.message}`)).toEqual(["TimeoutError: signal timed out", "Error: non-error rejection (undefined)", "Error: non-error rejection (Event)"]);
  });
});
