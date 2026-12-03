// @vitest-environment happy-dom
// The model picker while a backup carries the conversation: the menu agrees with the chip.
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bot, InstanceInfo } from "@/state/store";
import { currentTaskBot } from "@/state/store";
import { resetTime } from "@/lib/limit-resets";

const fixture = vi.hoisted(() => ({
  instances: [] as InstanceInfo[],
  bots: [] as Bot[],
  dispatch: vi.fn(),
}));
vi.mock("@/state/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/state/store")>()),
  useStore: () => ({
    state: { instances: fixture.instances, bots: fixture.bots, modelVariantSessions: {}, config: {} },
    dispatch: fixture.dispatch,
    refreshInstances: () => Promise.resolve(),
    refreshModels: () => Promise.resolve(),
  }),
}));
vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => true }));
vi.mock("./Avatar", () => ({ BotAvatar: () => null }));

const { ModelPicker } = await import("./ModelPicker");

const dagon: InstanceInfo = {
  instanceId: "dagon", driverKind: "openaiCompatible", displayName: "Dagon", access: "api",
  snapshot: { state: "available", version: "1" },
  models: { default: "deepseek-v4.1-flash-abliterated", options: [
    { id: "deepseek-v4.1-flash-abliterated", label: "DeepSeek V4.1 Flash Abliterated" },
    { id: "qwen-4-coder", label: "Qwen 4 Coder" },
  ] },
} as InstanceInfo;
const sol: InstanceInfo = {
  instanceId: "gateway", driverKind: "openaiCompatible", displayName: "Gateway", access: "api",
  snapshot: { state: "available", version: "1" },
  models: { default: "gpt-6.2-sol", options: [{ id: "gpt-6.2-sol", label: "GPT-6.2 Sol" }, { id: "gpt-6.2-mini", label: "GPT-6.2 Mini" }] },
} as InstanceInfo;

const own = { instanceId: "dagon", model: "deepseek-v4.1-flash-abliterated" };
const backupModel = { instanceId: "gateway", model: "gpt-6.2-sol" };
const until = Date.now() + 40 * 60_000;

/** smm's own model is DeepSeek; its provider refused, so GPT-6.2 Sol carries the conversation until `until`. */
const smm = (): Bot => ({
  id: "smm", threadId: "thread-smm", name: "smm", title: "", description: "", notifications: true,
  color: "green", unread: false, messages: [], modelSelection: own,
  tasks: [{ threadId: "thread-smm", title: "", createdAt: 1, modelSelection: backupModel, followsBotModel: false,
    backup: { from: own, until, why: "provider" } }],
} as Bot);

let host: HTMLDivElement;
let root: Root;
const settle = async () => {
  for (let i = 0; i < 4; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};
const open = async (bot: Bot) => {
  flushSync(() => root.render(createElement(ModelPicker, { bot, threadId: bot.threadId, contained: true, withThinking: true })));
  flushSync(() => host.querySelector<HTMLButtonElement>('[data-tour="model"]')!.click());
  await settle();
};
const menu = () => document.querySelector<HTMLElement>("[data-model-picker-content]")!;
const text = (element: Element | null | undefined) => element?.textContent ?? "";

beforeEach(() => {
  fixture.instances = [dagon, sol];
  fixture.bots = [smm()];
  fixture.dispatch.mockReset();
  document.documentElement.dataset.reducedMotion = "true";
  vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {});
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
});

describe.each([
  ["the bot panel", () => smm()],
  ["the chat header", () => currentTaskBot(smm())],
])("while a backup answers, from %s", (_where, bot) => {
  it("ticks the model answering, shows its own model paused until it is tried again, and names the bot's model in use", async () => {
    await open(bot());
    const current = menu().querySelector("[data-current-model]");
    expect(text(current)).toContain("GPT-6.2 Sol");
    expect(text(current)).not.toContain("DeepSeek");

    const paused = menu().querySelector<HTMLButtonElement>("[data-paused-model] [data-menu-row]");
    expect(text(paused)).toContain("DeepSeek V4.1 Flash Abliterated");
    expect(text(paused)).toContain(`Unavailable until ${resetTime(until)}`);
    expect(paused?.disabled).toBe(false);
    expect(paused?.getAttribute("aria-pressed")).toBe("false");
    expect([...menu().querySelectorAll("[data-menu-row]")].filter((row) => text(row).includes("DeepSeek"))).toHaveLength(1);

    const follow = menu().querySelector("[data-follow-bot-model]");
    expect(text(follow)).toContain("GPT-6.2 Sol");
    expect(text(follow)).not.toContain("DeepSeek");
  });

  it("picks its own model again in one tap, as a normal pick", async () => {
    await open(bot());
    flushSync(() => menu().querySelector<HTMLButtonElement>("[data-paused-model] [data-menu-row]")!.click());
    expect(fixture.dispatch).toHaveBeenCalledWith(expect.objectContaining({
      type: "setModel", botId: "smm", threadId: "thread-smm", selection: expect.objectContaining(own),
    }));
  });
});

it("shows no paused line once the conversation is back on its own model", async () => {
  fixture.bots = [{ ...smm(), tasks: [{ ...smm().tasks![0]!, modelSelection: own }] }];
  await open(fixture.bots[0]!);
  expect(menu().querySelector("[data-paused-model]")).toBeNull();
  expect(text(menu().querySelector("[data-current-model]"))).toContain("DeepSeek");
});
