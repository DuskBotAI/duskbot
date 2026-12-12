// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

const copied: string[] = [];
vi.mock("../lib/copy", () => ({ copyText: async (text: string) => { copied.push(text); return true; } }));
vi.mock("../lib/toast", () => ({ toast: vi.fn() }));
const { OpenInBrowser, panelBarMenu } = await import("./ViewerBar");
const { VersionSwitcher, showsVersions } = await import("./VersionSwitcher");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const render = (element: ReturnType<typeof createElement>) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(element));
  return { host, done: () => act(() => root.unmount()) };
};

describe("the panel's bar", () => {
  it("shows versions only once there is more than one; the full page always does", () => {
    expect(showsVersions(1, true)).toBe(false);
    expect(showsVersions(4, true)).toBe(true);
    expect(showsVersions(1, false)).toBe(true);
  });

  it("says just the version between the arrows", () => {
    const v = (n: number) => ({ n, via: "bot" as const, author: { name: "Nova", bot: "Nova" }, bytes: 10, createdAt: Date.now() - n });
    const { host, done } = render(createElement(VersionSwitcher, { versions: [v(4), v(3), v(2), v(1)], head: 4, viewing: 3, onView: () => {}, compact: true, steps: true, short: true }));
    const label = host.querySelector("[data-version-label]")!.textContent!;
    expect(label).toContain("v3");
    expect(label).not.toContain("of");
    expect(host.querySelector('button[aria-label="Previous version"]')).not.toBeNull();
    done();
  });

  it("Open in browser asks the desktop to open the artifact's page in the browser", () => {
    const assign = vi.fn();
    const where = window.location;
    Object.defineProperty(window, "location", { configurable: true, value: { ...where, assign } });
    const { host, done } = render(createElement(OpenInBrowser));
    const button = host.querySelector("button")!;
    expect(button.getAttribute("aria-label")).toBe("Open in browser");
    act(() => button.click());
    expect(assign).toHaveBeenCalledWith("/__panel/browser");
    done();
    Object.defineProperty(window, "location", { configurable: true, value: where });
  });

  it("keeps View code and Copy in More", async () => {
    const onCode = vi.fn();
    const items = panelBarMenu({ isApp: true, code: false, onCode, read: () => "<p>hi</p>" }).filter((entry) => entry !== "divider");
    expect(items.map((item) => item.label)).toEqual(["View code", "Copy"]);
    items[0]!.onSelect();
    expect(onCode).toHaveBeenCalledWith(true);
    items[1]!.onSelect();
    await Promise.resolve(); await Promise.resolve();
    expect(copied).toEqual(["<p>hi</p>"]);
    expect(panelBarMenu({ isApp: false, code: false, onCode, read: () => "# Doc" }).filter((entry) => entry !== "divider").map((item) => item.label)).toEqual(["Copy"]);
  });
});
