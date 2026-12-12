// @vitest-environment happy-dom
import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@/testing/quiet-canceled-animations";
import type { Bot, InstanceInfo, Message } from "@/state/store";
import type { RuntimeEvent } from "../../shared/runtime-events";
import type { ArtifactDraft, ChatArtifactCard } from "../../shared/artifacts";
import type { ApprovalModeSelector } from "./ApprovalModeSelector";
import type { ModelPicker } from "./ModelPicker";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const dispatch = vi.hoisted(() => vi.fn());
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return { ...original, useStore: () => ({
    state: { ...original.initialState, config: { features: { artifacts: true } }, instances: [{ instanceId: "test", driverKind: "claudeAgent", displayName: "Test", snapshot: { state: "available" }, models: { default: "profile-default", options: [] } } as unknown as InstanceInfo] },
    dispatch,
  }) };
});
vi.mock("./DesktopCapabilities", async (importOriginal) => ({
  ...await importOriginal<typeof import("./DesktopCapabilities")>(),
  useDesktopCapabilities: () => ({ capabilities: { dictation: { available: false }, host: { packaged: true, platform: "other" }, localComputer: { available: false, reasonCode: "x", message: "" } }, ready: true }),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("./SidebarPopoverMenu", async (importOriginal) => ({
  ...await importOriginal<typeof import("./SidebarPopoverMenu")>(),
  SidebarPopoverMenu: (props: { renderTrigger: (state: { open: boolean }) => unknown }) => props.renderTrigger({ open: false }),
}));
vi.mock("@/lib/cloud-guest", () => ({ useCanWriteIn: () => null, useReactor: () => "user" }));
vi.mock("./ModelPicker", () => ({ ModelPicker: (_props: ComponentProps<typeof ModelPicker>) => createElement("span") }));
vi.mock("./ApprovalModeSelector", () => ({ ApprovalModeSelector: (_props: ComponentProps<typeof ApprovalModeSelector>) => createElement("span") }));

const { ChatView } = await import("./ChatView");
const { noteTurnEvent, resetTurnLive } = await import("@/state/turn-status");
const { resetLandedReplies } = await import("@/hooks/use-landed-reply");
const { resetSentTurns } = await import("@/state/sent-turn");
const { artifactPanelState, resetArtifactPanelForTests, showInPanel } = await import("./artifacts/panel-state");
const { onArtifactLanded } = await import("./artifacts/artifact-live");

const THREAD = "selected";
const started = Date.UTC(2026, 9, 23, 12, 0, 0);
const busyBot = (messages: Message[], busy = true): Bot => ({
  id: "bot", threadId: THREAD, name: "Pepper", title: "", description: "", color: "green",
  notifications: true, unread: false, busy, activity: busy ? "working" : "idle", turnStartedAt: busy ? started : undefined, messages,
  modelSelection: { instanceId: "test", model: "profile-default" },
  tasks: [{ threadId: THREAD, title: "Dashboard", createdAt: 1, busy, activity: busy ? "working" : "idle", turnStartedAt: busy ? started : undefined,
    modelSelection: { instanceId: "test", model: "thread-model" }, approvalMode: "full" }],
});
const ask: Message = { id: "ask", role: "user", kind: "text", at: started, text: "Make me a tip calculator I can keep" };
const intro: Message = { id: "intro", role: "bot", kind: "text", at: started + 5_000, text: "I'll make the app now.", turnId: "t1" };
const ID = "a0123456789abcdefghijk";
const card = (version: number, change: "created" | "updated", extra: Partial<ChatArtifactCard> = {}): ChatArtifactCard => ({
  id: ID, title: "Tip calculator", kind: "app", format: "html", version, url: `https://artifacts.dusk.bot/a/${ID}`, change, share: "private", updatedAt: started, ...extra,
});
const cardRow = (id: string, version: number, change: "created" | "updated", extra: Partial<ChatArtifactCard> = {}): Message =>
  ({ id, role: "bot", kind: "text", at: started + 30_000, text: "Made the app", turnId: "t1", artifact: card(version, change, extra) });
const call = (name: string, ok?: boolean, input = ""): Message =>
  ({ id: `call-${name}-${String(ok)}`, role: "bot", kind: "activity", at: started + 29_000, turnId: "t1", tool: { name, itemId: "toolu_art", input, ...(ok === undefined ? {} : { ok }) } });

let seq = 0;
const engine = (event: Partial<RuntimeEvent>) => act(() => noteTurnEvent({
  eventId: `e${++seq}`, provider: "claudeAgent", threadId: THREAD, createdAt: new Date().toISOString(), turnId: "t1", ...event,
} as RuntimeEvent));

let host: HTMLDivElement;
let root: Root;
const render = (shown: Bot) => act(() => root.render(createElement(ChatView, { bot: shown })));
const line = () => host.querySelector(".turn-presence");
const liveRow = () => host.querySelector<HTMLElement>("[data-artifact-live]");
const cards = () => host.querySelectorAll("[data-artifact-card]");
const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, " ").trim() ?? null;
const writing = (artifact: ArtifactDraft) => engine({ type: "turn.progress", activity: "tool", tool: "mcp__agents__create_artifact", itemId: "toolu_art", bytes: 9000, artifact } as Partial<RuntimeEvent>);

beforeEach(() => {
  vi.useFakeTimers({ now: started + 72_000 });
  resetTurnLive();
  resetLandedReplies();
  resetSentTurns();
  resetArtifactPanelForTests();
  dispatch.mockClear();
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200, headers: { "content-type": "application/json" } })));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("an artifact being written", () => {
  it("shows as its card's place while the call streams, in place of the working line, with what it has reached", () => {
    engine({ type: "turn.started" });
    writing({ action: "create", title: "Tip calculator", kind: "app", lines: 214 });
    render(busyBot([ask, intro]));
    expect(liveRow()?.dataset.artifactLive).toBe("create");
    expect(text(liveRow()!.querySelector("[data-artifact-title]"))).toBe("Tip calculator");
    expect(text(liveRow()!.querySelector("[data-artifact-meta]"))).toBe("Writing · 214 lines");
    expect(liveRow()!.querySelector("[role=status]")?.textContent).toBe("Writing Tip calculator");
    expect(line(), "one working sign at a time: the row is the turn's").toBeNull();
    expect(cards()).toHaveLength(0);
  });

  it("names nothing it has not read yet: the working line until the call says what it writes, then a new app before its title", () => {
    engine({ type: "turn.started" });
    writing({ action: "create" });
    render(busyBot([ask, intro]));
    expect(liveRow()).toBeNull();
    expect(line()).not.toBeNull();
    writing({ action: "create", kind: "app" });
    render(busyBot([ask, intro]));
    expect(text(liveRow()!.querySelector("[data-artifact-title]"))).toBe("New app");
    expect(text(liveRow()!.querySelector("[data-artifact-meta]"))).toBe("Writing");
  });

  it("becomes the card in the same place once the card lands: one card, no row left behind", () => {
    engine({ type: "turn.started" });
    writing({ action: "create", title: "Tip calculator", kind: "app", lines: 300 });
    render(busyBot([ask, intro]));
    const column = liveRow()!.parentElement!.parentElement!;
    const at = [...column.children].indexOf(liveRow()!.parentElement!);
    engine({ type: "item.started", itemId: "toolu_art" } as Partial<RuntimeEvent>);
    render(busyBot([ask, intro, call("mcp__agents__create_artifact"), cardRow("card1", 1, "created")]));
    expect(liveRow(), "the card took over while the call still ran").toBeNull();
    expect(cards()).toHaveLength(1);
    expect([...column.children].findIndex((child) => child.querySelector("[data-artifact-card]")), "the card sits where the row was").toBe(at);
  });

  it("tells a listener once when a card lands, and not for one read back from history", () => {
    const seen: string[] = [];
    const stop = onArtifactLanded((landing) => seen.push(`${landing.messageId}:${landing.card.version}:${landing.threadId}`));
    try {
      render(busyBot([ask, cardRow("old", 1, "created")], false));
      render(busyBot([ask, cardRow("old", 1, "created"), { ...cardRow("new", 2, "updated"), at: Date.now() }], false));
      render(busyBot([ask, cardRow("old", 1, "created"), { ...cardRow("new", 2, "updated"), at: Date.now() }], false));
      expect(seen).toEqual([`new:2:${THREAD}`]);
    } finally {
      stop();
    }
  });

  it("shows an edit as the artifact's card updating to its next version, then the new version with what changed", () => {
    const before = cardRow("v1", 1, "created");
    const again: Message = { id: "ask2", role: "user", kind: "text", at: started + 40_000, text: "Split the total by person" };
    engine({ type: "turn.started" });
    engine({ type: "turn.progress", activity: "tool", tool: "mcp__agents__update_artifact", itemId: "toolu_art", artifact: { action: "update", id: ID, lines: 80 } } as Partial<RuntimeEvent>);
    render(busyBot([ask, before, again]));
    expect(liveRow()?.dataset.artifactLive).toBe("update");
    expect(text(liveRow()!.querySelector("[data-artifact-title]")), "the title comes from its card").toBe("Tip calculator");
    expect(liveRow()!.querySelector("[data-version-run]")?.getAttribute("data-version-run"), "its run shows the version being written").toBe("2");
    expect(text(liveRow()!.querySelector("[data-artifact-meta]"))).toBe("Updating · 80 lines");
    engine({ type: "item.started", itemId: "toolu_art" } as Partial<RuntimeEvent>);
    render(busyBot([ask, before, again, call("mcp__agents__update_artifact", undefined, `{"id":"${ID}"}`), cardRow("v2", 2, "updated", { note: "Totals now split by person" })]));
    expect(liveRow()).toBeNull();
    const newest = cards()[cards().length - 1]!;
    expect(text(newest.querySelector("[data-artifact-meta]"))).toContain("Version 2");
    expect(text(newest.querySelector("[data-artifact-note]"))).toBe("Totals now split by person");
  });

  it("falls back to the call's own row on an engine that streams no input", () => {
    engine({ type: "turn.started" });
    render(busyBot([ask, intro, call("create_artifact", undefined, '{"title":"Tip calculator","kind":"app","format":"html","content":"<!doctype')]));
    expect(text(liveRow()!.querySelector("[data-artifact-title]"))).toBe("Tip calculator");
  });

  it("brings the docked panel to the new version when it is open on that artifact", () => {
    vi.stubGlobal("innerWidth", 1600);
    window.duskDesktop = { cloudAccount: { artifactsPanel: {} } } as never;
    try {
      showInPanel({ id: ID, title: "Tip calculator", kind: "app", version: 1, threadId: THREAD });
      engine({ type: "turn.started" });
      render(busyBot([ask, cardRow("v1", 1, "created"), { ...cardRow("v2", 2, "updated"), at: Date.now() }]));
      expect(artifactPanelState().open).toMatchObject({ id: ID, version: 2 });
    } finally {
      delete (window as { duskDesktop?: unknown }).duskDesktop;
    }
  });
});

describe("an artifact that did not save", () => {
  const failed = call("mcp__agents__update_artifact", false, `{"id":"${ID}"}`);
  const again: Message = { id: "ask2", role: "user", kind: "text", at: started + 20_000, text: "Change the venue" };

  it("says so in the card's place once the turn ends, with one way to try again", () => {
    render(busyBot([ask, cardRow("v1", 1, "created"), again, failed], false));
    const row = host.querySelector("[data-artifact-failed]")!;
    expect(row.textContent).toBe("Tip calculator didn't saveNothing changed, so the last saved version is still there.Try again");
    act(() => (row.querySelector("button") as HTMLButtonElement).click());
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "send", botId: "bot", threadId: THREAD, text: "Please try saving \"Tip calculator\" again." }));
  });

  it("waits while the turn runs, and leaves no row once a later try saved it", () => {
    engine({ type: "turn.started" });
    render(busyBot([ask, cardRow("v1", 1, "created"), again, failed]));
    expect(host.querySelector("[data-artifact-failed]"), "the bot may still try again").toBeNull();
    render(busyBot([ask, cardRow("v1", 1, "created"), again, failed, cardRow("v2", 2, "updated")], false));
    expect(host.querySelector("[data-artifact-failed]")).toBeNull();
    expect(cards()).toHaveLength(2);
  });
});
