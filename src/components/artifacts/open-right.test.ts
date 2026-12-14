// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { artifactLinkTarget, isArtifactLink, noteArtifactCard, openArtifactFromChat, openArtifactLink, openListedArtifact, setSettingsCloser } = await import("./artifact-data");
const { artifactPanelState, closePanel, makingRoom, mayAutoOpen, panelMaxWidthOnceRoomMade, noteThreadShown, releaseRight, resetArtifactPanelForTests, roomBeside, setRoomMaker, showInPanel } = await import("./panel-state");

const ID = "a0123456789abcdefghijk";
const card = { id: ID, url: `https://artifacts.dusk.bot/a/${ID}`, title: "Tip splitter", kind: "app" as const, version: 2 };
const rect = (width: number) => () => ({ width, height: 800, left: 0, top: 0, right: width, bottom: 800, x: 0, y: 0, toJSON() {} }) as DOMRect;
const openPage = vi.fn(async () => ({ opened: true as const }));

/** A window row: the sidebar, the chat, the artifact slot, and optionally a bot's panel and the inbox. */
function row(width: number, { botPanel = 0, inbox = 0 } = {}) {
  const el = document.createElement("div");
  el.getBoundingClientRect = rect(width);
  const column = (w: number, attr?: string, grow = "0") => {
    const c = document.createElement("div");
    c.style.flexGrow = grow;
    if (attr) c.setAttribute(attr, "open");
    c.getBoundingClientRect = rect(w);
    el.append(c);
    return c;
  };
  column(288, "data-sidebar-root");
  column(300, undefined, "1");
  column(0, "data-artifact-panel");
  if (botPanel) column(botPanel, "data-panel-slot");
  if (inbox) column(inbox, "data-inbox-column");
  document.body.append(el);
  return el;
}

beforeEach(() => {
  resetArtifactPanelForTests();
  openPage.mockClear();
  (window as { duskDesktop?: unknown }).duskDesktop = { cloudAccount: { openPage, artifactsPanel: { open: vi.fn(), place: vi.fn(), hide: vi.fn(), focus: vi.fn(), onEvent: () => () => {} } } };
});
afterEach(() => { document.body.innerHTML = ""; setRoomMaker(null); setSettingsCloser(null); delete (window as { duskDesktop?: unknown }).duskDesktop; });

describe("an artifact always opens on the right", () => {
  it("fits beside the chat, fits once the bot's panel is put away, or not even then", () => {
    row(1440);
    expect(roomBeside()).toBe("fits");
    document.body.innerHTML = "";
    row(1440, { botPanel: 320 });
    expect(roomBeside()).toBe("collapse");
    document.body.innerHTML = "";
    row(1440, { botPanel: 320, inbox: 360 });
    expect(roomBeside()).toBe("collapse");
    document.body.innerHTML = "";
    row(1040);
    expect(roomBeside(), "the default window: the sidebar goes down to its rail").toBe("rail");
    document.body.innerHTML = "";
    row(1040, { botPanel: 320 });
    expect(roomBeside()).toBe("rail");
    document.body.innerHTML = "";
    row(880, { botPanel: 320 });
    expect(roomBeside()).toBe("none");
  });

  it("at the default window size docks with the sidebar down to its rail, given back when the panel closes", async () => {
    row(1040, { botPanel: 320 });
    const putAway = vi.fn();
    setRoomMaker(putAway);
    await openArtifactFromChat(card, { botId: "b1", threadId: "t1" });
    expect(putAway).toHaveBeenCalledTimes(1);
    expect(artifactPanelState()).toMatchObject({ open: { id: ID }, rail: true });
    expect(openPage).not.toHaveBeenCalled();
    closePanel();
    expect(artifactPanelState().rail).toBe(false);
  });

  it("counts the columns being put away as gone, so the panel opens at the width it keeps in one go", async () => {
    const el = row(1440, { botPanel: 320 });
    const slot = el.querySelector("[data-artifact-panel]");
    expect(panelMaxWidthOnceRoomMade(slot)).toBe(1440 - 288 - 320 - 440);
    setRoomMaker(() => {});
    await openArtifactFromChat(card, { botId: "b1", threadId: "t1" });
    expect(panelMaxWidthOnceRoomMade(slot)).toBe(1440 - 288 - 440);
  });

  it("gives back the bot's panel it put away once the artifact closes, once", async () => {
    row(1440, { botPanel: 320 });
    const giveBack = vi.fn();
    setRoomMaker(() => giveBack);
    await openArtifactFromChat(card, { botId: "b1", threadId: "t1" });
    expect(giveBack).not.toHaveBeenCalled();
    closePanel();
    expect(giveBack).toHaveBeenCalledTimes(1);
    showInPanel({ id: ID, title: "Tip splitter", kind: "app", version: 2, threadId: "t1" });
    closePanel();
    expect(giveBack, "nothing was put away the second time").toHaveBeenCalledTimes(1);
  });

  it("puts the bot's panel away to make room instead of opening a window", async () => {
    row(1440, { botPanel: 320 });
    const putAway = vi.fn();
    setRoomMaker(putAway);
    await openArtifactFromChat(card, { botId: "b1", threadId: "t1" });
    expect(putAway).toHaveBeenCalledTimes(1);
    expect(makingRoom()).toBe(true);
    expect(artifactPanelState().open).toMatchObject({ id: ID, version: 2, threadId: "t1" });
    expect(openPage).not.toHaveBeenCalled();
  });

  it("opens its own window only when even that leaves the chat under its minimum", async () => {
    row(880, { botPanel: 320 });
    const putAway = vi.fn();
    setRoomMaker(putAway);
    await openArtifactFromChat(card);
    expect(putAway).not.toHaveBeenCalled();
    expect(artifactPanelState().open).toBeNull();
    expect(openPage).toHaveBeenCalledWith("artifacts", ID);
  });

  it("a new artifact opens by itself only where it can dock, never as a window on its own", () => {
    noteThreadShown("t1", Date.now() - 1_000);
    row(1440, { botPanel: 320 });
    expect(mayAutoOpen("t1", Date.now())).toBe(true);
    document.body.innerHTML = "";
    row(880, { botPanel: 320 });
    expect(mayAutoOpen("t1", Date.now())).toBe(false);
    expect(mayAutoOpen("t9", Date.now()), "a chat not on screen").toBe(false);
    showInPanel({ id: ID, title: "Tip splitter", kind: "app", version: 1, threadId: "t9" });
    expect(mayAutoOpen("t9", Date.now(), ID), "an update to the artifact already open").toBe(true);
  });

  it("a row of Settings > Artifacts closes Settings and docks the latest version", async () => {
    row(1440);
    const closeSettings = vi.fn();
    setSettingsCloser(closeSettings);
    await openListedArtifact({ id: ID, url: card.url, title: card.title, kind: "app", head: 7 });
    expect(closeSettings).toHaveBeenCalledTimes(1);
    expect(artifactPanelState().open).toMatchObject({ id: ID, version: 7 });
  });

  it("a link to an artifact a card in the chat shows opens it like the card; any other link is left alone", () => {
    row(1440);
    noteArtifactCard(card, { threadId: "t1" });
    noteArtifactCard({ ...card, version: 1 }, { threadId: "t1" });
    expect(isArtifactLink(card.url)).toBe(true);
    expect(isArtifactLink("https://example.com/a/x")).toBe(false);
    expect(openArtifactLink(card.url)).toBe(true);
    expect(artifactPanelState().open).toMatchObject({ id: ID, version: 2, title: "Tip splitter" });
    expect(openArtifactLink("https://example.com/")).toBe(false);
  });
});

describe("an artifact link in a bot's reply", () => {
  const OTHER = "a9876543210zyxwvutsrqp";

  it("opens beside the chat even when no card in this chat showed it, named by the link's words", () => {
    row(1440);
    const href = `https://artifacts.dusk.bot/a/${OTHER}`;
    expect(isArtifactLink(href)).toBe(true);
    expect(openArtifactLink(href, { title: " Full comparison and paste-ready prompt ", botId: "b1", threadId: "t1" })).toBe(true);
    expect(artifactPanelState().open).toMatchObject({ id: OTHER, version: 0, title: "Full comparison and paste-ready prompt", botId: "b1", threadId: "t1" });
    expect(openPage, "never the browser").not.toHaveBeenCalled();
  });

  it("reads the version a link names, on the preview service and on a public page too", () => {
    expect(artifactLinkTarget(`https://artifacts.dusk.bot/a/${OTHER}#v=3&theme=dark`)).toEqual({ id: OTHER, version: 3 });
    expect(artifactLinkTarget(`https://artifacts.dusk.bot/a/${OTHER}/?v=2`)).toEqual({ id: OTHER, version: 2 });
    expect(artifactLinkTarget(`https://artifacts-preview.dusk.bot/p/${OTHER}`)).toEqual({ id: OTHER, version: 0 });
    expect(artifactLinkTarget(`https://artifacts.dusk.bot/a/${OTHER}/history`), "another page of the artifacts app").toBeNull();
    expect(artifactLinkTarget(`https://evil.example/a/${OTHER}`)).toBeNull();
    expect(artifactLinkTarget(`http://artifacts.dusk.bot/a/${OTHER}`), "never plain http off this computer").toBeNull();
    expect(artifactLinkTarget("https://artifacts.dusk.bot/")).toBeNull();
  });

  it("a link to an artifact a card shows, at another version or address, opens that card's artifact", () => {
    row(1440);
    noteArtifactCard(card, { botId: "b1", threadId: "t1" });
    expect(openArtifactLink(`https://artifacts.dusk.bot/a/${ID}#v=1`, { title: "the link" })).toBe(true);
    expect(artifactPanelState().open).toMatchObject({ id: ID, version: 1, title: "Tip splitter", kind: "app", threadId: "t1" });
  });

  it("is left to the browser where there is no panel (the web app, the remote client)", () => {
    delete (window as { duskDesktop?: unknown }).duskDesktop;
    expect(isArtifactLink(`https://artifacts.dusk.bot/a/${OTHER}`)).toBe(false);
    expect(openArtifactLink(`https://artifacts.dusk.bot/a/${OTHER}`)).toBe(false);
  });
});

describe("the panel takes the right of the window", () => {
  it("in place of an open bot panel even when both would fit, from that panel's width, and gives it back after shrinking", async () => {
    row(2400, { botPanel: 320 });
    expect(roomBeside(), "never both on the right").toBe("collapse");
    const giveBack = vi.fn();
    setRoomMaker(() => giveBack);
    await openArtifactFromChat(card, { botId: "b1", threadId: "t1" });
    expect(artifactPanelState()).toMatchObject({ holding: true, from: 320, fromInbox: 0 });
    closePanel();
    expect(giveBack).toHaveBeenCalledTimes(1);
    expect(artifactPanelState(), "still holding while it shrinks back").toMatchObject({ open: null, holding: true });
    releaseRight();
    expect(artifactPanelState()).toMatchObject({ holding: false, from: 0 });
  });

  it("reopened while shrinking back, keeps holding and never lets go mid-way", async () => {
    vi.useFakeTimers();
    try {
      row(1440, { botPanel: 320, inbox: 380 });
      await openArtifactFromChat(card, { threadId: "t1" });
      expect(artifactPanelState()).toMatchObject({ from: 700, fromInbox: 380 });
      closePanel();
      showInPanel({ id: ID, title: "Tip splitter", kind: "app", version: 2, threadId: "t1" });
      vi.advanceTimersByTime(2_000);
      expect(artifactPanelState()).toMatchObject({ holding: true, from: 700 });
      closePanel();
      vi.advanceTimersByTime(2_000);
      expect(artifactPanelState().holding, "let go once it has shrunk back").toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
