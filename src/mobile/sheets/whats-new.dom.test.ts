// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import type { Release } from "@/lib/release-notes";

const read = vi.hoisted(() => ({ releases: null as Release[] | null }));
vi.mock("@/lib/release-notes", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/release-notes")>(),
  useReleases: () => read.releases,
}));

import { PlatformContext, webPlatform } from "../platform";
import { WhatsNewPage } from "./UpdatesPage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement, root: Root;
const render = (releases: Release[] | null) => {
  read.releases = releases;
  act(() => root.render(createElement(PlatformContext, { value: webPlatform() }, createElement(WhatsNewPage, { onClose: () => {} }))));
};
const page = () => document.querySelector<HTMLElement>("[data-whats-new]")!;
const loading = () => page().querySelector("[data-whats-new-loading]");

beforeEach(() => { host = document.body.appendChild(document.createElement("div")); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe("What's new", () => {
  it("says it is loading while the notes are read, then shows them", () => {
    render(null);
    expect(loading()?.getAttribute("role")).toBe("status");
    expect(loading()?.textContent).toBe(t("loading.status"));
    render([{ version: "0.2.51", date: "2026-12-29", items: [{ text: "Held messages fit", area: "phone", kind: "fixed" }] }]);
    expect(loading()).toBeNull();
    expect(page().textContent).toContain("Held messages fit");
  });

  it("stops loading when there are no notes to read", () => {
    render([]);
    expect(loading()).toBeNull();
    expect(page().textContent).toContain(t("whatsNew.none"));
  });
});
