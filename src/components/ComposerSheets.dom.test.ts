// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FailedComposerSend } from "@/lib/drafts";

const store = vi.hoisted(() => ({ state: {} as Record<string, unknown>, dispatch: vi.fn() }));
vi.mock("@/state/store", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/state/store")>(),
  api: async () => ({}),
  useStore: () => store,
}));

const { setLocale } = await import("@/lib/i18n");
const { rememberLimits } = await import("@/lib/limit-resets");
const { ComposerSheets } = await import("./ComposerSheets");

const send = (text: string): FailedComposerSend => ({ id: text, sendId: `send-${text}`, text, requestText: text, threadId: "thread" });
let engines = 0;
let root: Root;
let page: HTMLElement;
const actions = { onRetry: vi.fn(), onEdit: vi.fn(), onDismiss: vi.fn(), onSeeUsage: vi.fn() };

function show(texts: string[], usedPercent?: number) {
  const engine = `engine-${engines}`;
  if (usedPercent !== undefined) {
    const resetsAt = Date.now() + 3 * 3_600_000;
    rememberLimits({ checkedAt: Date.now(), engines: [{ engine, name: "Claude", driver: "claude", window: "5-hour", usedPercent, resetsAt, blocked: false, windows: [{ window: "5-hour", usedPercent, resetsAt }] }] });
  }
  flushSync(() => root.render(createElement(ComposerSheets, { sends: texts.map(send), usageEngine: usedPercent === undefined ? undefined : engine, ...actions })));
}
const stack = () => page.querySelector<HTMLElement>(".composer-stack")!;
const list = () => page.querySelector<HTMLElement>(".composer-stack-list")!;
const button = (name: string) => [...page.querySelectorAll<HTMLButtonElement>("button")].find((node) => node.getAttribute("aria-label") === name && !node.closest("[inert]"));
const press = (name: string) => flushSync(() => button(name)!.click());
const isOpen = () => stack().hasAttribute("data-open");

beforeEach(() => {
  setLocale("en");
  engines += 1;
  store.state = {};
  vi.clearAllMocks();
  page = document.createElement("div");
  document.body.append(page);
  root = createRoot(page);
});
afterEach(() => { flushSync(() => root.unmount()); document.body.innerHTML = ""; });

it("takes the same room closed for two kinds of notice however many messages wait", () => {
  show(["one"], 92);
  const height = stack().style.height;
  show(["one", "two", "three", "four", "five", "six"], 92);
  expect(stack().style.height).toBe(height);
  expect(height).toBe("46px");
});

it("lists every notice over the chat, four rows at a time, without taking more room", () => {
  show(["one", "two", "three", "four"], 92);
  const height = stack().style.height;
  press("Show all");
  expect(stack().style.height).toBe(height);
  expect(list().style.height).toBe("188px");
  expect(list().hasAttribute("data-scrolls")).toBe(true);
  expect(page.textContent).toContain("Not sent: “four”");
  press("Show less");
  expect(isOpen()).toBe(false);
});

it("answers for every unsent message at once while closed", () => {
  store.state = { error: "This message was refused.", errorSendId: "send-two" };
  show(["one", "two"]);
  expect(page.querySelector("[data-failed-send]")!.textContent).toContain("2 messages not sent");
  press("Retry all");
  expect(actions.onRetry.mock.calls.map(([failed]) => failed.text)).toEqual(["one", "two"]);
  expect(store.dispatch).toHaveBeenCalledWith({ type: "error", message: null });
  press("Dismiss all");
  expect(actions.onDismiss).toHaveBeenCalledTimes(2);
});

it("keeps the buttons of a covered notice out of reach until the list opens", () => {
  show(["one"], 92);
  expect(button("See usage")).toBeUndefined();
  flushSync(() => page.querySelector<HTMLElement>("[data-edge]")!.click());
  expect(isOpen()).toBe(true);
  press("See usage");
  expect(actions.onSeeUsage).toHaveBeenCalledOnce();
});

it("closes on Escape before anything else hears it, on a press outside, on Edit and once one notice is left", () => {
  const heard = vi.fn();
  page.addEventListener("keydown", heard);
  const again = () => { show(["one", "two"]); press("Show all"); };
  again();
  flushSync(() => page.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect([isOpen(), heard.mock.calls.length]).toEqual([false, 0]);
  again();
  flushSync(() => document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
  expect(isOpen()).toBe(false);
  again();
  press("Edit");
  expect(isOpen()).toBe(false);
  again();
  show(["one"]);
  show(["one", "two"]);
  expect(isOpen()).toBe(false);
});
