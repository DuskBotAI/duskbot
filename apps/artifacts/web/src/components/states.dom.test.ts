// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ErrorBoundary } from "./ErrorBoundary";
import { Avatar } from "./ui";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("avatar", () => {
  it("shows initials when the photo doesn't load", () => {
    act(() => root.render(createElement(Avatar, { name: "Ada Lovelace", src: "https://lh3.googleusercontent.com/a/x" })));
    const img = host.querySelector("img")!;
    expect(img).not.toBeNull();
    act(() => { img.dispatchEvent(new Event("error")); });
    expect(host.querySelector("img")).toBeNull();
    expect(host.textContent).toBe("AL");
  });
  it("tries a new photo address again", () => {
    act(() => root.render(createElement(Avatar, { name: "Ada Lovelace", src: "https://a.test/1" })));
    act(() => { host.querySelector("img")!.dispatchEvent(new Event("error")); });
    act(() => root.render(createElement(Avatar, { name: "Ada Lovelace", src: "https://a.test/2" })));
    expect(host.querySelector("img")?.getAttribute("src")).toBe("https://a.test/2");
  });
});

describe("error boundary", () => {
  it("shows an error card with Reload instead of a blank page", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const Broken = () => { throw new Error("boom"); };
    act(() => root.render(createElement(ErrorBoundary, null, createElement(Broken))));
    expect(host.querySelector("h1")?.textContent).toBe("This page didn't load");
    expect(host.querySelector("button")?.textContent).toBe("Reload");
    expect(host.textContent).not.toContain("boom");
    quiet.mockRestore();
  });
});
