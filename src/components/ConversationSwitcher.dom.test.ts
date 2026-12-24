// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bot, Task } from "@/state/store";

const fixture = vi.hoisted(() => ({ dispatch: vi.fn(), confirm: vi.fn(async (_request: { body?: unknown }) => true) }));
vi.mock("./ConfirmDialog", async (importOriginal) => ({ ...await importOriginal<typeof import("./ConfirmDialog")>(), askConfirm: fixture.confirm }));
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return { ...original, useStore: () => ({ state: original.initialState, dispatch: fixture.dispatch }) };
});

const { ChatHeadPill } = await import("./ChatHeadPill");
const { botConversations, hasSideConversations } = await import("@/lib/bot-conversations");
const { ConversationsCard } = await import("./bot-panel/ConversationsCard");

const now = Date.now();
const task = (threadId: string, title: string, minutesAgo: number, extra: Partial<Task> = {}): Task =>
  ({ threadId, title, createdAt: now - 86_400_000, updatedAt: now - minutesAgo * 60_000, ...extra });
const bot = (threadId: string, tasks: Task[], extra: Partial<Bot> = {}): Bot => ({
  id: "pepper", threadId, mainThreadId: "main", name: "Pepper", title: "", description: "", notifications: true, color: "purple",
  unread: false, modelSelection: { instanceId: "fake", model: "fake" }, tasks, messages: [], ...extra,
} as unknown as Bot);

const one = [task("main", "plan my week around the launch", 5)];
const two = [...one, task("older", "Quarter numbers", 90, { side: true }), task("fresh", "New thread", 1, { side: true }), task("run", "Morning run", 0, { routineRunId: "r" }), task("apart", "Worked apart", 0, { background: true }), task("gone", "Old one", 3, { archivedAt: 1 })];

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  fixture.dispatch.mockReset();
  fixture.confirm.mockReset();
  fixture.confirm.mockResolvedValue(true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
});
const many = [...one, ...["Lisbon trip", "Heater email", "Ramen spots", "Cover letter", "Movie picks"].map((title, index) => task(`side${index}`, title, 10 + index, { side: true }))];
const type = (input: HTMLInputElement, value: string) => flushSync(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});
const show = (node: ReturnType<typeof createElement>) => flushSync(() => root.render(node));
const pill = (of: Bot) => createElement(ChatHeadPill, { bot: of, avatar: { state: "idle", motion: "none", motionKey: 0, animated: false } as never, onToggle: vi.fn() });
const click = (element: Element | null) => flushSync(() => (element as HTMLElement).dispatchEvent(new MouseEvent("click", { bubbles: true })));

describe("a bot's conversations", () => {
  it("lists the main one first, then the rest newest first, never a routine run or an archived one", () => {
    expect(botConversations(bot("main", two)).map((entry) => entry.threadId)).toEqual(["main", "fresh", "older"]);
    expect(hasSideConversations(bot("main", two))).toBe(true);
    expect(hasSideConversations(bot("main", one))).toBe(false);
  });

  it("leaves the header exactly as it was for a bot with one conversation", () => {
    show(pill(bot("main", one)));
    expect(host.querySelector("[data-chathead-crumb]")).toBeNull();
    expect(host.querySelector("[data-chathead-conversation]")).toBeNull();
    expect(host.querySelectorAll("button")).toHaveLength(1);
  });

  it("names the main chat in the crumb once the bot has another conversation", () => {
    show(pill(bot("main", two)));
    expect(host.querySelector("[data-chathead-conversation]")!.textContent).toBe("Main chat");
  });

  it("names a side conversation by its title, and an untitled one as a conversation", () => {
    show(pill(bot("older", two)));
    expect(host.querySelector("[data-chathead-conversation]")!.textContent).toBe("Quarter numbers");
    show(pill(bot("fresh", two)));
    expect(host.querySelector("[data-chathead-conversation]")!.textContent).toBe("New conversation");
  });

  it("opens a switcher from the crumb with main first and New conversation last, and switches on a click", () => {
    show(pill(bot("main", two)));
    click(host.querySelector("[data-chathead-crumb]"));
    const menu = host.querySelector("[data-conversation-switcher]")!;
    expect([...menu.querySelectorAll("[data-conversation]")].map((row) => row.getAttribute("data-conversation"))).toEqual(["main", "fresh", "older"]);
    expect(menu.querySelector("[data-conversation=main] time")!.textContent).toBe("5 min ago");
    const items = [...menu.querySelectorAll("[role=menuitem]")];
    expect(items.at(-1)!.textContent).toBe("New conversation");
    click(menu.querySelector("[data-conversation=older] [data-conversation-open]"));
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "switchTask", botId: "pepper", threadId: "older" });
  });

  it("starts a new conversation from the bottom of the switcher", () => {
    show(pill(bot("main", two)));
    click(host.querySelector("[data-chathead-crumb]"));
    click(host.querySelector("[data-conversation-new]"));
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "newTask", botId: "pepper" });
  });

  it("makes a conversation main from its row, and offers that only on rows that are not main", () => {
    show(pill(bot("main", two)));
    click(host.querySelector("[data-chathead-crumb]"));
    expect(host.querySelector("[data-conversation=main] [data-conversation-set-main]")).toBeNull();
    click(host.querySelector("[data-conversation=older] [data-conversation-set-main]"));
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "updateBot", botId: "pepper", patch: { mainThreadChoice: "older" } });
  });

  it("offers no search for a few conversations, and a title search once there are many", () => {
    show(pill(bot("main", two)));
    click(host.querySelector("[data-chathead-crumb]"));
    expect(host.querySelector("[data-conversation-search]")).toBeNull();
    show(pill(bot("main", many)));
    const search = host.querySelector<HTMLInputElement>("[data-conversation-search]")!;
    type(search, "heater");
    expect([...host.querySelectorAll("[data-conversation-switcher] [data-conversation]")].map((row) => row.getAttribute("data-conversation"))).toEqual(["side1"]);
    flushSync(() => search.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "switchTask", botId: "pepper", threadId: "side1" });
    show(pill(bot("main", many)));
    click(host.querySelector("[data-chathead-crumb]"));
    type(host.querySelector<HTMLInputElement>("[data-conversation-search]")!, "nothing like it");
    expect(host.querySelector("[data-conversation-switcher]")!.textContent).toContain("Nothing matches");
  });

  it("closes on Escape", () => {
    show(pill(bot("main", two)));
    click(host.querySelector("[data-chathead-crumb]"));
    const menu = host.querySelector("[data-conversation-switcher]")!;
    flushSync(() => menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(host.querySelector("[aria-expanded=true][data-chathead-crumb]")).toBeNull();
  });
});

describe("the bot panel's conversations", () => {
  it("shows nothing for a bot with one conversation", () => {
    show(createElement(ConversationsCard, { bot: bot("main", one) }));
    expect(host.querySelector("[data-panel-card]")).toBeNull();
  });

  it("lists the same rows once there are two", () => {
    show(createElement(ConversationsCard, { bot: bot("main", two) }));
    expect([...host.querySelectorAll("[data-conversation]")].map((row) => row.getAttribute("data-conversation"))).toEqual(["main", "fresh", "older"]);
    click(host.querySelector("[data-conversation=fresh] [data-conversation-open]"));
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "switchTask", botId: "pepper", threadId: "fresh" });
  });

  it("searches a long list by title", () => {
    show(createElement(ConversationsCard, { bot: bot("main", many) }));
    type(host.querySelector<HTMLInputElement>("[data-conversations-query]")!, "ramen");
    expect([...host.querySelectorAll("[data-conversation]")].map((row) => row.getAttribute("data-conversation"))).toEqual(["side2"]);
    const field = host.querySelector<HTMLInputElement>("[data-conversations-query]")!;
    expect(field.className).not.toContain("flex-1");
    expect(field.className).toContain("w-full");
    flushSync(() => field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "switchTask", botId: "pepper", threadId: "side2" });
  });
});

describe("deleting a conversation", () => {
  const rowMenu = () => document.body.querySelector("[data-conversation-row-menu]");
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  const hold = (row: Element | null) => flushSync(() => row!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })));

  it("shows no ⋯ on any row; the row's menu opens on a right click or a hold", () => {
    show(pill(bot("main", two)));
    click(host.querySelector("[data-chathead-crumb]"));
    expect(host.querySelector("[data-conversation-more]")).toBeNull();
    hold(host.querySelector("[data-conversation-switcher] [data-conversation=older] [data-conversation-open]"));
    expect(rowMenu()).not.toBeNull();
  });

  it("opens a menu on a right click whose Delete asks first, then deletes and closes the switcher", async () => {
    show(pill(bot("main", two)));
    click(host.querySelector("[data-chathead-crumb]"));
    hold(host.querySelector("[data-conversation=older] [data-conversation-open]"));
    const remove = rowMenu()!.querySelector<HTMLButtonElement>("[data-conversation-delete]")!;
    expect(remove.textContent).toBe("Delete conversation");
    click(remove);
    expect(host.querySelector("[aria-expanded=true][data-chathead-crumb]")).toBeNull();
    expect(fixture.confirm).toHaveBeenCalledWith(expect.objectContaining({ title: "Delete conversation?", confirmLabel: "Delete conversation", tone: "danger" }));
    await settle();
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "deleteTask", botId: "pepper", threadId: "older" });
  });

  it("deletes nothing when the person cancels, and offers the main chat too", async () => {
    fixture.confirm.mockResolvedValue(false);
    show(pill(bot("main", two)));
    click(host.querySelector("[data-chathead-crumb]"));
    hold(host.querySelector("[data-conversation=main] [data-conversation-open]"));
    click(rowMenu()!.querySelector("[data-conversation-delete]"));
    expect(String(fixture.confirm.mock.calls[0]![0].body)).toContain("Main chat");
    await settle();
    expect(fixture.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "deleteTask" }));
  });

  it("opens the same menu on a hold or a right click of the row, and keeps Delete off a conversation still working", () => {
    show(pill(bot("main", [...two.filter((entry) => entry.threadId !== "older"), task("older", "Quarter numbers", 90, { side: true, busy: true })])));
    click(host.querySelector("[data-chathead-crumb]"));
    flushSync(() => host.querySelector("[data-conversation=older] [data-conversation-open]")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })));
    expect(rowMenu()!.querySelector<HTMLButtonElement>("[data-conversation-delete]")!.disabled).toBe(true);
  });

  it("offers no row menu to a person who can only read the bot", () => {
    show(pill(bot("main", two, { yourAccess: "view" })));
    click(host.querySelector("[data-chathead-crumb]"));
    hold(host.querySelector("[data-conversation=older] [data-conversation-open]"));
    expect(rowMenu()).toBeNull();
  });

  it("deletes from the bot panel's rows the same way", async () => {
    show(createElement(ConversationsCard, { bot: bot("main", two) }));
    hold(host.querySelector("[data-conversation=fresh] [data-conversation-open]"));
    click(rowMenu()!.querySelector("[data-conversation-delete]"));
    await settle();
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "deleteTask", botId: "pepper", threadId: "fresh" });
  });

  it("never lists a routine run's conversation, even while it is open, in the panel or the header switcher", () => {
    const listed = () => [...host.querySelectorAll("[data-conversation]")].map((row) => row.getAttribute("data-conversation"));
    show(createElement(ConversationsCard, { bot: bot("run", two) }));
    expect(listed()).not.toContain("run");
    expect(listed()).not.toContain("apart");
    show(pill(bot("run", two)));
    const crumb = host.querySelector("[data-chathead-crumb]");
    if (crumb) click(crumb);
    expect(listed()).not.toContain("run");
  });

  it("renames a side conversation from the header switcher too, keeping the switcher open on the new name", () => {
    show(pill(bot("main", two)));
    click(host.querySelector("[data-chathead-crumb]"));
    hold(host.querySelector("[data-conversation-switcher] [data-conversation=older] [data-conversation-open]"));
    click([...document.querySelectorAll("[data-conversation-row-menu] [data-conversation-rename-item]")].at(-1)!);
    const field = host.querySelector<HTMLInputElement>("[data-conversation-switcher] [data-conversation=older] [data-conversation-rename]")!;
    type(field, "Q3 numbers");
    flushSync(() => field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "renameTask", botId: "pepper", threadId: "older", title: "Q3 numbers" });
    expect(host.querySelector("[data-conversation-switcher]")).not.toBeNull();
    hold(host.querySelector("[data-conversation-switcher] [data-conversation=main] [data-conversation-open]"));
    expect([...document.querySelectorAll("[data-conversation-row-menu]")].at(-1)!.querySelector("[data-conversation-rename-item]")).toBeNull();
  });

  it("keeps a rename unsent when the person presses Escape or leaves the name as it was", () => {
    show(createElement(ConversationsCard, { bot: bot("main", two) }));
    hold(host.querySelector("[data-conversation=older] [data-conversation-open]"));
    click(rowMenu()!.querySelector("[data-conversation-rename-item]"));
    const field = host.querySelector<HTMLInputElement>("[data-conversation-rename]")!;
    type(field, "Something else");
    flushSync(() => field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    hold(host.querySelector("[data-conversation=older] [data-conversation-open]"));
    click(rowMenu()!.querySelector("[data-conversation-rename-item]"));
    flushSync(() => host.querySelector<HTMLInputElement>("[data-conversation-rename]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    expect(fixture.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "renameTask" }));
  });

  it("goes back to the plain single-chat header and no panel list once one conversation is left, archived ones aside", () => {
    const leftOver = [...one, task("gone", "Old one", 3, { side: true, archivedAt: 1 }), task("run", "Morning run", 0, { routineRunId: "r" })];
    show(pill(bot("main", leftOver)));
    expect(host.querySelector("[data-chathead-crumb]")).toBeNull();
    expect(host.querySelector("[data-chathead-conversation]")).toBeNull();
    expect(host.querySelector("[data-chathead-group]")).toBeNull();
    expect(host.querySelectorAll("button")).toHaveLength(1);
    show(createElement(ConversationsCard, { bot: bot("main", leftOver) }));
    expect(host.querySelector("[data-panel-card]")).toBeNull();
  });
});
