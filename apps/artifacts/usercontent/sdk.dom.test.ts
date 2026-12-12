// @vitest-environment happy-dom
import { beforeAll, describe, expect, it, vi } from "vitest";

import { sdkMain } from "./sdk.ts";

const nativeSubmit = vi.fn();

beforeAll(() => {
  HTMLFormElement.prototype.submit = nativeSubmit;
  sdkMain({ v: 1, caps: [], user: null, theme: "light", downloadBytes: 1 }, window as Window & typeof globalThis);
});

function submit(target: Element, submitter?: HTMLElement): SubmitEvent {
  const event = new SubmitEvent("submit", { bubbles: true, cancelable: true, submitter: submitter ?? null });
  target.dispatchEvent(event);
  return event;
}

describe("the sdk's form handling", () => {
  it("cancels every submission while the page's own handlers still run, stopPropagation included", () => {
    document.body.innerHTML = '<form id="f" action="https://example.invalid/post" method="post"><button id="b">Add</button></form>';
    const form = document.getElementById("f")!;
    const ran = vi.fn((event: Event) => event.stopPropagation());
    form.addEventListener("submit", ran);
    const event = submit(form);
    expect(ran).toHaveBeenCalledOnce();
    expect(event.defaultPrevented).toBe(true);
  });

  it("cancels a submission inside a shadow root, open or closed", () => {
    for (const mode of ["open", "closed"] as const) {
      const host = document.createElement("div");
      document.body.append(host);
      const root = host.attachShadow({ mode });
      root.innerHTML = '<form><input name="q" value="x"></form>';
      const form = root.querySelector("form")!;
      const ran = vi.fn((event: Event) => event.stopPropagation());
      form.addEventListener("submit", ran);
      const event = new SubmitEvent("submit", { bubbles: true, cancelable: true });
      form.dispatchEvent(event);
      expect(ran).toHaveBeenCalledOnce();
      expect(event.defaultPrevented).toBe(true);
    }
  });

  it("leaves a dialog form alone, and still cancels a dialog form's button that posts", () => {
    document.body.innerHTML = '<form id="d" method="dialog"><button id="ok">OK</button><button id="post" formmethod="post" formaction="https://example.invalid/x">Send</button></form>';
    const form = document.getElementById("d")!;
    expect(submit(form, document.getElementById("ok")!).defaultPrevented).toBe(false);
    expect(submit(form, document.getElementById("post")!).defaultPrevented).toBe(true);
  });

  it("drops form.submit() aimed at the artifact's own about: URL, and hands any other to the browser", () => {
    document.body.innerHTML = '<form id="self"></form><form id="out" action="https://example.invalid/post" method="post"></form>';
    nativeSubmit.mockClear();
    const self = document.getElementById("self") as HTMLFormElement;
    Object.defineProperty(self, "action", { value: "about:srcdoc" });
    self.submit();
    expect(nativeSubmit).not.toHaveBeenCalled();
    (document.getElementById("out") as HTMLFormElement).submit();
    expect(nativeSubmit).toHaveBeenCalledOnce();
  });
});
