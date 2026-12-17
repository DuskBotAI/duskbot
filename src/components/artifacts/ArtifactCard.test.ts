// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ChatArtifactCard } from "../../../shared/artifacts";

const external = vi.fn(async (_url: string) => {});
vi.mock("@/lib/app-links", () => ({ openExternalLink: (url: string) => external(url) }));

const { ArtifactCard } = await import("./ArtifactCard");
const { StoreContext } = await import("@/state/store");
const { artifactMetaLine, openArtifact, safeArtifactUrl, shareLabel } = await import("./artifact-data");
const { artifactPanelState, noteThreadShown, resetArtifactPanelForTests } = await import("./panel-state");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOW = 1_800_000_000_000;
const doc: ChatArtifactCard = {
  id: "a0123456789abcdefghijk", title: "Launch plan", kind: "doc", format: "pm", version: 3, url: "https://artifacts.dusk.bot/a/a0123456789abcdefghijk",
  change: "updated", lines: ["Launch plan", "Ship the beta on Friday"], share: "link", updatedAt: NOW - 2 * 60_000,
};
const app: ChatArtifactCard = { ...doc, id: "a9876543210abcdefghijk", title: "Tip calculator", kind: "app", format: "html", version: 1, change: "created", lines: undefined, share: "private" };

let root: Root | null = null;
function mount(card: ChatArtifactCard) {
  const host = document.createElement("div");
  document.body.append(host);
  act(() => { root = createRoot(host); root.render(createElement(ArtifactCard, { message: { id: "m1", role: "bot", kind: "text", text: "", at: 1, artifact: card } as never })); });
  return host;
}
const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });

beforeEach(() => { external.mockClear(); delete (window as { duskDesktop?: unknown }).duskDesktop; });
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

describe("the card's @", () => {
  const mountIn = (config: Record<string, unknown> | null) => {
    const host = document.createElement("div");
    document.body.append(host);
    const card = createElement(ArtifactCard, { message: { id: "m1", role: "bot", kind: "text", text: "", at: 1, artifact: doc } as never, threadId: "t1" });
    act(() => { root = createRoot(host); root.render(config ? createElement(StoreContext.Provider, { value: { state: { config }, dispatch: () => {} } as never }, card) : card); });
    return host;
  };
  it("is offered only by a server that reads what a message points at", () => {
    expect(mountIn({ references: { files: false } }).querySelector("[data-mention-card]")?.getAttribute("aria-label")).toBe("Mention Launch plan in your message");
    act(() => root?.unmount()); document.body.innerHTML = "";
    expect(mountIn({}).querySelector("[data-mention-card]")).toBeNull();
    act(() => root?.unmount()); document.body.innerHTML = "";
    expect(mountIn(null).querySelector("[data-mention-card]")).toBeNull();
  });
});

describe("artifact data", () => {
  it("names who can see it", () => {
    expect(["private", "invited", "link", "public"].map((level) => shareLabel(level as never))).toEqual(["Private", "Shared", "Link", "Public"]);
  });

  it("says the version and the change, never how long ago", () => {
    expect(artifactMetaLine(doc)).toBe("Version 3 · Updated");
    expect(artifactMetaLine(app)).toBe("Version 1 · Created");
  });

  it("only trusts web links", () => {
    expect(safeArtifactUrl(doc.url)).toBe(doc.url);
    expect(safeArtifactUrl("http://localhost:8790/a/x")).toBe("http://localhost:8790/a/x");
    expect(safeArtifactUrl("http://127.0.0.1:8790/a/x")).toBe("http://127.0.0.1:8790/a/x");
    for (const bad of ["http://artifacts.dusk.bot/a/x", "javascript:alert(1)", "file:///etc/passwd", "not a url", "", undefined]) expect(safeArtifactUrl(bad)).toBeNull();
  });

  it("opens through the desktop bridge when it opens", async () => {
    const openPage = vi.fn(async () => ({ opened: true as const }));
    await openArtifact(doc, { cloudAccount: { openPage } } as never, external);
    expect(openPage).toHaveBeenCalledWith("artifacts", doc.id);
    expect(external).not.toHaveBeenCalled();
  });

  it("falls back to the link when the bridge is signed out, rejects or is missing", async () => {
    await openArtifact(doc, { cloudAccount: { openPage: async () => ({ signedOut: true }) } } as never, external);
    await openArtifact(doc, { cloudPlan: { openPage: async () => { throw new Error("older desktop"); } } } as never, external);
    await openArtifact(doc, undefined, external);
    expect(external.mock.calls).toEqual([[doc.url], [doc.url], [doc.url]]);
  });

  it("skips the bridge in a remote window and never opens a link that is not a web page", async () => {
    const openPage = vi.fn(async () => ({ opened: true as const }));
    await openArtifact(doc, { remoteClient: { active: true }, cloudAccount: { openPage } } as never, external);
    expect(openPage).not.toHaveBeenCalled();
    expect(external).toHaveBeenCalledWith(doc.url);
    external.mockClear();
    await openArtifact({ ...doc, url: "javascript:alert(1)" }, undefined, external);
    expect(external).not.toHaveBeenCalled();
  });
});

describe("the chat's artifact card", () => {
  it("shows a doc with its peek, share and Open, and opens its link outside the desktop app", async () => {
    const host = mount(doc);
    const card = host.querySelector<HTMLButtonElement>("button[data-artifact-card]")!;
    expect(card.getAttribute("aria-label")).toBe("Open Launch plan");
    expect(card.textContent).toContain("Version 3 · Updated");
    expect(card.textContent).not.toMatch(/ago|just now/i);
    expect(host.querySelector("[data-version-run]")!.getAttribute("data-version-run")).toBe("3");
    expect(host.querySelector("[data-artifact-share=link]")!.textContent).toBe("Link");
    expect(host.querySelector("[data-artifact-peek=doc]")!.textContent).toContain("Ship the beta on Friday");
    act(() => card.click());
    await flush();
    expect(external).toHaveBeenCalledWith(doc.url);
  });

  it("shows an app with no peek, keeps Private on its chip, and has Copy link", () => {
    const host = mount(app);
    expect(host.querySelector("[data-artifact-peek]")).toBeNull();
    expect(host.querySelector("[data-artifact-share=private]")!.textContent).toBe("Private");
    expect(host.querySelector("button[data-artifact-copy]")!.getAttribute("aria-label")).toBe("Copy link to Tip calculator");
  });

  it("hides Copy link when the link is not a web page", () => {
    const host = mount({ ...doc, url: "javascript:alert(1)" });
    expect(host.querySelector("button[data-artifact-copy]")).toBeNull();
  });

  it("lets the share chip wrap under the meta line on a narrow screen, where the run and the change word drop", () => {
    const meta = mount(doc).querySelector("[data-artifact-meta]")!;
    expect(meta.className.split(" ")).toContain("flex-wrap");
    const spare = meta.querySelector("[data-artifact-meta-spare]")!;
    expect(spare.textContent).toBe(" · Updated");
    expect(spare.className).toBe("@max-[25rem]:hidden");
    expect(meta.querySelector("[data-version-run]")!.getAttribute("class")).toContain("@max-[25rem]:hidden");
    expect(spare.parentElement!.textContent).toBe("Version 3 · Updated");
  });

  it("opens the peek on the doc's first lines without repeating its title, headings set apart", () => {
    const host = mount({ ...doc, lines: ["Launch plan", "Ship the beta on Friday, then watch sign-ups for a week.", "Risks", "Store review can take three days."] });
    const peek = host.querySelector("[data-artifact-peek=doc]")!;
    expect(peek.textContent).not.toContain("Launch plan");
    expect([...peek.children].map((line) => line.hasAttribute("data-peek-heading"))).toEqual([false, true, false]);
  });

  it("shows an edited doc's lines without markdown's backslash escapes", () => {
    const host = mount({ ...doc, version: 2, lines: ["\\[Product Name\\] Launch Announcement", "Price: \\$20 \\*early\\*"] });
    const peek = host.querySelector("[data-artifact-peek=doc]")!;
    expect(peek.textContent).toContain("[Product Name] Launch Announcement");
    expect(peek.textContent).not.toContain("\\");
  });

  it("lets a long title wrap to two lines instead of cutting it short", () => {
    const title = mount({ ...doc, title: "Quarterly operating review for the northern region garden cooperative, with every appendix" }).querySelector("[data-artifact-title]")!;
    expect(title.className).toContain("line-clamp-2");
    expect(title.getAttribute("dir")).toBe("auto");
  });

  it("marks a card that just arrived, so its newest save pops in, and leaves one read back from history still", () => {
    const at = (when: number) => {
      const host = document.createElement("div");
      document.body.append(host);
      act(() => { root = createRoot(host); root.render(createElement(ArtifactCard, { message: { id: "m1", role: "bot", kind: "text", text: "", at: when, artifact: doc } as never })); });
      const arrived = host.querySelector("[data-artifact-arrived]") !== null;
      act(() => root?.unmount());
      return arrived;
    };
    expect(at(Date.now() - 400)).toBe(true);
    expect(at(Date.now() - 3 * 60_000)).toBe(false);
  });

  it("takes every transition from the motion tokens", () => {
    const host = mount(doc);
    const timed = [...host.querySelectorAll<HTMLElement>("[class*='transition-']")];
    expect(timed.length).toBe(3);
    for (const el of timed) expect(el.className).toMatch(/duration-\(--dusk-duration-normal\) ease-\(--dusk-ease-out\)/);
    expect(host.innerHTML).not.toMatch(/duration-\[|duration-\d/);
  });
});

describe("the card beside the chat", () => {
  const desktopWithPanel = () => {
    (window as { duskDesktop?: unknown }).duskDesktop = { cloudAccount: { openPage: vi.fn(async () => ({ opened: true as const })), artifactsPanel: { open: vi.fn(), place: vi.fn(), hide: vi.fn(), focus: vi.fn(), onEvent: () => () => {} } } };
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1440 });
  };
  beforeEach(() => resetArtifactPanelForTests());

  it("opens the artifact beside the chat at the card's version, and says Viewing while it shows there", async () => {
    desktopWithPanel();
    const host = mount({ ...doc, version: 2 });
    act(() => host.querySelector<HTMLButtonElement>("button[data-artifact-card]")!.click());
    await flush();
    expect(artifactPanelState().open).toMatchObject({ id: doc.id, version: 2, title: "Launch plan", kind: "doc" });
    expect(external).not.toHaveBeenCalled();
    expect(host.querySelector("[data-artifact-open]")!.textContent).toBe("ViewingViewing");
    expect(host.querySelector("button[data-artifact-card]")!.getAttribute("aria-current")).toBe("true");
  });

  it("opens a new artifact by itself, once, and leaves one read back from history alone", async () => {
    desktopWithPanel();
    const at = (when: number, id: string) => {
      const host = document.createElement("div");
      document.body.append(host);
      act(() => { root = createRoot(host); root.render(createElement(ArtifactCard, { message: { id, role: "bot", kind: "text", text: "", at: when, artifact: doc } as never, threadId: "t1" })); });
      act(() => root?.unmount());
    };
    noteThreadShown("t1", Date.now() - 5_000);
    at(Date.now() - 3 * 60_000, "old");
    expect(artifactPanelState().open).toBeNull();
    at(Date.now() - 200, "new");
    expect(artifactPanelState().open).toMatchObject({ id: doc.id, version: 3, threadId: "t1" });
  });

  it("leaves a card that landed before the person came to this chat alone, and moves the panel to an update", async () => {
    desktopWithPanel();
    const at = (when: number, id: string, version: number) => {
      const host = document.createElement("div");
      document.body.append(host);
      act(() => { root = createRoot(host); root.render(createElement(ArtifactCard, { message: { id, role: "bot", kind: "text", text: "", at: when, artifact: { ...doc, version } } as never, threadId: "t2" })); });
      act(() => root?.unmount());
    };
    noteThreadShown("t2", Date.now() - 1_000);
    at(Date.now() - 3_000, "landed-before", 3);
    expect(artifactPanelState().open).toBeNull();
    at(Date.now() - 100, "made", 3);
    expect(artifactPanelState().open).toMatchObject({ version: 3 });
    at(Date.now() - 50, "updated", 4);
    expect(artifactPanelState().open).toMatchObject({ id: doc.id, version: 4 });
  });

  it("falls back to its own window when the window is too narrow to dock it", async () => {
    desktopWithPanel();
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 800 });
    const host = mount(doc);
    act(() => host.querySelector<HTMLButtonElement>("button[data-artifact-card]")!.click());
    await flush();
    expect(artifactPanelState().open).toBeNull();
    expect((window as unknown as { duskDesktop: { cloudAccount: { openPage: ReturnType<typeof vi.fn> } } }).duskDesktop.cloudAccount.openPage).toHaveBeenCalledWith("artifacts", doc.id);
  });
});
