// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";

const fixture = vi.hoisted(() => ({ selfHosted: true as boolean | null, api: vi.fn() }));
vi.mock("@/state/api", () => ({ api: fixture.api }));
vi.mock("@/lib/use-self-hosted", () => ({ useSelfHosted: () => fixture.selfHosted }));
vi.mock("@/lib/product-analytics", () => ({ setUsageAnalytics: vi.fn(), usageSharingChanged: vi.fn() }));
const { DataSharingRows } = await import("./DataSharingRows");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
let enabled: boolean;
let link: () => Promise<{ connected: boolean; accountLinked?: boolean }>;

beforeEach(() => {
  setLocale("en");
  fixture.selfHosted = true;
  enabled = true;
  link = async () => ({ connected: false });
  fixture.api.mockReset();
  fixture.api.mockImplementation(async (path: string, init?: RequestInit) => {
    if (path === "/api/dashboard/link") return link();
    if (path === "/api/dashboard/usage-signals") {
      if (init?.body) enabled = JSON.parse(String(init.body)).enabled;
      return { enabled, notes: null, askUsage: false, askNotes: false };
    }
    throw new Error(`Unexpected path: ${path}`);
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });
const render = () => act(async () => root.render(createElement(DataSharingRows)));
const toggle = () => host.querySelector<HTMLButtonElement>("[data-help-improve]");

describe("self-hosted help improve visibility", () => {
  it("hides the unlinked option without changing the saved choice or the other privacy rows", async () => {
    await render();
    expect(toggle()).toBeNull();
    expect(host.textContent).not.toContain("Help improve dusk bot");
    expect(host.querySelector("[data-session-notes]")).not.toBeNull();
    expect(host.querySelector('[data-panel-page="shared-data"]')).not.toBeNull();
    expect(enabled).toBe(true);
    expect(fixture.api.mock.calls.every(([, init]) => !init?.method || init.method === "GET")).toBe(true);
  });

  it("waits for a confirmed link, then preserves the working switch", async () => {
    let finish!: (value: { connected: boolean; accountLinked?: boolean }) => void;
    link = () => new Promise(resolve => { finish = resolve; });
    await render();
    expect(toggle()).toBeNull();
    await act(async () => finish({ connected: true, accountLinked: true }));
    expect(toggle()?.getAttribute("aria-checked")).toBe("true");
    await act(async () => toggle()!.click());
    expect(enabled).toBe(false);
    expect(toggle()?.getAttribute("aria-checked")).toBe("false");
    expect(fixture.api).toHaveBeenCalledWith("/api/dashboard/usage-signals", { method: "PUT", body: '{"enabled":false}' });
  });

  it.each([false, undefined])("hides connected enrollment without a confirmed account (%s)", async (accountLinked) => {
    link = async () => ({ connected: true, accountLinked });
    await render();
    expect(toggle()).toBeNull();
    expect(enabled).toBe(true);
    expect(fixture.api.mock.calls.every(([, init]) => !init?.method || init.method === "GET")).toBe(true);
  });

  it("keeps the option hidden when link status cannot be read", async () => {
    link = async () => { throw new Error("Unavailable"); };
    await render();
    expect(toggle()).toBeNull();
  });

  it("keeps desktop and cloud behavior without requiring the workspace link", async () => {
    fixture.selfHosted = false;
    await render();
    expect(toggle()).not.toBeNull();
    expect(fixture.api).not.toHaveBeenCalledWith("/api/dashboard/link");
  });

  it("does not flash the option while the deployment type is unknown", async () => {
    fixture.selfHosted = null;
    await render();
    expect(toggle()).toBeNull();
    expect(fixture.api).not.toHaveBeenCalledWith("/api/dashboard/link");
  });
});
