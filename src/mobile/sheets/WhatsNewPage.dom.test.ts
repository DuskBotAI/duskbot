// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

const answer = vi.hoisted(() => ({ send: (_releases: unknown[]) => {} }));
vi.mock("../Sheet", () => ({ Sheet: ({ children }: { children: ReactNode }) => children }));
vi.mock("../platform", () => ({ usePlatform: () => ({ kind: "android", native: true, openExternal: vi.fn() }) }));
vi.mock("@/lib/release-notes", async (importOriginal) => {
  const { useEffect, useState } = await import("react");
  return {
    ...await importOriginal<typeof import("@/lib/release-notes")>(),
    useReleases: () => {
      const [releases, setReleases] = useState<unknown[] | null>(null);
      useEffect(() => { answer.send = setReleases; }, []);
      return releases;
    },
  };
});

import { WhatsNewPage } from "./UpdatesPage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it("says What's new is loading until the notes arrive", () => {
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(createElement(WhatsNewPage, { onClose: vi.fn() })));
  expect(host.querySelector('[role="status"]')).not.toBeNull();
  expect(host.querySelector("[data-whats-new-art]")).not.toBeNull();
  act(() => answer.send([{ version: "0.2.35", date: "2026-11-27", items: [{ text: "A phone line", area: "phone", kind: "fixed" }] }]));
  expect(host.querySelector('[role="status"]')).toBeNull();
  expect(host.textContent).toContain("A phone line");
  act(() => root.unmount());
});
