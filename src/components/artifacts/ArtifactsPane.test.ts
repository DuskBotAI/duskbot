// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const answer = vi.fn();
vi.mock("@/state/api", () => ({ api: (path: string) => answer(path) }));
const dispatch = vi.fn();
vi.mock("@/state/store", async (real) => ({ ...(await real<object>()), useStore: () => ({ dispatch, state: {} }) }));
const opened = vi.fn(async (_card: unknown) => {});
vi.mock("./artifact-data", async (real) => ({ ...(await real<object>()), openListedArtifact: (card: unknown) => opened(card) }));

const { ArtifactsPane, inTab, madeByLine, shownArtifacts } = await import("./ArtifactsPane");
const { conversationArtifacts } = await import("./ArtifactsSection");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const now = Date.now();
const base = { kind: "doc", format: "pm", state: "active", share: { level: "private", linkRole: "view", pinnedVersion: null }, createdAt: 1, viewCount: 0 } as const;
const mine = { ...base, id: "a1", title: "Launch plan", head: 12, role: "owner", owner: { name: "Sid" }, createdBy: { kind: "bot", botName: "Nova" }, updatedAt: now - 3 * 60_000, url: "https://artifacts.dusk.bot/a/a1" };
const typed = { ...base, id: "a2", title: "Notes", head: 1, role: "owner", owner: { name: "Sid" }, createdBy: { kind: "person" }, updatedAt: now, url: "https://artifacts.dusk.bot/a/a2" };
const shared = { ...base, id: "a3", title: "Offsite", head: 5, role: "editor", owner: { name: "Priya Raman" }, createdBy: { kind: "person" }, share: { ...base.share, level: "invited" }, updatedAt: now, url: "https://artifacts.dusk.bot/a/a3" };

let root: Root | null = null;
const flush = () => act(async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); });
async function mount() {
  const host = document.createElement("div");
  document.body.append(host);
  act(() => { root = createRoot(host); root.render(createElement(ArtifactsPane)); });
  await flush();
  return host;
}

beforeEach(() => { answer.mockReset(); dispatch.mockReset(); opened.mockClear(); });
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });

describe("the Artifacts pane", () => {
  it("names who each one is from and sorts them by who made them", () => {
    expect([mine, typed, shared].map((a) => madeByLine(a as never))).toEqual(["Nova made it", "You made it", "From Priya Raman"]);
    expect([mine, typed, shared].filter(inTab("shared") as never).map((a) => a.id)).toEqual(["a3"]);
    expect([mine, typed, shared].filter(inTab("bots") as never).map((a) => a.id)).toEqual(["a1"]);
    expect([mine, typed, shared].filter(inTab("you") as never).map((a) => a.id)).toEqual(["a2"]);
  });

  it("keeps the newest first and narrows by kind and by every word of the title", () => {
    const app = { ...typed, id: "a4", title: "Café budget", kind: "app", format: "html", updatedAt: now + 1 };
    const all = [mine, typed, shared, app] as never[];
    expect(shownArtifacts(all, "all", "all", "").map((a) => a.id)).toEqual(["a4", "a2", "a3", "a1"]);
    expect(shownArtifacts(all, "all", "app", "").map((a) => a.id)).toEqual(["a4"]);
    expect(shownArtifacts(all, "all", "doc", "plan LAUNCH").map((a) => a.id)).toEqual(["a1"]);
    expect(shownArtifacts(all, "all", "all", "cafe").map((a) => a.id)).toEqual(["a4"]);
    expect(shownArtifacts(all, "shared", "app", "")).toEqual([]);
  });

  it("lists rows newest first with the version and opens one in the app", async () => {
    answer.mockResolvedValue({ ok: true, artifacts: [mine, typed, shared] });
    const host = await mount();
    expect(answer).toHaveBeenCalledWith("/api/artifacts");
    const rows = [...host.querySelectorAll<HTMLButtonElement>("[data-artifact-row]")];
    expect(rows.map((row) => row.dataset.artifactRow)).toEqual(["a2", "a3", "a1"]);
    expect(rows[2]!.textContent).toContain("Nova made it");
    expect(rows[2]!.textContent).toContain("v12");
    expect(host.querySelector("[data-artifacts-filter='who:shared']")!.textContent).toBe("Shared with me1");
    act(() => host.querySelector<HTMLButtonElement>("[data-artifacts-filter='who:shared']")!.click());
    expect(host.querySelector("[data-artifacts-filter='who:shared']")!.getAttribute("aria-pressed")).toBe("true");
    expect([...host.querySelectorAll<HTMLElement>("[data-artifact-row]")].map((row) => row.dataset.artifactRow)).toEqual(["a3"]);
    act(() => host.querySelector<HTMLButtonElement>("[data-artifact-row=a3]")!.click());
    expect(opened).toHaveBeenCalledWith(expect.objectContaining({ id: "a3" }));
  });

  it("says when a search matches nothing and clears it back to every artifact", async () => {
    answer.mockResolvedValue({ ok: true, artifacts: [mine, typed, shared] });
    const host = await mount();
    const search = host.querySelector<HTMLInputElement>("[data-artifacts-search]")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search, "zebra");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(host.querySelectorAll("[data-artifact-row]")).toHaveLength(0);
    expect(host.querySelector("[data-artifacts-nomatch]")!.textContent).toContain("Nothing matches “zebra”");
    act(() => host.querySelector<HTMLButtonElement>("[data-artifacts-clear]")!.click());
    expect(host.querySelectorAll("[data-artifact-row]")).toHaveLength(3);
    expect(search.value).toBe("");
  });

  it("marks an artifact under review or taken down in words", async () => {
    answer.mockResolvedValue({ ok: true, artifacts: [{ ...mine, state: "under_review" }, { ...typed, state: "taken_down" }, shared] });
    const host = await mount();
    expect(host.querySelector("[data-artifact-row=a1] [data-artifact-held]")!.textContent).toBe("Under review");
    expect(host.querySelector("[data-artifact-row=a2] [data-artifact-held]")!.textContent).toBe("Taken down");
    expect(host.querySelector("[data-artifact-row=a3] [data-artifact-held]")).toBeNull();
  });

  it("asks to sign in when this computer has no dusk sign-in, and offers a retry when the list didn't arrive", async () => {
    answer.mockResolvedValue({ ok: false, reason: "sign_in", artifacts: [] });
    let host = await mount();
    act(() => host.querySelector<HTMLButtonElement>("[data-artifacts-notice] button")!.click());
    expect(dispatch).toHaveBeenCalledWith({ type: "openCloudAdd", source: "app_settings", signIn: true });
    act(() => root?.unmount());
    answer.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ ok: true, artifacts: [] });
    host = await mount();
    expect(host.textContent).toContain("Your artifacts didn't load");
    act(() => host.querySelector<HTMLButtonElement>("[data-artifacts-notice] button")!.click());
    await flush();
    expect(answer).toHaveBeenLastCalledWith("/api/artifacts?fresh=1");
    expect(host.querySelector("[data-panel-empty=artifacts]")).not.toBeNull();
  });

  it("a self-hosted server with no link says so, and Link now asks the app to link it, then lists", async () => {
    const now = vi.fn(async () => ({ linked: 1 }));
    window.duskDesktop = { artifactsLink: { now } } as never;
    try {
      answer.mockResolvedValueOnce({ ok: false, reason: "link", artifacts: [] }).mockResolvedValueOnce({ ok: true, artifacts: [mine] });
      const host = await mount();
      expect(host.textContent).toContain("Link this server to see your artifacts");
      expect(host.textContent).not.toContain("couldn't reach");
      const button = host.querySelector<HTMLButtonElement>("[data-artifacts-notice] button")!;
      expect(button.textContent).toBe("Link now");
      act(() => button.click());
      await flush();
      expect(now).toHaveBeenCalledTimes(1);
      expect(answer).toHaveBeenLastCalledWith("/api/artifacts?fresh=1");
      expect([...host.querySelectorAll<HTMLElement>("[data-artifact-row]")].map((row) => row.dataset.artifactRow)).toEqual(["a1"]);
    } finally { delete (window as { duskDesktop?: unknown }).duskDesktop; }
  });

  it("in a browser, an unlinked server says where it gets linked", async () => {
    answer.mockResolvedValueOnce({ ok: false, reason: "link", artifacts: [] });
    const host = await mount();
    expect(host.textContent).toContain("Open this server once in the dusk bot app");
    expect(host.querySelector("[data-artifacts-notice] button")!.textContent).toBe("Try again");
  });

  it("recovers by itself: a failed list is asked again in the background, with a new credential, backing off", async () => {
    vi.useFakeTimers();
    try {
      answer.mockResolvedValueOnce({ ok: false, reason: "unavailable", artifacts: [] })
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValueOnce({ ok: true, artifacts: [mine] });
      const host = await mount();
      expect(host.textContent).toContain("Your artifacts didn't load");
      await act(async () => { await vi.advanceTimersByTimeAsync(2_000); });
      expect(answer).toHaveBeenCalledTimes(2);
      expect(answer).toHaveBeenLastCalledWith("/api/artifacts?fresh=1");
      expect(host.textContent).toContain("Your artifacts didn't load");
      await act(async () => { await vi.advanceTimersByTimeAsync(3_999); });
      expect(answer).toHaveBeenCalledTimes(2);
      await act(async () => { await vi.advanceTimersByTimeAsync(1); });
      expect(answer).toHaveBeenCalledTimes(3);
      expect([...host.querySelectorAll<HTMLElement>("[data-artifact-row]")].map((row) => row.dataset.artifactRow)).toEqual(["a1"]);
    } finally { vi.useRealTimers(); }
  });

  it("does not keep asking when a retry can't fix it (a limit, a refusal), and stops asking once the pane closes", async () => {
    vi.useFakeTimers();
    try {
      answer.mockResolvedValue({ ok: false, reason: "refused", artifacts: [] });
      let host = await mount();
      expect(host.textContent).toContain("Your artifacts didn't load");
      await act(async () => { await vi.advanceTimersByTimeAsync(120_000); });
      expect(answer).toHaveBeenCalledTimes(1);
      act(() => root?.unmount());
      answer.mockReset();
      answer.mockResolvedValue({ ok: false, reason: "unavailable", artifacts: [] });
      host = await mount();
      act(() => root?.unmount());
      root = null;
      await act(async () => { await vi.advanceTimersByTimeAsync(120_000); });
      expect(answer).toHaveBeenCalledTimes(1);
      void host;
    } finally { vi.useRealTimers(); }
  });

  it("fills in by itself after a sign-in elsewhere in the app", async () => {
    vi.useFakeTimers();
    try {
      answer.mockResolvedValueOnce({ ok: false, reason: "sign_in", artifacts: [] }).mockResolvedValueOnce({ ok: true, artifacts: [mine] });
      const host = await mount();
      expect(host.querySelector("[data-artifacts-notice]")).not.toBeNull();
      await act(async () => { await vi.advanceTimersByTimeAsync(2_000); });
      expect(host.querySelector("[data-artifact-row=a1]")).not.toBeNull();
    } finally { vi.useRealTimers(); }
  });
});

describe("the bot panel's Artifacts line", () => {
  it("keeps each artifact once, at its newest card, newest first", () => {
    const card = (id: string, version: number) => ({ id, title: id, kind: "doc", format: "pm", version, url: "", change: "updated", share: "private", updatedAt: 1 });
    const messages = [{ id: "1", at: 1, artifact: card("x", 1) }, { id: "2", at: 2, artifact: card("y", 1) }, { id: "3", at: 3, artifact: card("x", 2) }, { id: "4", at: 4 }];
    expect(conversationArtifacts(messages as never).map((e) => [e.card.id, e.card.version])).toEqual([["x", 2], ["y", 1]]);
  });
});
