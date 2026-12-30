// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StoreContext, initialState, reducer, type Bot, type Group, type Message } from "@/state/store";
import { HomeScreen } from "./HomeScreen";
import { PlatformContext, webPlatform } from "./platform";

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const bot = (patch: Partial<Bot>): Bot => ({
  id: "nova", threadId: "nova-chat", name: "Nova", title: "", description: "", notifications: true, color: "green",
  unread: false, modelSelection: { instanceId: "claude", model: "test" }, messages: [], ...patch,
});

const said = (text: string): Message => ({ id: text, role: "bot", kind: "text", text, at: 1 });
const question: Message = { id: "ask", role: "bot", kind: "options", at: 2, from: { botId: "nova", name: "Nova" }, card: { title: "Send it?", options: ["Yes", "No"], requestId: "r1", questionRequest: { questions: [] } } } as unknown as Message;

const room = (patch: Partial<Group>): Group => ({
  id: "room", threadId: "room-chat", name: "Launch", memberIds: ["nova"], unread: false, createdAt: 1, messages: [said("Draft is ready")], ...patch,
}) as Group;

async function show(bots: Bot[], groups: Group[] = []) {
  const value = { state: { ...initialState, hydrated: true, bots, groups }, dispatch: vi.fn() } as unknown as NonNullable<Parameters<typeof StoreContext.Provider>[0]["value"]>;
  const home = createElement(HomeScreen, { onOpenChat: vi.fn(), onOpenSheet: vi.fn() });
  await act(async () => root.render(createElement(PlatformContext, { value: webPlatform() }, createElement(StoreContext.Provider, { value }, home))));
}

const chat = (name: string) => [...host.querySelectorAll("button")].find((button) => (button.getAttribute("aria-label") ?? button.textContent ?? "").startsWith(name))!;
const waits = (name: string) => chat(name).querySelector("[data-waiting]") !== null;

// a pinned tile only appears beside the always-first one, so Ada holds that place
const first = bot({ id: "ada", threadId: "ada-chat", name: "Ada", chiefOfStaff: true });

it.each([false, true])("keeps a chat that needs a decision marked once read (pinned: %s)", async (pinned) => {
  await show([first, bot({ pinned, unread: true, activity: "waiting-on-you", busy: true })]);
  expect(chat("Nova").getAttribute("aria-label")).toBe("Nova, unread, Needs you");
  expect(waits("Nova")).toBe(true);
  await show([first, bot({ pinned, unread: false, activity: "waiting-on-you" })]);
  expect(chat("Nova").getAttribute("aria-label")).toBe("Nova, Needs you");
  expect(waits("Nova")).toBe(true);
  await show([first, bot({ pinned, unread: false, activity: "idle" })]);
  expect(chat("Nova").getAttribute("aria-label") ?? "").not.toContain("Needs you");
  expect(waits("Nova")).toBe(false);
});

it("does not mark a chat that waits on a teammate", async () => {
  await show([first, bot({ waitingForTeammates: true, activity: "idle" })]);
  expect(chat("Nova").textContent).toContain("Waiting on a teammate…");
  expect(waits("Nova")).toBe(false);
});

it("marks a read group resting on a decision, and one whose running turn asked", async () => {
  const task = { threadId: "room-chat", title: "Launch", createdAt: 1 };
  await show([first], [room({ tasks: [{ ...task, activity: "waiting-on-you" }] })]);
  expect(chat("Launch").getAttribute("aria-label")).toMatch(/^Launch, Needs you/);
  expect(chat("Launch").textContent).toContain("Needs you");
  expect(waits("Launch")).toBe(true);
  await show([first], [room({ working: true, busyBotId: "nova", tasks: [{ ...task, working: true, busyBotId: "nova", activity: "waiting-on-you" }], messages: [question] })]);
  expect(waits("Launch")).toBe(true);
});

it("does not mark a working group because its speaker waits in another chat", async () => {
  await show([first, bot({ activity: "waiting-on-you" })], [room({ working: true, busyBotId: "nova" })]);
  expect(waits("Launch")).toBe(false);
  expect(chat("Launch").textContent).not.toContain("Needs you");
});

const folder = () => host.querySelector<HTMLButtonElement>('[data-home-folder="Work"] > button')!;
const folderWaits = () => folder().querySelector("[data-waiting]")?.getAttribute("aria-label") ?? null;
const tapFolder = () => act(async () => folder().click());

it("keeps a read decision marked on its closed folder until it is answered", async () => {
  const nova = { section: "Work", unread: false };
  await show([first, bot({ ...nova, activity: "waiting-on-you" })]);
  await tapFolder();
  expect(folderWaits()).toBe("Needs you");
  expect(folder().textContent).not.toContain("unread");
  await tapFolder();
  expect(folderWaits()).toBeNull();
  expect(waits("Nova")).toBe(true);
  await tapFolder();
  await show([first, bot({ ...nova, activity: "idle" })]);
  expect(folderWaits()).toBeNull();
});

it("marks a closed folder for a waiting group, beside its unread count", async () => {
  const task = { threadId: "room-chat", title: "Launch", createdAt: 1, activity: "waiting-on-you" as const };
  await show([first, bot({ section: "Work", unread: true })], [room({ section: "Work", tasks: [task] })]);
  await tapFolder();
  expect(folderWaits()).toBe("Needs you");
  expect(folder().textContent).toContain("1 unread");
});

it("leaves a closed folder unmarked for unread chats and teammate waits", async () => {
  await show([first, bot({ section: "Work", unread: true, waitingForTeammates: true, activity: "idle" })]);
  await tapFolder();
  expect(folderWaits()).toBeNull();
  expect(folder().textContent).toContain("1 unread");
});

const side = { threadId: "side-chat", title: "Pricing", createdAt: 1 };
const main = { threadId: "room-chat", title: "Launch", createdAt: 1, working: false, busyBotId: null };
it("marks a group whose other thread holds a question, on the state the server gives that thread", async () => {
  await show([first], [room({ working: true, tasks: [main, { ...side, working: true, busyBotId: "nova", activity: "waiting-on-you" }] })]);
  expect(waits("Launch")).toBe(true);
  await show([first], [room({ working: true, tasks: [main, { ...side, working: true, busyBotId: "nova" }] })]);
  expect(waits("Launch")).toBe(false);
});

it.each([true, false])("does not mark a group working in one thread on a question already answered in another (opened here: %s)", async (transcriptLoaded) => {
  const live = [
    { type: "messageAdded", threadId: side.threadId, message: question },
    { type: "messagePatched", threadId: side.threadId, message: { ...question, card: { ...question.card!, answered: "answer" } } },
  ] as const;
  const state = live.reduce(reducer, { ...initialState, bots: [first], groups: [room({ transcriptLoaded, working: true, tasks: [{ ...main, working: true, busyBotId: "nova" }, side] })] });
  await show([first], state.groups);
  expect(waits("Launch")).toBe(false);
});

const approval: Message = { id: "approve", role: "bot", kind: "options", at: 2, from: { botId: "nova", name: "Nova" }, card: { title: "Run the deploy?", options: ["Allow", "Deny"], requestId: "r2", tool: "Bash" } } as unknown as Message;

const heldBy = {
  "an opened transcript": (card: Message) => ({ messages: [card] }),
  "a stale transcript": (card: Message) => ({ transcriptStale: true, messages: [card], previewMessages: [card] }),
  "a preview only": (card: Message) => ({ transcriptLoaded: false, messages: [{ ...said("Back to work"), at: 3 }], previewMessages: [card] }),
};

it.each(Object.entries(heldBy).flatMap(([where, holds]) => [["question", where, holds(question)], ["approval", where, holds(approval)]] as const))(
  "marks a working group with an open %s in %s only while the server says its thread waits", async (_kind, _where, held) => {
    const running = { ...main, working: true, busyBotId: "nova" };
    const group = (activity?: "waiting-on-you") => room({ section: "Work", unread: true, working: true, busyBotId: "nova", tasks: [{ ...running, activity }, side], ...held });
    const chats = [first, bot({ section: "Work" })];
    await show(chats, [group()]);
    expect(waits("Launch")).toBe(false);
    expect(chat("Launch").getAttribute("aria-label")).not.toContain("Needs you");
    await tapFolder();
    expect(folderWaits()).toBeNull();
    expect(folder().textContent).toContain("1 unread");
    await show(chats, [group("waiting-on-you")]);
    expect(folderWaits()).toBe("Needs you");
    await tapFolder();
    expect(waits("Launch")).toBe(true);
    await show(chats, [group()]);
    expect(waits("Launch")).toBe(false);
  });

it.each([true, false])("marks a group for an idle thread's decision while the opened thread runs: %s", async (working) => {
  const opened = { ...main, working, busyBotId: working ? "nova" : null };
  await show([first], [room({ working, tasks: [opened, { ...side, working: false, activity: "waiting-on-you" }] })]);
  expect(waits("Launch")).toBe(true);
  await show([first], [room({ working, tasks: [opened, { ...side, working: false }] })]);
  expect(waits("Launch")).toBe(false);
});

it("follows the server's group updates while a turn asks and is answered", async () => {
  const running = { ...main, working: true, busyBotId: "nova" };
  let state = { ...initialState, bots: [first], groups: [room({ transcriptLoaded: true, working: true, tasks: [running], messages: [approval] })] };
  for (const activity of [undefined, "waiting-on-you", undefined] as const) {
    state = reducer(state, { type: "groupPatched", group: { id: "room", tasks: [{ ...running, ...(activity && { activity }) }] } });
    await show([first], state.groups);
    expect(waits("Launch")).toBe(activity !== undefined);
  }
});

it("does not mark a group whose other thread works with a teammate", async () => {
  await show([first, bot({ waitingForTeammates: true, activity: "waiting-on-you" })], [room({ working: true, tasks: [main, { ...side, working: true, busyBotId: "nova" }] })]);
  expect(waits("Launch")).toBe(false);
});

it("lets each preview take its own text direction", async () => {
  await show([first, bot({ messages: [said("العقد جاهز للتوقيع.")] })]);
  const preview = [...chat("Nova").querySelectorAll("span")].findLast((el) => el.textContent === "العقد جاهز للتوقيع.")!;
  expect(preview.getAttribute("dir")).toBe("auto");
});
